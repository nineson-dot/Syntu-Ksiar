-- ============================================================================
-- Syntu Ksiar – Phase 3 Migration: Addresses, Checkout & Manual Payments
-- ============================================================================
-- Additive, idempotent migration preserving the 12-table architecture,
-- all existing records, foreign keys, triggers, and RLS policies.
--
-- Changes:
--   1. addresses: add locality, district, delivery_instructions.
--   2. orders: add shipping_locality, shipping_district, idempotency_key
--      (duplicate order prevention), and 'ready_for_dispatch' status.
--   3. payments: support manual methods ('cod', 'upi', 'bank_transfer',
--      'pay_at_store') plus optional verification notes.
--   4. settings: add configurable delivery coverage (Meghalaya states &
--      districts) and enabled_payment_methods; expose safely via
--      get_public_store_settings().
--   5. create_order_from_cart(): use COALESCE(p.discounted_price, p.price),
--      enforce delivery coverage, enabled payment methods, and idempotency.
--   6. admin_record_payment(): admin-only RPC for manual payment recording.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ADDRESSES ENHANCEMENTS
-- ----------------------------------------------------------------------------
ALTER TABLE public.addresses
    ADD COLUMN IF NOT EXISTS locality text,
    ADD COLUMN IF NOT EXISTS district text,
    ADD COLUMN IF NOT EXISTS delivery_instructions text;

-- ----------------------------------------------------------------------------
-- 2. ORDERS ENHANCEMENTS
-- ----------------------------------------------------------------------------
ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS shipping_locality text,
    ADD COLUMN IF NOT EXISTS shipping_district text,
    ADD COLUMN IF NOT EXISTS idempotency_key text;

CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_user_idempotency
    ON public.orders (user_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;

-- Update orders.status CHECK constraint to include 'ready_for_dispatch'
DO $$
DECLARE
    v_conname text;
BEGIN
    SELECT c.conname INTO v_conname
    FROM pg_constraint c
    WHERE c.conrelid = 'public.orders'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) LIKE '%out_for_delivery%';

    IF v_conname IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.orders DROP CONSTRAINT %I;', v_conname);
    END IF;
END;
$$;

ALTER TABLE public.orders
    ADD CONSTRAINT chk_orders_status_valid
    CHECK (status IN (
        'pending',
        'confirmed',
        'processing',
        'ready_for_dispatch',
        'out_for_delivery',
        'delivered',
        'cancelled'
    ));

-- ----------------------------------------------------------------------------
-- 3. PAYMENTS ENHANCEMENTS (MANUAL PAYMENT METHODS & NOTES)
-- ----------------------------------------------------------------------------
ALTER TABLE public.payments
    ADD COLUMN IF NOT EXISTS notes text;

-- Update payment_method CHECK to include bank_transfer and pay_at_store
DO $$
DECLARE
    v_conname text;
BEGIN
    SELECT c.conname INTO v_conname
    FROM pg_constraint c
    WHERE c.conrelid = 'public.payments'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) LIKE '%payment_method%';

    IF v_conname IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.payments DROP CONSTRAINT %I;', v_conname);
    END IF;
END;
$$;

ALTER TABLE public.payments
    ADD CONSTRAINT chk_payments_method_valid
    CHECK (payment_method IN (
        'cod',
        'upi',
        'bank_transfer',
        'pay_at_store',
        'card',
        'net_banking',
        'wallet'
    ));

-- Update paid-reference constraint: in-person methods (cod, pay_at_store) do not require ref
ALTER TABLE public.payments
    DROP CONSTRAINT IF EXISTS chk_payments_paid_requires_reference;

ALTER TABLE public.payments
    ADD CONSTRAINT chk_payments_paid_requires_reference
    CHECK (
        payment_status <> 'paid'
        OR payment_method IN ('cod', 'pay_at_store')
        OR (transaction_reference IS NOT NULL AND char_length(trim(transaction_reference)) > 0)
    );

