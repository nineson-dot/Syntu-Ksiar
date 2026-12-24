-- =========================================
-- SYNTU KSIAR
-- ADMINISTRATOR GATEWAY ORDER RECOVERY
-- =========================================

BEGIN;

-- =========================================
-- 1. ADD RECOVERY AUDIT FIELDS
-- =========================================

ALTER TABLE public.payment_gateway_orders
    ADD COLUMN IF NOT EXISTS recovered_by uuid,
    ADD COLUMN IF NOT EXISTS recovered_at timestamptz,
    ADD COLUMN IF NOT EXISTS recovery_reason text;

ALTER TABLE public.payment_gateway_orders

    ADD CONSTRAINT chk_gateway_recovery_details

    CHECK (

        (
            recovered_by IS NULL
            AND recovered_at IS NULL
            AND recovery_reason IS NULL
        )

        OR

        (
            recovered_by IS NOT NULL
            AND recovered_at IS NOT NULL
            AND recovery_reason IS NOT NULL
            AND char_length(recovery_reason)
                BETWEEN 10 AND 300
        )

    );

-- =========================================
-- 2. RECOVER EXISTING RAZORPAY ORDER
-- =========================================

CREATE FUNCTION public.recover_gateway_order(
    p_reservation_id uuid,
    p_gateway_order_id text,
    p_amount_paise bigint,
    p_receipt text,
    p_mode text,
    p_admin_id uuid,
    p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE

    v_gateway public.payment_gateway_orders%ROWTYPE;

    v_recorded_id uuid;

    v_reason text;

BEGIN

    -- Backend Access Only

    IF auth.role() IS DISTINCT FROM 'service_role' THEN

        RAISE EXCEPTION
            'Backend access required.';

    END IF;

    -- Verify Active Administrator

    IF NOT EXISTS (

        SELECT 1

        FROM public.profiles

        WHERE id = p_admin_id

          AND role = 'admin'

          AND is_active = true

    ) THEN

        RAISE EXCEPTION
            'Active administrator required.';

    END IF;

    -- Validate Recovery Reason

    v_reason := btrim(COALESCE(p_reason, ''));

    IF char_length(v_reason) NOT BETWEEN 10 AND 300 THEN

        RAISE EXCEPTION
            'Recovery reason must contain 10 to 300 characters.';

    END IF;

    -- Validate Gateway Order ID

    IF p_gateway_order_id IS NULL
       OR p_gateway_order_id !~ '^order_[a-zA-Z0-9]+$'
    THEN

        RAISE EXCEPTION
            'Invalid Razorpay order ID.';

    END IF;

    -- Validate Gateway Mode

    IF p_mode IS NULL
       OR p_mode NOT IN ('test', 'live')
    THEN

        RAISE EXCEPTION
            'Invalid gateway mode.';

    END IF;

    -- Lock Existing Gateway Reservation

    SELECT *

      INTO v_gateway

      FROM public.payment_gateway_orders

     WHERE id = p_reservation_id

     FOR UPDATE;

    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Gateway reservation not found.';

    END IF;

    -- Validate Trusted Gateway Information

    IF v_gateway.gateway_name IS DISTINCT FROM 'razorpay'

       OR v_gateway.gateway_mode IS DISTINCT FROM p_mode

       OR v_gateway.amount_paise IS DISTINCT FROM p_amount_paise

       OR v_gateway.receipt IS DISTINCT FROM p_receipt

       OR v_gateway.currency IS DISTINCT FROM 'INR'

    THEN

        RAISE EXCEPTION
            'Gateway recovery information mismatch.';

    END IF;

    -- Handle Previously Recorded Orders

    IF v_gateway.gateway_order_id = p_gateway_order_id

       AND v_gateway.status IN ('created', 'paid')

    THEN

        RETURN jsonb_build_object(

            'result', 'already_recorded',

            'reservation_id', v_gateway.id,

            'gateway_order_id', v_gateway.gateway_order_id

        );

    END IF;

    -- Recover Only Unfinished Reservations

    IF v_gateway.status <> 'creating'

       OR v_gateway.gateway_order_id IS NOT NULL

    THEN

        RAISE EXCEPTION
            'This gateway order cannot be recovered.';

    END IF;

    -- Reuse Existing Gateway Recording Function

    v_recorded_id :=
        public.record_gateway_order_created(

            p_reservation_id,

            p_gateway_order_id,

            p_amount_paise,

            p_receipt,

            p_mode

        );

    IF v_recorded_id IS DISTINCT FROM p_reservation_id THEN

        RAISE EXCEPTION
            'Unable to recover gateway order.';

    END IF;

    -- Record Administrator Recovery Details

    UPDATE public.payment_gateway_orders

       SET recovered_by = p_admin_id,

           recovered_at = now(),

           recovery_reason = v_reason

     WHERE id = p_reservation_id

       AND recovered_by IS NULL;

    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Unable to record recovery details.';

    END IF;

    -- Return Recovery Result

    RETURN jsonb_build_object(

        'result', 'recovered',

        'reservation_id', p_reservation_id,

        'gateway_order_id', p_gateway_order_id,

        'recovered_by', p_admin_id

    );

END;
$$;

-- =========================================
-- 3. RESTRICT FUNCTION ACCESS
-- =========================================

REVOKE ALL ON FUNCTION
    public.recover_gateway_order(
        uuid, text, bigint, text, text, uuid, text
    )
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
    public.recover_gateway_order(
        uuid, text, bigint, text, text, uuid, text
    )
TO service_role;

COMMIT;