-- ============================================================================
-- Syntu Ksiar – Phase 5 Migration: Delivery Areas (PIN Codes, Hubs & Charges)
-- ============================================================================
-- Additive, idempotent migration:
--   1. Creates public.delivery_areas table with Meghalaya zone/district/PIN
--      constraints, unique (district, pincode) index, and updated_at trigger.
--   2. Enables RLS (public read for active areas; admin-only write).
--   3. Grants least-privilege permissions to anon, authenticated, service_role.
--   4. Updates create_order_from_cart() to apply PIN-based delivery_charge
--      when active delivery_areas exist, falling back cleanly to settings
--      district coverage & delivery_fee when no PIN areas are registered yet.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. DELIVERY AREAS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.delivery_areas (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    zone text NOT NULL CHECK (zone IN ('khasi', 'jaintia', 'garo')),
    district text NOT NULL CHECK (char_length(trim(district)) > 0),
    hub text NOT NULL CHECK (char_length(trim(hub)) > 0),
    pincode varchar(6) NOT NULL CHECK (pincode ~ '^[1-9][0-9]{5}$'),
    state text NOT NULL DEFAULT 'Meghalaya',
    delivery_charge numeric(10, 2) NOT NULL CHECK (delivery_charge >= 0),
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes & uniqueness
CREATE UNIQUE INDEX IF NOT EXISTS uq_delivery_areas_district_pincode
    ON public.delivery_areas (lower(trim(district)), trim(pincode));

CREATE INDEX IF NOT EXISTS idx_delivery_areas_zone_active
    ON public.delivery_areas (zone, is_active);

CREATE INDEX IF NOT EXISTS idx_delivery_areas_pincode
    ON public.delivery_areas (pincode);

-- updated_at trigger
DROP TRIGGER IF EXISTS trg_delivery_areas_updated_at ON public.delivery_areas;
CREATE TRIGGER trg_delivery_areas_updated_at
    BEFORE UPDATE ON public.delivery_areas
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. GRANTS & ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------
GRANT SELECT ON public.delivery_areas TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_areas TO authenticated;
GRANT ALL ON public.delivery_areas TO service_role;

ALTER TABLE public.delivery_areas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS delivery_areas_select_public_or_admin ON public.delivery_areas;
CREATE POLICY delivery_areas_select_public_or_admin
    ON public.delivery_areas FOR SELECT
    TO anon, authenticated
    USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS delivery_areas_manage_admin ON public.delivery_areas;
CREATE POLICY delivery_areas_manage_admin
    ON public.delivery_areas FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 3. INTEGRATE PIN-BASED DELIVERY CHARGE INTO create_order_from_cart()
--    Preserves all existing Phase 3/4 behavior & locking:
--    * When at least 1 active row exists in public.delivery_areas, validates
--      (district, postal_code) against active delivery_areas and uses its
--      delivery_charge (still honoring free_delivery_threshold & pay_at_store).
--    * When public.delivery_areas has no active rows yet, falls back to
--      settings.allowed_delivery_districts & settings.delivery_fee.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_order_from_cart(
    p_address_id uuid,
    p_payment_method text,
    p_notes text DEFAULT NULL,
    p_idempotency_key text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_clean_key text := NULLIF(trim(COALESCE(p_idempotency_key, '')), '');
    v_existing_order_id uuid;
    v_cart_id uuid;
    v_address public.addresses%ROWTYPE;
    v_settings public.settings%ROWTYPE;
    v_order_id uuid;
    v_original_subtotal numeric(10, 2) := 0;
    v_selling_subtotal numeric(10, 2) := 0;
    v_discount_amount numeric(10, 2) := 0;
    v_base_delivery_fee numeric(10, 2) := 0;
    v_delivery_fee numeric(10, 2) := 0;
    v_tax_amount numeric(10, 2) := 0;
    v_total_amount numeric(10, 2) := 0;
    v_item_count integer := 0;
    v_cart_item_ids uuid[] := ARRAY[]::uuid[];
    v_item record;
    v_primary_image text;
    v_state_allowed boolean;
    v_district_allowed boolean;
    v_has_pin_areas boolean;
    v_pin_charge numeric(10, 2);
BEGIN
    -- 1. Verify authenticated & active user
    IF v_user_id IS NULL OR NOT public.is_active_user() THEN
        RAISE EXCEPTION 'Authentication with an active account is required to place an order.';
    END IF;

    -- 2. Idempotency check
    IF v_clean_key IS NOT NULL THEN
        SELECT id INTO v_existing_order_id
        FROM public.orders
        WHERE user_id = v_user_id
          AND idempotency_key = v_clean_key;

        IF v_existing_order_id IS NOT NULL THEN
            RETURN v_existing_order_id;
        END IF;
    END IF;

    -- 3. Load business settings & verify store is open
    SELECT * INTO v_settings
    FROM public.settings
    WHERE singleton_guard = true;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Store settings are not configured.';
    END IF;

    IF NOT v_settings.is_store_open THEN
        RAISE EXCEPTION 'The store is currently closed and not accepting new orders.';
    END IF;

    -- 4. Validate payment method against enabled store payment methods
    IF p_payment_method IS NULL
       OR NOT (p_payment_method = ANY(v_settings.enabled_payment_methods)) THEN
        RAISE EXCEPTION 'Selected payment method "%" is not currently enabled.', COALESCE(p_payment_method, 'NULL');
    END IF;

    -- 5. Verify address belongs to caller
    SELECT * INTO v_address
    FROM public.addresses
    WHERE id = p_address_id AND user_id = v_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Selected delivery address was not found.';
    END IF;

    -- 6. Validate delivery coverage & determine base delivery charge
    IF p_payment_method = 'pay_at_store' THEN
        v_base_delivery_fee := 0;
    ELSE
        SELECT EXISTS (
            SELECT 1
            FROM unnest(v_settings.allowed_delivery_states) AS st
            WHERE lower(trim(st)) = lower(trim(COALESCE(v_address.state, '')))
        ) INTO v_state_allowed;

        IF NOT v_state_allowed THEN
            RAISE EXCEPTION 'Delivery is not available in "%". We currently deliver only within configured Meghalaya locations.',
                COALESCE(v_address.state, 'Unknown');
        END IF;

        SELECT EXISTS (
            SELECT 1 FROM public.delivery_areas WHERE is_active = true
        ) INTO v_has_pin_areas;

        IF v_has_pin_areas THEN
            SELECT da.delivery_charge INTO v_pin_charge
            FROM public.delivery_areas da
            WHERE da.is_active = true
              AND lower(trim(da.district)) = lower(trim(COALESCE(v_address.district, '')))
              AND trim(da.pincode) = trim(COALESCE(v_address.postal_code, ''))
            LIMIT 1;

            IF v_pin_charge IS NULL THEN
                RAISE EXCEPTION 'Delivery is not currently available for PIN code "%" in district "%".',
                    COALESCE(NULLIF(trim(v_address.postal_code), ''), 'Unknown'),
                    COALESCE(NULLIF(trim(v_address.district), ''), 'Unspecified');
            END IF;

            v_base_delivery_fee := v_pin_charge;
        ELSE
            IF array_length(v_settings.allowed_delivery_districts, 1) > 0 THEN
                SELECT EXISTS (
                    SELECT 1
                    FROM unnest(v_settings.allowed_delivery_districts) AS d
                    WHERE lower(trim(d)) = lower(trim(COALESCE(v_address.district, '')))
                ) INTO v_district_allowed;

                IF NOT v_district_allowed THEN
                    RAISE EXCEPTION 'Delivery is not currently available in district "%".',
                        COALESCE(NULLIF(trim(v_address.district), ''), 'Unspecified');
                END IF;
            END IF;

            v_base_delivery_fee := v_settings.delivery_fee;
        END IF;
    END IF;

    -- 7. Lock caller's cart row
    SELECT id INTO v_cart_id
    FROM public.carts
    WHERE user_id = v_user_id
    FOR UPDATE;

    IF v_cart_id IS NULL THEN
        RAISE EXCEPTION 'Your cart is empty.';
    END IF;

    IF v_clean_key IS NOT NULL THEN
        SELECT id INTO v_existing_order_id
        FROM public.orders
        WHERE user_id = v_user_id
          AND idempotency_key = v_clean_key;

        IF v_existing_order_id IS NOT NULL THEN
            RETURN v_existing_order_id;
        END IF;
    END IF;

    -- 8. Explicitly lock BOTH cart_items AND products in deterministic order
    PERFORM ci.id
    FROM public.cart_items ci
    JOIN public.products p ON p.id = ci.product_id
    WHERE ci.cart_id = v_cart_id
    ORDER BY ci.product_id, ci.id
    FOR UPDATE OF ci, p;

    -- 9. Validate items, check stock, compute authoritative original & discounted totals
    FOR v_item IN
        SELECT
            ci.id AS cart_item_id,
            ci.product_id,
            ci.quantity,
            p.name AS product_name,
            p.price AS original_price,
            COALESCE(p.discounted_price, p.price) AS selling_price,
            p.stock_quantity,
            p.is_active AS product_active,
            c.is_active AS category_active
        FROM public.cart_items ci
        JOIN public.products p ON p.id = ci.product_id
        JOIN public.categories c ON c.id = p.category_id
        WHERE ci.cart_id = v_cart_id
        ORDER BY ci.product_id, ci.id
    LOOP
        v_item_count := v_item_count + 1;
        v_cart_item_ids := array_append(v_cart_item_ids, v_item.cart_item_id);

        IF NOT v_item.product_active OR NOT v_item.category_active THEN
            RAISE EXCEPTION 'Product "%" is no longer available.', v_item.product_name;
        END IF;

        IF v_item.quantity <= 0 THEN
            RAISE EXCEPTION 'Invalid quantity for product "%".', v_item.product_name;
        END IF;

        IF v_item.stock_quantity < v_item.quantity THEN
            RAISE EXCEPTION 'Insufficient stock for "%". Available: %, Requested: %.',
                v_item.product_name, v_item.stock_quantity, v_item.quantity;
        END IF;

        v_original_subtotal := v_original_subtotal + (v_item.original_price * v_item.quantity);
        v_selling_subtotal := v_selling_subtotal + (v_item.selling_price * v_item.quantity);
    END LOOP;

    IF v_item_count = 0 THEN
        RAISE EXCEPTION 'Your cart is empty.';
    END IF;

    v_discount_amount := GREATEST(0, v_original_subtotal - v_selling_subtotal);

    -- 10. Calculate final delivery fee, tax, and payable total
    IF p_payment_method = 'pay_at_store' THEN
        v_delivery_fee := 0;
    ELSIF v_settings.free_delivery_threshold IS NOT NULL
       AND v_selling_subtotal >= v_settings.free_delivery_threshold THEN
        v_delivery_fee := 0;
    ELSE
        v_delivery_fee := v_base_delivery_fee;
    END IF;

    v_tax_amount := round((v_selling_subtotal * v_settings.tax_rate) / 100.0, 2);
    v_total_amount := v_original_subtotal + v_delivery_fee + v_tax_amount - v_discount_amount;

    -- 11. Create order with full shipping address snapshot
    INSERT INTO public.orders (
        user_id,
        address_id,
        idempotency_key,
        shipping_recipient_name,
        shipping_phone,
        shipping_address_line1,
        shipping_address_line2,
        shipping_locality,
        shipping_district,
        shipping_landmark,
        shipping_city,
        shipping_state,
        shipping_postal_code,
        shipping_country,
        status,
        subtotal,
        delivery_fee,
        tax_amount,
        discount_amount,
        total_amount,
        notes
    )
    VALUES (
        v_user_id,
        v_address.id,
        v_clean_key,
        v_address.recipient_name,
        v_address.phone,
        v_address.address_line1,
        v_address.address_line2,
        v_address.locality,
        v_address.district,
        v_address.landmark,
        v_address.city,
        v_address.state,
        v_address.postal_code,
        v_address.country,
        'pending',
        v_original_subtotal,
        v_delivery_fee,
        v_tax_amount,
        v_discount_amount,
        v_total_amount,
        NULLIF(trim(COALESCE(p_notes, v_address.delivery_instructions, '')), '')
    )
    RETURNING id INTO v_order_id;

    -- 12. Insert order_items snapshots and decrement stock
    FOR v_item IN
        SELECT
            ci.product_id,
            ci.quantity,
            p.name AS product_name,
            COALESCE(p.discounted_price, p.price) AS selling_price
        FROM public.cart_items ci
        JOIN public.products p ON p.id = ci.product_id
        WHERE ci.id = ANY(v_cart_item_ids)
        ORDER BY ci.product_id, ci.id
    LOOP
        SELECT pi.image_url INTO v_primary_image
        FROM public.product_images pi
        WHERE pi.product_id = v_item.product_id
        ORDER BY pi.is_primary DESC, pi.sort_order ASC
        LIMIT 1;

        INSERT INTO public.order_items (
            order_id,
            product_id,
            product_name,
            product_image_url,
            unit_price,
            quantity
        )
        VALUES (
            v_order_id,
            v_item.product_id,
            v_item.product_name,
            v_primary_image,
            v_item.selling_price,
            v_item.quantity
        );

        UPDATE public.products
           SET stock_quantity = stock_quantity - v_item.quantity,
               updated_at = now()
         WHERE id = v_item.product_id;
    END LOOP;

    -- 13. Create initial PENDING payment record
    INSERT INTO public.payments (
        order_id,
        user_id,
        amount,
        currency,
        payment_method,
        payment_status
    )
    VALUES (
        v_order_id,
        v_user_id,
        v_total_amount,
        v_settings.currency_code,
        p_payment_method,
        'pending'
    );

    -- 14. Clear only the exact validated cart items
    DELETE FROM public.cart_items WHERE id = ANY(v_cart_item_ids);

    RETURN v_order_id;
END;
$$;