-- ----------------------------------------------------------------------------
-- 4. SETTINGS ENHANCEMENTS (DELIVERY COVERAGE & ENABLED PAYMENT METHODS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.settings
    ADD COLUMN IF NOT EXISTS allowed_delivery_states text[] NOT NULL
        DEFAULT ARRAY['Meghalaya'],
    ADD COLUMN IF NOT EXISTS allowed_delivery_districts text[] NOT NULL
        DEFAULT ARRAY[
            'East Khasi Hills',
            'West Khasi Hills',
            'South West Khasi Hills',
            'Eastern West Khasi Hills',
            'Ri Bhoi',
            'West Jaintia Hills',
            'East Jaintia Hills',
            'East Garo Hills',
            'West Garo Hills',
            'North Garo Hills',
            'South Garo Hills',
            'South West Garo Hills'
        ],
    ADD COLUMN IF NOT EXISTS enabled_payment_methods text[] NOT NULL
        DEFAULT ARRAY['cod', 'upi', 'bank_transfer', 'pay_at_store'];

-- Recreate public store settings accessor with delivery coverage & payment methods
DROP FUNCTION IF EXISTS public.get_public_store_settings();
CREATE FUNCTION public.get_public_store_settings()
RETURNS TABLE (
    store_name text,
    tagline text,
    currency_code varchar(3),
    currency_symbol varchar(5),
    delivery_fee numeric(10, 2),
    free_delivery_threshold numeric(10, 2),
    tax_rate numeric(5, 2),
    is_store_open boolean,
    allowed_delivery_states text[],
    allowed_delivery_districts text[],
    enabled_payment_methods text[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        s.store_name,
        s.tagline,
        s.currency_code,
        s.currency_symbol,
        s.delivery_fee,
        s.free_delivery_threshold,
        s.tax_rate,
        s.is_store_open,
        s.allowed_delivery_states,
        s.allowed_delivery_districts,
        s.enabled_payment_methods
    FROM public.settings s
    WHERE s.singleton_guard = true
    LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_store_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_store_settings() TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. ORDER STATE MACHINE & DELIVERY VALIDATION (WITH ready_for_dispatch)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_order_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        IF OLD.status = 'delivered' THEN
            RAISE EXCEPTION 'Delivered orders cannot change status.';
        ELSIF OLD.status = 'cancelled' THEN
            RAISE EXCEPTION 'Cancelled orders cannot be reopened.';
        ELSIF OLD.status = 'pending' AND NEW.status NOT IN ('confirmed', 'cancelled') THEN
            RAISE EXCEPTION 'Invalid order status transition from % to %.', OLD.status, NEW.status;
        ELSIF OLD.status = 'confirmed' AND NEW.status NOT IN ('processing', 'ready_for_dispatch', 'out_for_delivery', 'cancelled') THEN
            RAISE EXCEPTION 'Invalid order status transition from % to %.', OLD.status, NEW.status;
        ELSIF OLD.status = 'processing' AND NEW.status NOT IN ('ready_for_dispatch', 'out_for_delivery', 'cancelled') THEN
            RAISE EXCEPTION 'Invalid order status transition from % to %.', OLD.status, NEW.status;
        ELSIF OLD.status = 'ready_for_dispatch' AND NEW.status NOT IN ('out_for_delivery', 'cancelled') THEN
            RAISE EXCEPTION 'Invalid order status transition from % to %.', OLD.status, NEW.status;
        ELSIF OLD.status = 'out_for_delivery' AND NEW.status NOT IN ('delivered', 'processing', 'cancelled') THEN
            RAISE EXCEPTION 'Invalid order status transition from % to %.', OLD.status, NEW.status;
        END IF;

        -- Atomically restore product stock when an order is cancelled
        IF NEW.status = 'cancelled' THEN
            UPDATE public.products p
               SET stock_quantity = p.stock_quantity + oi.quantity,
                   updated_at = now()
              FROM public.order_items oi
             WHERE oi.order_id = NEW.id
               AND oi.product_id = p.id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_delivery_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_order_status text;
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = NEW.delivery_staff_id
          AND role = 'delivery_staff'
          AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Assigned user must be an active delivery staff member.';
    END IF;

    SELECT status INTO v_order_status
    FROM public.orders
    WHERE id = NEW.order_id;

    IF v_order_status IS NULL OR v_order_status NOT IN ('confirmed', 'processing', 'ready_for_dispatch') THEN
        RAISE EXCEPTION 'Delivery can only be assigned to confirmed, processing, or ready_for_dispatch orders (current status: %).',
            COALESCE(v_order_status, 'NULL');
    END IF;

    IF NEW.status <> 'assigned' THEN
        RAISE EXCEPTION 'New delivery assignments must start with status "assigned".';
    END IF;

    RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. UPGRADED ATOMIC CHECKOUT RPC: create_order_from_cart()
--    * Uses COALESCE(p.discounted_price, p.price)
--    * Enforces delivery coverage (state & district) from settings
--    * Enforces enabled_payment_methods from settings
--    * Supports idempotency_key to prevent duplicate orders
--    * Preserves deterministic FOR UPDATE locking on carts, cart_items, products
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.create_order_from_cart(uuid, text, text);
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
    v_delivery_fee numeric(10, 2) := 0;
    v_tax_amount numeric(10, 2) := 0;
    v_total_amount numeric(10, 2) := 0;
    v_item_count integer := 0;
    v_cart_item_ids uuid[] := ARRAY[]::uuid[];
    v_item record;
    v_primary_image text;
    v_state_allowed boolean;
    v_district_allowed boolean;
BEGIN
    -- 1. Verify authenticated & active user
    IF v_user_id IS NULL OR NOT public.is_active_user() THEN
        RAISE EXCEPTION 'Authentication with an active account is required to place an order.';
    END IF;

    -- 2. Idempotency check (prevents duplicate orders on double-submit/retry)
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

    -- 6. Validate delivery coverage (state & district) unless paying/picking up at store
    IF p_payment_method <> 'pay_at_store' THEN
        SELECT EXISTS (
            SELECT 1
            FROM unnest(v_settings.allowed_delivery_states) AS st
            WHERE lower(trim(st)) = lower(trim(COALESCE(v_address.state, '')))
        ) INTO v_state_allowed;

        IF NOT v_state_allowed THEN
            RAISE EXCEPTION 'Delivery is not available in "%". We currently deliver only within configured Meghalaya locations.',
                COALESCE(v_address.state, 'Unknown');
        END IF;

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
    END IF;

    -- 7. Lock caller's cart row (serializes concurrent checkouts)
    SELECT id INTO v_cart_id
    FROM public.carts
    WHERE user_id = v_user_id
    FOR UPDATE;

    IF v_cart_id IS NULL THEN
        RAISE EXCEPTION 'Your cart is empty.';
    END IF;

    -- Re-check idempotency after acquiring cart lock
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

    -- 10. Calculate delivery fee, tax, and final payable total strictly on the server
    IF p_payment_method = 'pay_at_store' THEN
        v_delivery_fee := 0;
    ELSIF v_settings.free_delivery_threshold IS NOT NULL
       AND v_selling_subtotal >= v_settings.free_delivery_threshold THEN
        v_delivery_fee := 0;
    ELSE
        v_delivery_fee := v_settings.delivery_fee;
    END IF;

    v_tax_amount := round((v_selling_subtotal * v_settings.tax_rate) / 100.0, 2);
    v_total_amount := v_original_subtotal + v_delivery_fee + v_tax_amount - v_discount_amount;

    -- 11. Create order with full shipping address snapshot & server-enforced 'pending' status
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

    -- 12. Insert order_items snapshots (using selling price) and decrement stock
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

    -- 13. Create initial PENDING payment record (never marked 'paid' automatically)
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

REVOKE ALL ON FUNCTION public.create_order_from_cart(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order_from_cart(uuid, text, text, text) TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. ADMIN MANUAL PAYMENT RECORDING RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_record_payment(
    p_payment_id uuid,
    p_status text,
    p_transaction_reference text DEFAULT NULL,
    p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id uuid := auth.uid();
    v_clean_ref text := NULLIF(trim(COALESCE(p_transaction_reference, '')), '');
    v_clean_notes text := NULLIF(trim(COALESCE(p_notes, '')), '');
BEGIN
    IF v_admin_id IS NULL OR NOT public.is_admin() THEN
        RAISE EXCEPTION 'Only authorized administrators can record payment status updates.';
    END IF;

    IF p_status NOT IN ('paid', 'failed', 'refunded') THEN
        RAISE EXCEPTION 'Invalid payment status "%".', COALESCE(p_status, 'NULL');
    END IF;

    UPDATE public.payments
       SET payment_status = p_status,
           transaction_reference = COALESCE(v_clean_ref, transaction_reference),
           notes = COALESCE(v_clean_notes, notes),
           paid_at = CASE WHEN p_status = 'paid' THEN COALESCE(paid_at, now()) ELSE paid_at END,
           verified_by = v_admin_id,
           verified_at = now(),
           updated_at = now()
     WHERE id = p_payment_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Payment record not found.';
    END IF;

    RETURN p_payment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_record_payment(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_record_payment(uuid, text, text, text) TO authenticated;
