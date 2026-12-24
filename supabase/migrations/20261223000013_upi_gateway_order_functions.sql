-- =====================================================
-- SYNTU KSIAR
-- Phase 8: Secure UPI Gateway Order Functions
-- =====================================================

BEGIN;

-- =====================================================
-- 1. RESERVE PAYMENT GATEWAY ORDER
-- =====================================================

CREATE FUNCTION public.reserve_upi_gateway_order(
    p_order_id uuid,
    p_user_id uuid,
    p_mode text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_mode text;
    v_order public.orders%ROWTYPE;
    v_payment public.payments%ROWTYPE;
    v_gateway public.payment_gateway_orders%ROWTYPE;
    v_amount_paise bigint;
    v_should_create boolean := false;
BEGIN

    -- Server-side access only

    IF auth.role() IS DISTINCT FROM 'service_role' THEN
        RAISE EXCEPTION 'Backend access required.';
    END IF;

    -- Validate payment mode

    IF p_mode IS NULL
       OR p_mode NOT IN ('test', 'live') THEN
        RAISE EXCEPTION 'Invalid payment mode.';
    END IF;

    SELECT mode
      INTO v_mode
      FROM public.payment_gateway_config
     WHERE singleton = true
     FOR SHARE;

    IF NOT FOUND
       OR v_mode IS DISTINCT FROM p_mode THEN
        RAISE EXCEPTION 'Payment gateway is not enabled.';
    END IF;

    -- Verify active customer

    IF NOT EXISTS (
        SELECT 1
          FROM public.profiles
         WHERE id = p_user_id
           AND role = 'customer'
           AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Active customer required.';
    END IF;

    -- Lock and validate customer order

    SELECT *
      INTO v_order
      FROM public.orders
     WHERE id = p_order_id
       AND user_id = p_user_id
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found.';
    END IF;

    IF v_order.status <> 'pending' THEN
        RAISE EXCEPTION 'Order is not eligible for payment.';
    END IF;

    -- Lock the original payment record

    BEGIN

        SELECT *
          INTO STRICT v_payment
          FROM public.payments
         WHERE order_id = p_order_id
         FOR UPDATE;

    EXCEPTION

        WHEN NO_DATA_FOUND OR TOO_MANY_ROWS THEN
            RAISE EXCEPTION 'Invalid payment records.';

    END;

    -- Validate payment ownership and eligibility

    IF v_payment.user_id IS DISTINCT FROM p_user_id
       OR v_payment.payment_method <> 'upi'
       OR v_payment.payment_status <> 'pending'
       OR v_payment.currency <> 'INR'
       OR v_payment.gateway_name IS DISTINCT FROM 'razorpay'
       OR v_payment.gateway_mode IS DISTINCT FROM p_mode THEN

        RAISE EXCEPTION 'Payment is not eligible for Razorpay.';

    END IF;

    -- Validate authoritative payment amount

    IF v_payment.amount <= 0
       OR v_payment.amount IS DISTINCT FROM v_order.total_amount
       OR v_payment.amount * 100 <> trunc(v_payment.amount * 100)
       OR v_payment.amount * 100 > 9007199254740991 THEN

        RAISE EXCEPTION 'Invalid payment amount.';

    END IF;

    v_amount_paise := (v_payment.amount * 100)::bigint;

    -- Reserve exactly one gateway order per payment

    INSERT INTO public.payment_gateway_orders (
        payment_id,
        gateway_name,
        gateway_mode,
        receipt,
        amount_paise,
        currency,
        status
    )
    VALUES (
        v_payment.id,
        'razorpay',
        p_mode,
        'SK-' || replace(v_payment.id::text, '-', ''),
        v_amount_paise,
        'INR',
        'creating'
    )
    ON CONFLICT (payment_id) DO NOTHING
    RETURNING * INTO v_gateway;

    IF FOUND THEN

        v_should_create := true;

    ELSE

        SELECT *
          INTO STRICT v_gateway
          FROM public.payment_gateway_orders
         WHERE payment_id = v_payment.id
         FOR UPDATE;

        IF v_gateway.gateway_mode IS DISTINCT FROM p_mode
           OR v_gateway.amount_paise IS DISTINCT FROM v_amount_paise THEN

            RAISE EXCEPTION 'Gateway order mismatch.';

        END IF;

    END IF;

    -- Return reservation details

    RETURN jsonb_build_object(
        'reservation_id', v_gateway.id,
        'payment_id', v_payment.id,
        'gateway_order_id', v_gateway.gateway_order_id,
        'amount_paise', v_gateway.amount_paise,
        'currency', v_gateway.currency,
        'receipt', v_gateway.receipt,
        'status', v_gateway.status,
        'should_create', v_should_create
    );

END;
$$;


-- =====================================================
-- 2. RECORD CREATED RAZORPAY ORDER
-- =====================================================

CREATE FUNCTION public.record_gateway_order_created(
    p_reservation_id uuid,
    p_gateway_order_id text,
    p_amount_paise bigint,
    p_receipt text,
    p_mode text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_gateway public.payment_gateway_orders%ROWTYPE;
BEGIN

    -- Server-side access only

    IF auth.role() IS DISTINCT FROM 'service_role' THEN
        RAISE EXCEPTION 'Backend access required.';
    END IF;

    -- Validate gateway order ID

    IF p_gateway_order_id IS NULL
       OR p_gateway_order_id !~ '^order_[a-zA-Z0-9]+$' THEN

        RAISE EXCEPTION 'Invalid Razorpay order ID.';

    END IF;

    -- Lock gateway reservation

    SELECT *
      INTO v_gateway
      FROM public.payment_gateway_orders
     WHERE id = p_reservation_id
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Gateway reservation not found.';
    END IF;

    -- Verify gateway information

    IF v_gateway.gateway_mode IS DISTINCT FROM p_mode
       OR v_gateway.amount_paise IS DISTINCT FROM p_amount_paise
       OR v_gateway.receipt IS DISTINCT FROM p_receipt THEN

        RAISE EXCEPTION 'Gateway order information mismatch.';

    END IF;

    -- Allow an identical successful recording to be retried

    IF v_gateway.gateway_order_id = p_gateway_order_id
       AND v_gateway.status IN ('created', 'paid') THEN

        RETURN v_gateway.id;

    END IF;

    -- Only complete an unused reservation

    IF v_gateway.status <> 'creating'
       OR v_gateway.gateway_order_id IS NOT NULL THEN

        RAISE EXCEPTION 'Gateway order cannot be updated.';

    END IF;

    -- Record provider order ID

    UPDATE public.payment_gateway_orders
       SET gateway_order_id = p_gateway_order_id,
           status = 'created',
           updated_at = now()
     WHERE id = p_reservation_id;

    RETURN p_reservation_id;

END;
$$;


-- =====================================================
-- 3. RESTRICT FUNCTION ACCESS
-- =====================================================

REVOKE ALL ON FUNCTION
    public.reserve_upi_gateway_order(uuid, uuid, text)
    FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
    public.reserve_upi_gateway_order(uuid, uuid, text)
    TO service_role;


REVOKE ALL ON FUNCTION
    public.record_gateway_order_created(
        uuid, text, bigint, text, text
    )
    FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
    public.record_gateway_order_created(
        uuid, text, bigint, text, text
    )
    TO service_role;

COMMIT;