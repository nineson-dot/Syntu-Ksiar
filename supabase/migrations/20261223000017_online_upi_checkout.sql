-- =========================================
-- SYNTU KSIAR
-- ONLINE UPI CHECKOUT ENFORCEMENT
-- =========================================

BEGIN;

CREATE OR REPLACE FUNCTION public.create_upi_order_from_cart(
    p_address_id uuid,
    p_notes text,
    p_idempotency_key text,
    p_expected_mode text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE

    v_user_id uuid := auth.uid();
    v_order_id uuid;
    v_mode text;
    v_payment_count bigint;
    v_key text;

BEGIN

    -- =====================================
    -- 1. VERIFY ACTIVE CUSTOMER
    -- =====================================

    IF v_user_id IS NULL OR NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = v_user_id
          AND role = 'customer'
          AND is_active = true
    ) THEN

        RAISE EXCEPTION
            'An active customer account is required.';

    END IF;

    -- =====================================
    -- 2. VALIDATE CHECKOUT PARAMETERS
    -- =====================================

    IF p_address_id IS NULL THEN

        RAISE EXCEPTION
            'Please select a delivery address.';

    END IF;

    v_key := NULLIF(
        btrim(COALESCE(p_idempotency_key, '')),
        ''
    );

    IF v_key IS NULL OR
       v_key !~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
    THEN

        RAISE EXCEPTION
            'Invalid checkout reference.';

    END IF;

    IF char_length(COALESCE(p_notes, '')) > 300 THEN

        RAISE EXCEPTION
            'Order notes cannot exceed 300 characters.';

    END IF;

    -- =====================================
    -- 3. LOCK PAYMENT CONFIGURATION
    -- =====================================

    SELECT mode
    INTO v_mode
    FROM public.payment_gateway_config
    WHERE singleton = true
    FOR UPDATE;

    -- Online payments must be enabled
    -- in the database configuration.

    IF v_mode IS NULL OR
       v_mode NOT IN ('test', 'live')
    THEN

        RAISE EXCEPTION
            'Online payments are currently unavailable.';

    END IF;

    -- Prevent checkout when payment mode
    -- has changed since availability check.

    IF p_expected_mode IS DISTINCT FROM v_mode THEN

        RAISE EXCEPTION
            'Payment configuration has changed. Please refresh checkout.';

    END IF;

    -- =====================================
    -- 4. CREATE ORDER USING EXISTING FUNCTION
    -- =====================================

    v_order_id := public.create_order_from_cart(

        p_address_id,

        'upi',

        p_notes,

        v_key

    );

    IF v_order_id IS NULL THEN

        RAISE EXCEPTION
            'Unable to create order.';

    END IF;

    -- =====================================
    -- 5. VERIFY PAYMENT RECORD
    -- =====================================

    SELECT count(*)
    INTO v_payment_count
    FROM public.payments
    WHERE order_id = v_order_id;

    IF v_payment_count <> 1 THEN

        RAISE EXCEPTION
            'Invalid order payment configuration.';

    END IF;

    -- Verify that the generated payment
    -- belongs to the customer and is an
    -- actual Razorpay UPI payment record.

    IF NOT EXISTS (

        SELECT 1

        FROM public.orders o

        JOIN public.payments p
          ON p.order_id = o.id

        WHERE o.id = v_order_id

          AND o.user_id = v_user_id

          AND o.address_id = p_address_id

          AND o.idempotency_key = v_key

          AND p.user_id = v_user_id

          AND p.payment_method = 'upi'

          AND p.gateway_name = 'razorpay'

          AND p.gateway_mode = v_mode

          AND p.currency = 'INR'

          AND p.amount = o.total_amount

          AND p.amount > 0

    ) THEN

        RAISE EXCEPTION
            'Unable to configure online UPI payment.';

    END IF;

    -- =====================================
    -- 6. RETURN CREATED ORDER
    -- =====================================

    RETURN v_order_id;

END;
$$;

-- =========================================
-- FUNCTION PERMISSIONS
-- =========================================

REVOKE ALL
ON FUNCTION public.create_upi_order_from_cart(
    uuid,
    text,
    text,
    text
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE
ON FUNCTION public.create_upi_order_from_cart(
    uuid,
    text,
    text,
    text
)
TO authenticated;

-- Prevent customers from bypassing the
-- new online-only checkout function.

REVOKE EXECUTE
ON FUNCTION public.create_order_from_cart(
    uuid,
    text,
    text,
    text
)
FROM PUBLIC, anon, authenticated;

COMMIT;