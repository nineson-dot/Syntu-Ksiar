-- =====================================================
-- SYNTU KSIAR
-- Phase 8: Gateway Payment Protection
-- =====================================================

BEGIN;

CREATE FUNCTION public.guard_gateway_payment_record()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_mode text;
    v_order public.orders%ROWTYPE;
BEGIN

    -- =================================================
    -- 1. PROTECT EXISTING PAYMENTS FROM DELETION
    -- =================================================

    IF TG_OP = 'DELETE' THEN

        IF OLD.gateway_mode IS NOT NULL THEN

            RAISE EXCEPTION
                'Gateway payment records cannot be deleted.';

        END IF;

        RETURN OLD;

    END IF;


    -- =================================================
    -- 2. CLASSIFY NEW PAYMENTS
    -- =================================================

    IF TG_OP = 'INSERT' THEN

        SELECT mode
          INTO v_mode
          FROM public.payment_gateway_config
         WHERE singleton = true
         FOR SHARE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Gateway configuration missing.';
        END IF;

        -- Preserve existing payment workflow while disabled

        IF v_mode = 'disabled' THEN

            IF NEW.gateway_mode IS NOT NULL
               OR NEW.gateway_name = 'razorpay' THEN

                RAISE EXCEPTION
                    'Razorpay gateway is disabled.';

            END IF;

            RETURN NEW;

        END IF;

        -- Accept only UPI for new gateway payments

        IF NEW.payment_method <> 'upi'
           OR NEW.currency <> 'INR'
           OR NEW.payment_status <> 'pending'
           OR NEW.amount <= 0
           OR NEW.transaction_reference IS NOT NULL
           OR NEW.paid_at IS NOT NULL
           OR NEW.verified_at IS NOT NULL
           OR NEW.verified_by IS NOT NULL THEN

            RAISE EXCEPTION
                'New gateway payments must be pending UPI payments.';

        END IF;

        -- Lock and verify associated customer order

        SELECT *
          INTO v_order
          FROM public.orders
         WHERE id = NEW.order_id
         FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Payment order not found.';
        END IF;

        IF v_order.status <> 'pending'
           OR v_order.user_id IS DISTINCT FROM NEW.user_id
           OR v_order.total_amount IS DISTINCT FROM NEW.amount THEN

            RAISE EXCEPTION
                'Payment does not match the customer order.';

        END IF;

        -- Prevent additional payment records for the order

        IF EXISTS (
            SELECT 1
              FROM public.payments
             WHERE order_id = NEW.order_id
        ) THEN

            RAISE EXCEPTION
                'A payment record already exists for this order.';

        END IF;

        -- Assign trusted gateway classification

        NEW.gateway_name := 'razorpay';
        NEW.gateway_mode := v_mode;

        RETURN NEW;

    END IF;


    -- =================================================
    -- 3. PROTECT PAYMENT CLASSIFICATION
    -- =================================================

    IF NEW.gateway_mode IS DISTINCT FROM OLD.gateway_mode THEN

        RAISE EXCEPTION
            'Payment gateway mode cannot be modified.';

    END IF;

    -- Preserve previous manual payment records

    IF OLD.gateway_mode IS NULL THEN

        IF NEW.gateway_name = 'razorpay'
           AND NEW.gateway_name IS DISTINCT FROM OLD.gateway_name THEN

            RAISE EXCEPTION
                'Legacy payments cannot be converted manually.';

        END IF;

        RETURN NEW;

    END IF;


    -- =================================================
    -- 4. RESTRICT GATEWAY UPDATES TO BACKEND
    -- =================================================

    IF auth.role() IS DISTINCT FROM 'service_role' THEN

        RAISE EXCEPTION
            'Only the payment backend can modify gateway payments.';

    END IF;


    -- =================================================
    -- 5. PROTECT ORIGINAL PAYMENT DETAILS
    -- =================================================

    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.order_id IS DISTINCT FROM OLD.order_id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.amount IS DISTINCT FROM OLD.amount
       OR NEW.currency IS DISTINCT FROM OLD.currency
       OR NEW.payment_method IS DISTINCT FROM OLD.payment_method
       OR NEW.gateway_name IS DISTINCT FROM OLD.gateway_name THEN

        RAISE EXCEPTION
            'Original gateway payment details cannot be changed.';

    END IF;

    -- Protect recorded transaction reference

    IF OLD.transaction_reference IS NOT NULL
       AND NEW.transaction_reference
           IS DISTINCT FROM OLD.transaction_reference THEN

        RAISE EXCEPTION
            'Gateway transaction reference cannot be changed.';

    END IF;


    -- =================================================
    -- 6. VERIFY BEFORE RECORDING PAYMENT AS PAID
    -- =================================================

    IF NEW.payment_status = 'paid'
       AND NEW.payment_status
           IS DISTINCT FROM OLD.payment_status THEN

        IF NOT EXISTS (
            SELECT 1
              FROM public.payment_gateway_orders g
              JOIN public.payment_attempts a
                ON a.gateway_order_record_id = g.id
             WHERE g.payment_id = OLD.id
               AND g.gateway_mode = OLD.gateway_mode
               AND g.gateway_order_id IS NOT NULL
               AND g.currency = 'INR'
               AND g.amount_paise = OLD.amount * 100
               AND g.status IN ('created', 'paid')
               AND a.gateway_payment_id = NEW.transaction_reference
               AND a.amount_paise = g.amount_paise
               AND a.currency = 'INR'
               AND a.status = 'captured'
               AND a.verified_at IS NOT NULL
        ) THEN

            RAISE EXCEPTION
                'Verified captured payment is required.';

        END IF;

    END IF;


    -- =================================================
    -- 7. PREVENT FAILED ATTEMPTS FROM CLOSING PAYMENT
    -- =================================================

    IF NEW.payment_status = 'failed'
       AND NEW.payment_status
           IS DISTINCT FROM OLD.payment_status THEN

        RAISE EXCEPTION
            'Record failed attempts separately.';

    END IF;


    -- =================================================
    -- 8. PROTECT REFUND STATUS
    -- =================================================

    IF NEW.payment_status = 'refunded'
       AND NEW.payment_status
           IS DISTINCT FROM OLD.payment_status THEN

        IF NOT EXISTS (
            SELECT 1
              FROM public.payment_gateway_orders g
              JOIN public.payment_attempts a
                ON a.gateway_order_record_id = g.id
             WHERE g.payment_id = OLD.id
               AND g.gateway_mode = OLD.gateway_mode
               AND a.gateway_payment_id = OLD.transaction_reference
               AND a.status = 'refunded'
        ) THEN

            RAISE EXCEPTION
                'Verified gateway refund is required.';

        END IF;

    END IF;

    RETURN NEW;

END;
$$;


-- =====================================================
-- CREATE PAYMENT PROTECTION TRIGGER
-- =====================================================

CREATE TRIGGER trg_00_guard_gateway_payment_record
BEFORE INSERT OR UPDATE OR DELETE
ON public.payments
FOR EACH ROW
EXECUTE FUNCTION public.guard_gateway_payment_record();


-- =====================================================
-- RESTRICT DIRECT FUNCTION ACCESS
-- =====================================================

REVOKE ALL ON FUNCTION
    public.guard_gateway_payment_record()
    FROM PUBLIC, anon, authenticated;


COMMIT;