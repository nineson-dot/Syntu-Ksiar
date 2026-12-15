-- ============================================================================
-- Syntu Ksiar – Phase 4 Migration: Delivery Status Sync Fix
-- ============================================================================
-- Updates ONLY public.handle_delivery_status_change() so that orders in
-- 'ready_for_dispatch' transition to 'out_for_delivery' when delivery staff
-- starts delivery ('in_transit').
--
-- Preserves all existing guard checks, finite state machine transitions,
-- timestamps, failed-delivery rollback, tables, triggers, and RLS policies.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_delivery_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Prevent delivery staff from tampering with assignment metadata
    IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
        IF NEW.order_id IS DISTINCT FROM OLD.order_id
           OR NEW.delivery_staff_id IS DISTINCT FROM OLD.delivery_staff_id
           OR NEW.assigned_by IS DISTINCT FROM OLD.assigned_by
           OR NEW.assigned_at IS DISTINCT FROM OLD.assigned_at THEN
            RAISE EXCEPTION 'Delivery staff cannot modify assignment metadata.';
        END IF;
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status THEN
        -- Strict finite state machine for delivery lifecycle
        IF OLD.status = 'assigned' AND NEW.status NOT IN ('accepted', 'rejected') THEN
            RAISE EXCEPTION 'Invalid delivery transition from % to %.', OLD.status, NEW.status;
        ELSIF OLD.status = 'accepted' AND NEW.status NOT IN ('in_transit', 'failed') THEN
            RAISE EXCEPTION 'Invalid delivery transition from % to %.', OLD.status, NEW.status;
        ELSIF OLD.status = 'in_transit' AND NEW.status NOT IN ('delivered', 'failed') THEN
            RAISE EXCEPTION 'Invalid delivery transition from % to %.', OLD.status, NEW.status;
        ELSIF OLD.status IN ('rejected', 'delivered', 'failed') THEN
            RAISE EXCEPTION 'Delivery in terminal status % cannot be modified.', OLD.status;
        END IF;

        IF NEW.status = 'accepted' AND NEW.accepted_at IS NULL THEN
            NEW.accepted_at := now();
        ELSIF NEW.status = 'rejected' AND NEW.rejected_at IS NULL THEN
            NEW.rejected_at := now();
        ELSIF NEW.status = 'in_transit' THEN
            IF NEW.started_at IS NULL THEN
                NEW.started_at := now();
            END IF;
            UPDATE public.orders
               SET status = 'out_for_delivery',
                   updated_at = now()
             WHERE id = NEW.order_id
               AND status IN ('confirmed', 'processing', 'ready_for_dispatch');
        ELSIF NEW.status = 'delivered' THEN
            IF NEW.delivered_at IS NULL THEN
                NEW.delivered_at := now();
            END IF;
            UPDATE public.orders
               SET status = 'delivered',
                   updated_at = now()
             WHERE id = NEW.order_id
               AND status = 'out_for_delivery';
        ELSIF NEW.status = 'failed' THEN
            -- Revert order from 'out_for_delivery' back to 'processing' so an
            -- admin can either reassign a new delivery attempt or cancel the order
            -- (which automatically restores product stock).
            UPDATE public.orders
               SET status = 'processing',
                   updated_at = now()
             WHERE id = NEW.order_id
               AND status = 'out_for_delivery';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;
