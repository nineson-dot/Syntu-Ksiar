-- =====================================================
-- SYNTU KSIAR
-- Phase 8: Gateway Fulfillment Protection
-- =====================================================

BEGIN;

-- =====================================================
-- 1. CHECK PAYMENT ELIGIBILITY
-- =====================================================

CREATE FUNCTION public.gateway_order_can_fulfill(
    p_order_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_mode text;
BEGIN

    SELECT mode
      INTO v_mode
      FROM public.payment_gateway_config
     WHERE singleton = true;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    -- Preserve existing legacy orders

    IF NOT EXISTS (
        SELECT 1
          FROM public.payments
         WHERE order_id = p_order_id
           AND gateway_mode IS NOT NULL
    ) THEN

        IF v_mode IN ('test', 'live')
           AND NOT EXISTS (
               SELECT 1
                 FROM public.payments
                WHERE order_id = p_order_id
           ) THEN

            RETURN false;

        END IF;

        RETURN true;

    END IF;

    -- Verify captured gateway payment

    RETURN EXISTS (
        SELECT 1
          FROM public.orders o
          JOIN public.payments p
            ON p.order_id = o.id
          JOIN public.payment_gateway_orders g
            ON g.payment_id = p.id
          JOIN public.payment_attempts a
            ON a.gateway_order_record_id = g.id
         WHERE o.id = p_order_id
           AND p.user_id = o.user_id
           AND p.payment_method = 'upi'
           AND p.payment_status = 'paid'
           AND p.gateway_name = 'razorpay'
           AND p.currency = 'INR'
           AND p.amount = o.total_amount
           AND p.gateway_mode = CASE
               WHEN v_mode = 'test' THEN 'test'
               ELSE 'live'
           END
           AND g.gateway_mode = p.gateway_mode
           AND g.status = 'paid'
           AND g.amount_paise = p.amount * 100
           AND a.gateway_payment_id = p.transaction_reference
           AND a.status = 'captured'
           AND a.amount_paise = g.amount_paise
           AND a.currency = 'INR'
           AND a.verified_at IS NOT NULL
    );

END;
$$;


-- =====================================================
-- 2. PROTECT ORDER STATUS AND AMOUNT
-- =====================================================

CREATE FUNCTION public.guard_gateway_order_fulfillment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_mode text;
    v_gateway_managed boolean;
BEGIN

    -- New orders must start as pending

    IF TG_OP = 'INSERT' THEN

        SELECT mode
          INTO v_mode
          FROM public.payment_gateway_config
         WHERE singleton = true;

        IF v_mode IN ('test', 'live')
           AND NEW.status <> 'pending' THEN

            RAISE EXCEPTION
                'New orders must start as pending.';

        END IF;

        RETURN NEW;

    END IF;

    -- Identify gateway-managed order

    SELECT EXISTS (
        SELECT 1
          FROM public.payments
         WHERE order_id = OLD.id
           AND gateway_mode IS NOT NULL
    )
    INTO v_gateway_managed;

    -- Protect authoritative order amounts

    IF v_gateway_managed AND (
        NEW.id IS DISTINCT FROM OLD.id
        OR NEW.user_id IS DISTINCT FROM OLD.user_id
        OR NEW.total_amount IS DISTINCT FROM OLD.total_amount
        OR NEW.subtotal IS DISTINCT FROM OLD.subtotal
        OR NEW.delivery_fee IS DISTINCT FROM OLD.delivery_fee
        OR NEW.tax_amount IS DISTINCT FROM OLD.tax_amount
        OR NEW.discount_amount IS DISTINCT FROM OLD.discount_amount
    ) THEN

        RAISE EXCEPTION
            'Gateway order amounts cannot be modified.';

    END IF;

    -- Ignore unchanged status

    IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
        RETURN NEW;
    END IF;

    -- Require verified payment before fulfillment

    IF NEW.status IN (
        'confirmed',
        'processing',
        'ready_for_dispatch',
        'out_for_delivery',
        'delivered'
    ) THEN

        IF NOT public.gateway_order_can_fulfill(OLD.id) THEN

            RAISE EXCEPTION
                'Verified UPI payment is required before processing.';

        END IF;

    END IF;

    -- Prevent cancellation before captured funds are resolved

    IF NEW.status = 'cancelled'
       AND v_gateway_managed THEN

        IF EXISTS (
            SELECT 1
              FROM public.payments p
             WHERE p.order_id = OLD.id
               AND p.gateway_mode IS NOT NULL
               AND (
                   p.payment_status = 'paid'
                   OR EXISTS (
                       SELECT 1
                         FROM public.payment_gateway_orders g
                         JOIN public.payment_attempts a
                           ON a.gateway_order_record_id = g.id
                        WHERE g.payment_id = p.id
                          AND a.status = 'captured'
                   )
               )
        ) THEN

            RAISE EXCEPTION
                'Resolve captured payments before cancelling this order.';

        END IF;

    END IF;

    RETURN NEW;

END;
$$;


-- =====================================================
-- 3. PROTECT DELIVERY ASSIGNMENT AND PROGRESS
-- =====================================================

CREATE FUNCTION public.guard_gateway_delivery_fulfillment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN

    IF NEW.status IN (
        'assigned',
        'accepted',
        'in_transit',
        'delivered'
    ) THEN

        -- Lock associated order

        PERFORM id
          FROM public.orders
         WHERE id = NEW.order_id
         FOR UPDATE;

        IF NOT FOUND THEN

            RAISE EXCEPTION
                'Delivery order not found.';

        END IF;

        IF NOT public.gateway_order_can_fulfill(NEW.order_id) THEN

            RAISE EXCEPTION
                'Verified UPI payment is required for delivery.';

        END IF;

    END IF;

    RETURN NEW;

END;
$$;


-- =====================================================
-- 4. BLOCK EXTRA PAYMENTS FOR GATEWAY ORDERS
-- =====================================================

CREATE FUNCTION public.guard_gateway_payment_links()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN

    IF TG_OP = 'UPDATE' THEN

        IF NEW.order_id IS NOT DISTINCT FROM OLD.order_id THEN
            RETURN NEW;
        END IF;

    END IF;

    -- Serialize new payment links to the same order

    PERFORM id
      FROM public.orders
     WHERE id = NEW.order_id
     FOR UPDATE;

    IF EXISTS (
        SELECT 1
          FROM public.payments p
         WHERE p.order_id = NEW.order_id
           AND p.gateway_mode IS NOT NULL
    ) THEN

        RAISE EXCEPTION
            'An additional payment cannot be linked to a gateway order.';

    END IF;

    RETURN NEW;

END;
$$;


-- =====================================================
-- 5. CREATE TRIGGERS
-- =====================================================

CREATE TRIGGER trg_guard_gateway_order_fulfillment
BEFORE INSERT OR UPDATE
ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.guard_gateway_order_fulfillment();


CREATE TRIGGER trg_guard_gateway_delivery_fulfillment
BEFORE INSERT OR UPDATE OF status, order_id, delivery_staff_id
ON public.deliveries
FOR EACH ROW
EXECUTE FUNCTION public.guard_gateway_delivery_fulfillment();


CREATE TRIGGER trg_01_guard_gateway_payment_links
BEFORE INSERT OR UPDATE OF order_id
ON public.payments
FOR EACH ROW
EXECUTE FUNCTION public.guard_gateway_payment_links();


-- =====================================================
-- 6. RESTRICT FUNCTION ACCESS
-- =====================================================

REVOKE ALL ON FUNCTION
    public.gateway_order_can_fulfill(uuid)
    FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
    public.guard_gateway_order_fulfillment()
    FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
    public.guard_gateway_delivery_fulfillment()
    FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
    public.guard_gateway_payment_links()
    FROM PUBLIC, anon, authenticated;


COMMIT;