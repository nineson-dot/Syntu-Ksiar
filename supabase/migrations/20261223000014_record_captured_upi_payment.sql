-- =====================================================
-- SYNTU KSIAR
-- Phase 8: Record Captured UPI Payment
-- =====================================================

BEGIN;

-- Associate processed webhook events with provider payments

ALTER TABLE public.payment_webhook_events
    ADD COLUMN gateway_payment_id text NOT NULL;


-- =====================================================
-- RECORD VERIFIED CAPTURED PAYMENT
-- =====================================================

CREATE FUNCTION public.record_captured_upi_payment(
    p_gateway_order_id text,
    p_gateway_payment_id text,
    p_amount_paise bigint,
    p_mode text,
    p_event_id text DEFAULT NULL,
    p_event_type text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_mode text;
    v_order_id uuid;
    v_payment_id uuid;
    v_order public.orders%ROWTYPE;
    v_payment public.payments%ROWTYPE;
    v_gateway public.payment_gateway_orders%ROWTYPE;
    v_attempt public.payment_attempts%ROWTYPE;
    v_event public.payment_webhook_events%ROWTYPE;
    v_result text;
BEGIN

    -- 1. Restrict access to trusted backend

    IF auth.role() IS DISTINCT FROM 'service_role' THEN
        RAISE EXCEPTION 'Backend access required.';
    END IF;

    -- 2. Validate incoming information

    IF p_mode IS NULL
       OR p_mode NOT IN ('test', 'live')
       OR p_gateway_order_id IS NULL
       OR p_gateway_order_id !~ '^order_[a-zA-Z0-9]+$'
       OR p_gateway_payment_id IS NULL
       OR p_gateway_payment_id !~ '^pay_[a-zA-Z0-9]+$'
       OR p_amount_paise IS NULL
       OR p_amount_paise <= 0 THEN

        RAISE EXCEPTION 'Invalid gateway payment information.';

    END IF;

    -- Validate optional webhook details

    IF (p_event_id IS NULL) <> (p_event_type IS NULL) THEN
        RAISE EXCEPTION 'Incomplete webhook information.';
    END IF;

    IF p_event_id IS NOT NULL THEN

        IF length(p_event_id) NOT BETWEEN 1 AND 200
           OR p_event_type NOT IN (
               'payment.captured',
               'order.paid'
           ) THEN

            RAISE EXCEPTION 'Invalid webhook event.';

        END IF;

    END IF;

    -- 3. Read gateway mode

    SELECT mode
      INTO v_mode
      FROM public.payment_gateway_config
     WHERE singleton = true
     FOR SHARE;

    -- 4. Find associated local order

    SELECT p.order_id, p.id
      INTO v_order_id, v_payment_id
      FROM public.payment_gateway_orders g
      JOIN public.payments p
        ON p.id = g.payment_id
     WHERE g.gateway_order_id = p_gateway_order_id
       AND g.gateway_mode = p_mode;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Gateway order not found.';
    END IF;

    -- 5. Lock order, payment and gateway record

    SELECT *
      INTO STRICT v_order
      FROM public.orders
     WHERE id = v_order_id
     FOR UPDATE;

    SELECT *
      INTO STRICT v_payment
      FROM public.payments
     WHERE id = v_payment_id
     FOR UPDATE;

    SELECT *
      INTO STRICT v_gateway
      FROM public.payment_gateway_orders
     WHERE payment_id = v_payment_id
       AND gateway_order_id = p_gateway_order_id
       AND gateway_mode = p_mode
     FOR UPDATE;

    -- 6. Validate trusted payment information

    IF v_gateway.amount_paise IS DISTINCT FROM p_amount_paise
       OR v_gateway.currency <> 'INR'
       OR v_payment.gateway_name IS DISTINCT FROM 'razorpay'
       OR v_payment.gateway_mode IS DISTINCT FROM p_mode
       OR v_payment.payment_method <> 'upi'
       OR v_payment.currency <> 'INR'
       OR v_payment.user_id IS DISTINCT FROM v_order.user_id
       OR v_payment.order_id IS DISTINCT FROM v_order.id THEN

        RAISE EXCEPTION 'Gateway payment information mismatch.';

    END IF;

    -- 7. Record the captured payment attempt

    INSERT INTO public.payment_attempts (
        gateway_order_record_id,
        gateway_payment_id,
        amount_paise,
        currency,
        status,
        verified_at
    )
    VALUES (
        v_gateway.id,
        p_gateway_payment_id,
        p_amount_paise,
        'INR',
        'captured',
        now()
    )
    ON CONFLICT (gateway_payment_id) DO NOTHING;

    SELECT *
      INTO STRICT v_attempt
      FROM public.payment_attempts
     WHERE gateway_payment_id = p_gateway_payment_id
     FOR UPDATE;

    -- Prevent reuse of another order's payment

    IF v_attempt.gateway_order_record_id IS DISTINCT FROM v_gateway.id
       OR v_attempt.amount_paise IS DISTINCT FROM p_amount_paise
       OR v_attempt.currency <> 'INR' THEN

        RAISE EXCEPTION 'Payment attempt mismatch.';

    END IF;

    -- Update previously authorized attempts

    IF v_attempt.status IN ('created', 'authorized') THEN

        UPDATE public.payment_attempts
           SET status = 'captured',
               verified_at = now(),
               updated_at = now()
         WHERE id = v_attempt.id
        RETURNING * INTO v_attempt;

    END IF;

    -- 8. Handle repeated payment confirmation

    IF v_payment.payment_status IN ('paid', 'refunded')
       AND v_payment.transaction_reference = p_gateway_payment_id THEN

        v_result := 'already_recorded';

    -- 9. Flag unexpected captures for review

    ELSIF v_payment.payment_status <> 'pending'
       OR v_order.status <> 'pending'
       OR v_mode IS DISTINCT FROM p_mode
       OR v_gateway.status <> 'created'
       OR v_attempt.status <> 'captured'
       OR v_payment.transaction_reference IS NOT NULL
       OR v_payment.amount * 100 <> p_amount_paise
       OR v_order.total_amount * 100 <> p_amount_paise
       OR EXISTS (
           SELECT 1
             FROM public.payments p
            WHERE p.order_id = v_order.id
              AND p.id <> v_payment.id
              AND p.payment_status = 'paid'
       ) THEN

        UPDATE public.payment_gateway_orders
           SET status = 'needs_review',
               updated_at = now()
         WHERE id = v_gateway.id;

        v_result := 'needs_review';

    -- 10. Record successful payment

    ELSE

        UPDATE public.payments
           SET payment_status = 'paid',
               transaction_reference = p_gateway_payment_id,
               paid_at = now(),
               verified_at = now(),
               verified_by = NULL,
               updated_at = now()
         WHERE id = v_payment.id;

        UPDATE public.payment_gateway_orders
           SET status = 'paid',
               updated_at = now()
         WHERE id = v_gateway.id;

        v_result := 'paid';

    END IF;

    -- 11. Record processed webhook event

    IF p_event_id IS NOT NULL THEN

        INSERT INTO public.payment_webhook_events (
            gateway_mode,
            event_id,
            event_type,
            payment_id,
            gateway_payment_id
        )
        VALUES (
            p_mode,
            p_event_id,
            p_event_type,
            v_payment.id,
            p_gateway_payment_id
        )
        ON CONFLICT (gateway_mode, event_id) DO NOTHING;

        SELECT *
          INTO STRICT v_event
          FROM public.payment_webhook_events
         WHERE gateway_mode = p_mode
           AND event_id = p_event_id;

        IF v_event.payment_id IS DISTINCT FROM v_payment.id
           OR v_event.gateway_payment_id IS DISTINCT FROM p_gateway_payment_id
           OR v_event.event_type IS DISTINCT FROM p_event_type THEN

            RAISE EXCEPTION 'Webhook event information mismatch.';

        END IF;

    END IF;

    -- 12. Return recording result

    RETURN jsonb_build_object(
        'result', v_result,
        'payment_id', v_payment.id,
        'order_id', v_order.id
    );

END;
$$;

-- =====================================================
-- RESTRICT FUNCTION ACCESS
-- =====================================================

REVOKE ALL ON FUNCTION
    public.record_captured_upi_payment(
        text, text, bigint, text, text, text
    )
    FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
    public.record_captured_upi_payment(
        text, text, bigint, text, text, text
    )
    TO service_role;

COMMIT;