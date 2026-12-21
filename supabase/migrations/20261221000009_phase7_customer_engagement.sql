-- ============================================================================
-- Syntu Ksiar – Phase 7 Migration: Customer Engagement
-- Modules:
--   7A. Customer Wishlist       (public.wishlist_items)
--   7B. Customer Notifications  (public.customer_notifications + triggers)
--   7C. Customer Preferences    (public.customer_preferences)
-- ============================================================================
-- PRE-FLIGHT CHECKS (run in Supabase SQL Editor BEFORE executing):
--   SELECT table_name
--     FROM information_schema.tables
--    WHERE table_schema = 'public'
--      AND table_name IN ('wishlist_items', 'customer_notifications', 'customer_preferences');
--
--   SELECT trigger_name, event_object_table, action_timing, event_manipulation
--     FROM information_schema.triggers
--    WHERE trigger_schema = 'public'
--      AND event_object_table IN ('orders', 'payments');
--
-- SAFETY:
--   - 100% idempotent (CREATE TABLE IF NOT EXISTS, CREATE OR REPLACE FUNCTION,
--     DROP POLICY IF EXISTS, DROP TRIGGER IF EXISTS).
--   - Does NOT alter or drop any existing Phase 1-6 tables, columns, or policies.
--   - Notification triggers are strictly non-blocking (EXCEPTION WHEN OTHERS).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. MODULE 7C: public.customer_preferences
--    (Created first because notification triggers read order_updates /
--     payment_updates preferences.)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customer_preferences (
    user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    order_updates boolean NOT NULL DEFAULT true,
    payment_updates boolean NOT NULL DEFAULT true,
    promotional_offers boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_customer_preferences_updated_at ON public.customer_preferences;
CREATE TRIGGER trg_customer_preferences_updated_at
    BEFORE UPDATE ON public.customer_preferences
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

REVOKE ALL ON public.customer_preferences FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON public.customer_preferences TO authenticated;

ALTER TABLE public.customer_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS customer_preferences_select_own ON public.customer_preferences;
CREATE POLICY customer_preferences_select_own
    ON public.customer_preferences FOR SELECT
    TO authenticated
    USING (
        (user_id = auth.uid() AND public.is_active_user())
        OR public.is_admin()
    );

DROP POLICY IF EXISTS customer_preferences_insert_own ON public.customer_preferences;
CREATE POLICY customer_preferences_insert_own
    ON public.customer_preferences FOR INSERT
    TO authenticated
    WITH CHECK (
        user_id = auth.uid()
        AND public.is_active_user()
    );

DROP POLICY IF EXISTS customer_preferences_update_own ON public.customer_preferences;
CREATE POLICY customer_preferences_update_own
    ON public.customer_preferences FOR UPDATE
    TO authenticated
    USING (
        user_id = auth.uid()
        AND public.is_active_user()
    )
    WITH CHECK (
        user_id = auth.uid()
        AND public.is_active_user()
    );

-- ----------------------------------------------------------------------------
-- 2. MODULE 7A: public.wishlist_items
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wishlist_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_wishlist_items_user_product UNIQUE (user_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlist_items_user_created
    ON public.wishlist_items(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_wishlist_items_product_id
    ON public.wishlist_items(product_id);

REVOKE ALL ON public.wishlist_items FROM PUBLIC, anon;
GRANT SELECT, INSERT, DELETE ON public.wishlist_items TO authenticated;

ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS wishlist_items_select_own ON public.wishlist_items;
CREATE POLICY wishlist_items_select_own
    ON public.wishlist_items FOR SELECT
    TO authenticated
    USING (
        user_id = auth.uid()
        AND public.is_active_user()
    );

DROP POLICY IF EXISTS wishlist_items_insert_own ON public.wishlist_items;
CREATE POLICY wishlist_items_insert_own
    ON public.wishlist_items FOR INSERT
    TO authenticated
    WITH CHECK (
        user_id = auth.uid()
        AND public.is_active_user()
        AND EXISTS (
            SELECT 1
            FROM public.products p
            WHERE p.id = wishlist_items.product_id
        )
    );

DROP POLICY IF EXISTS wishlist_items_delete_own ON public.wishlist_items;
CREATE POLICY wishlist_items_delete_own
    ON public.wishlist_items FOR DELETE
    TO authenticated
    USING (
        user_id = auth.uid()
        AND public.is_active_user()
    );

-- ----------------------------------------------------------------------------
-- 3. MODULE 7B: public.customer_notifications
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customer_notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    order_id uuid REFERENCES public.orders(id) ON DELETE CASCADE,
    type text NOT NULL CHECK (type IN ('order', 'payment', 'delivery', 'system')),
    event_key text NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    link text,
    is_read boolean NOT NULL DEFAULT false,
    read_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_customer_notifications_user_event UNIQUE (user_id, event_key)
);

CREATE INDEX IF NOT EXISTS idx_customer_notifications_user_created
    ON public.customer_notifications(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_customer_notifications_user_unread
    ON public.customer_notifications(user_id, is_read)
    WHERE is_read = false;

-- Tamper-protection trigger: customers may ONLY update is_read / read_at
CREATE OR REPLACE FUNCTION public.protect_customer_notification_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.user_id IS DISTINCT FROM OLD.user_id
           OR NEW.order_id IS DISTINCT FROM OLD.order_id
           OR NEW.type IS DISTINCT FROM OLD.type
           OR NEW.event_key IS DISTINCT FROM OLD.event_key
           OR NEW.title IS DISTINCT FROM OLD.title
           OR NEW.message IS DISTINCT FROM OLD.message
           OR NEW.link IS DISTINCT FROM OLD.link
           OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
            RAISE EXCEPTION 'Customers can only update notification read status.';
        END IF;
    END IF;

    IF NEW.is_read = true AND NEW.read_at IS NULL THEN
        NEW.read_at := now();
    ELSIF NEW.is_read = false THEN
        NEW.read_at := NULL;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_customer_notifications_protect ON public.customer_notifications;
CREATE TRIGGER trg_customer_notifications_protect
    BEFORE UPDATE ON public.customer_notifications
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_customer_notification_fields();

REVOKE ALL ON public.customer_notifications FROM PUBLIC, anon;
GRANT SELECT, UPDATE ON public.customer_notifications TO authenticated;
GRANT INSERT, DELETE ON public.customer_notifications TO authenticated;

ALTER TABLE public.customer_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS customer_notifications_select_own ON public.customer_notifications;
CREATE POLICY customer_notifications_select_own
    ON public.customer_notifications FOR SELECT
    TO authenticated
    USING (
        (user_id = auth.uid() AND public.is_active_user())
        OR public.is_admin()
    );

DROP POLICY IF EXISTS customer_notifications_update_own ON public.customer_notifications;
CREATE POLICY customer_notifications_update_own
    ON public.customer_notifications FOR UPDATE
    TO authenticated
    USING (
        user_id = auth.uid()
        AND public.is_active_user()
    )
    WITH CHECK (
        user_id = auth.uid()
        AND public.is_active_user()
    );

-- Only admins (or SECURITY DEFINER triggers) can insert/delete notifications directly
DROP POLICY IF EXISTS customer_notifications_insert_admin ON public.customer_notifications;
CREATE POLICY customer_notifications_insert_admin
    ON public.customer_notifications FOR INSERT
    TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS customer_notifications_delete_admin ON public.customer_notifications;
CREATE POLICY customer_notifications_delete_admin
    ON public.customer_notifications FOR DELETE
    TO authenticated
    USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 4. NON-BLOCKING ORDER & PAYMENT NOTIFICATION TRIGGERS
-- ----------------------------------------------------------------------------

-- 4A. Order lifecycle notifications (respects customer_preferences.order_updates)
CREATE OR REPLACE FUNCTION public.notify_customer_on_order_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_allow_order_updates boolean := true;
    v_event_key text;
    v_type text := 'order';
    v_title text;
    v_message text;
    v_link text;
BEGIN
    -- Verify customer profile exists before generating notification
    IF NEW.user_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.profiles p WHERE p.id = NEW.user_id
    ) THEN
        RETURN NEW;
    END IF;

    -- Respect customer's order_updates preference (defaults to true if unset)
    SELECT COALESCE(cp.order_updates, true)
      INTO v_allow_order_updates
      FROM public.customer_preferences cp
     WHERE cp.user_id = NEW.user_id;

    IF NOT COALESCE(v_allow_order_updates, true) THEN
        RETURN NEW;
    END IF;

    v_link := '/track-order/' || NEW.id::text;

    IF TG_OP = 'INSERT' THEN
        v_event_key := 'order:' || NEW.id::text || ':placed';
        v_title := 'Order Placed';
        v_message := 'Your order #' || NEW.order_number || ' has been placed and is awaiting confirmation.';
    ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
        v_event_key := 'order:' || NEW.id::text || ':status:' || NEW.status;

        IF NEW.status = 'confirmed' THEN
            v_title := 'Order Confirmed';
            v_message := 'Your order #' || NEW.order_number || ' has been confirmed and is being prepared.';
        ELSIF NEW.status = 'processing' THEN
            v_title := 'Order Processing';
            v_message := 'Your order #' || NEW.order_number || ' is now being processed.';
        ELSIF NEW.status = 'ready_for_dispatch' THEN
            v_title := 'Order Packed & Ready';
            v_message := 'Your order #' || NEW.order_number || ' has been packed and is ready for dispatch.';
        ELSIF NEW.status = 'out_for_delivery' THEN
            v_type := 'delivery';
            v_title := 'Out for Delivery';
            v_message := 'Your order #' || NEW.order_number || ' is out for delivery.';
        ELSIF NEW.status = 'delivered' THEN
            v_type := 'delivery';
            v_title := 'Order Delivered';
            v_message := 'Your order #' || NEW.order_number || ' has been delivered. Thank you for shopping with Syntu Ksiar!';
        ELSIF NEW.status = 'cancelled' THEN
            v_title := 'Order Cancelled';
            v_message := 'Your order #' || NEW.order_number || ' has been cancelled.';
        ELSE
            RETURN NEW;
        END IF;
    ELSE
        RETURN NEW;
    END IF;

    BEGIN
        INSERT INTO public.customer_notifications (
            user_id,
            order_id,
            type,
            event_key,
            title,
            message,
            link
        )
        VALUES (
            NEW.user_id,
            NEW.id,
            v_type,
            v_event_key,
            v_title,
            v_message,
            v_link
        )
        ON CONFLICT (user_id, event_key) DO NOTHING;
    EXCEPTION
        WHEN OTHERS THEN
            RAISE WARNING 'Non-blocking order notification insert failed for order %: %', NEW.id, SQLERRM;
    END;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_notify_customer ON public.orders;
CREATE TRIGGER trg_orders_notify_customer
    AFTER INSERT OR UPDATE OF status ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.notify_customer_on_order_event();

-- 4B. Payment status notifications (respects customer_preferences.payment_updates)
CREATE OR REPLACE FUNCTION public.notify_customer_on_payment_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_order_user_id uuid;
    v_order_number text;
    v_allow_payment_updates boolean := true;
    v_event_key text;
    v_title text;
    v_message text;
    v_link text;
BEGIN
    IF NEW.payment_status IS NOT DISTINCT FROM OLD.payment_status THEN
        RETURN NEW;
    END IF;

    IF NEW.payment_status NOT IN ('paid', 'refunded', 'failed') THEN
        RETURN NEW;
    END IF;

    -- Verify order ownership matches payment user_id
    SELECT o.user_id, o.order_number
      INTO v_order_user_id, v_order_number
      FROM public.orders o
     WHERE o.id = NEW.order_id;

    IF v_order_user_id IS NULL OR v_order_user_id <> NEW.user_id THEN
        RETURN NEW;
    END IF;

    -- Respect customer's payment_updates preference (defaults to true if unset)
    SELECT COALESCE(cp.payment_updates, true)
      INTO v_allow_payment_updates
      FROM public.customer_preferences cp
     WHERE cp.user_id = NEW.user_id;

    IF NOT COALESCE(v_allow_payment_updates, true) THEN
        RETURN NEW;
    END IF;

    v_event_key := 'payment:' || NEW.id::text || ':status:' || NEW.payment_status;
    v_link := '/order-confirmation/' || NEW.order_id::text;

    IF NEW.payment_status = 'paid' THEN
        v_title := 'Payment Received';
        v_message := 'Payment for order #' || v_order_number || ' has been verified and recorded as paid.';
    ELSIF NEW.payment_status = 'refunded' THEN
        v_title := 'Payment Refunded';
        v_message := 'A refund for order #' || v_order_number || ' has been recorded.';
    ELSIF NEW.payment_status = 'failed' THEN
        v_title := 'Payment Failed';
        v_message := 'Payment for order #' || v_order_number || ' was marked as failed. Please contact support if needed.';
    END IF;

    BEGIN
        INSERT INTO public.customer_notifications (
            user_id,
            order_id,
            type,
            event_key,
            title,
            message,
            link
        )
        VALUES (
            NEW.user_id,
            NEW.order_id,
            'payment',
            v_event_key,
            v_title,
            v_message,
            v_link
        )
        ON CONFLICT (user_id, event_key) DO NOTHING;
    EXCEPTION
        WHEN OTHERS THEN
            RAISE WARNING 'Non-blocking payment notification insert failed for payment %: %', NEW.id, SQLERRM;
    END;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payments_notify_customer ON public.payments;
CREATE TRIGGER trg_payments_notify_customer
    AFTER UPDATE OF payment_status ON public.payments
    FOR EACH ROW
    EXECUTE FUNCTION public.notify_customer_on_payment_event();
