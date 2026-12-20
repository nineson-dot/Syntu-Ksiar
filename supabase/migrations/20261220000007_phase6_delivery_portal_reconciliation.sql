-- ============================================================================
-- Syntu Ksiar – Phase 6 Migration: Delivery Staff Portal Reconciliation
-- ============================================================================
-- PURPOSE:
--   1. Reconcile two live tables currently untracked in supabase/migrations/:
--        - public.delivery_staff_settings
--        - public.delivery_staff_areas
--   2. Codify strict Row Level Security (RLS) policies on both tables so:
--        - Active admins have full management access.
--        - Active delivery staff can read and update ONLY their own
--          availability in public.delivery_staff_settings.
--        - Active delivery staff can read ONLY their own assigned areas in
--          public.delivery_staff_areas.
--        - Customers, anonymous users, and other delivery staff are blocked.
--   3. Preserve any existing live public.mark_order_packed(uuid) function
--      WITHOUT overwriting it (guarded by to_regprocedure(...) IS NULL).
--
-- PRE-FLIGHT INSPECTION (run in Supabase SQL Editor BEFORE executing):
--   SELECT pg_get_functiondef('public.mark_order_packed(uuid)'::regprocedure);
--   SELECT tablename, policyname, cmd, qual, with_check
--     FROM pg_policies
--    WHERE schemaname = 'public'
--      AND tablename IN ('delivery_staff_settings', 'delivery_staff_areas');
--
-- SAFETY:
--   - 100% idempotent (CREATE TABLE IF NOT EXISTS, guarded RPC creation).
--   - Preserves all existing rows in delivery_staff_settings,
--     delivery_staff_areas, deliveries, orders, and profiles.
--   - Does NOT modify existing 12 core tables or Phase 1-5 triggers/policies.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. RECONCILE public.delivery_staff_settings
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.delivery_staff_settings (
    staff_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    availability text NOT NULL DEFAULT 'off_duty'
        CHECK (availability IN ('available', 'off_duty'))
);

-- Ensure CHECK constraint exists if table was created without it
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.delivery_staff_settings'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%availability%'
    ) THEN
        ALTER TABLE public.delivery_staff_settings
            ADD CONSTRAINT delivery_staff_settings_availability_check
            CHECK (availability IN ('available', 'off_duty'));
    END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. RECONCILE public.delivery_staff_areas
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.delivery_staff_areas (
    staff_id uuid NOT NULL
        REFERENCES public.delivery_staff_settings(staff_id) ON DELETE CASCADE,
    delivery_area_id uuid NOT NULL
        REFERENCES public.delivery_areas(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (staff_id, delivery_area_id)
);

CREATE INDEX IF NOT EXISTS idx_delivery_staff_areas_area_id
    ON public.delivery_staff_areas(delivery_area_id);

-- ----------------------------------------------------------------------------
-- 3. GRANTS & ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
REVOKE ALL ON public.delivery_staff_settings FROM PUBLIC, anon;
REVOKE ALL ON public.delivery_staff_areas FROM PUBLIC, anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_staff_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.delivery_staff_areas TO authenticated;

ALTER TABLE public.delivery_staff_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_staff_areas ENABLE ROW LEVEL SECURITY;

-- ---- delivery_staff_settings policies ----
DROP POLICY IF EXISTS delivery_staff_settings_admin_all ON public.delivery_staff_settings;
CREATE POLICY delivery_staff_settings_admin_all
    ON public.delivery_staff_settings FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS delivery_staff_settings_self_select ON public.delivery_staff_settings;
CREATE POLICY delivery_staff_settings_self_select
    ON public.delivery_staff_settings FOR SELECT
    TO authenticated
    USING (
        staff_id = auth.uid()
        AND public.is_delivery_staff()
    );

DROP POLICY IF EXISTS delivery_staff_settings_self_insert ON public.delivery_staff_settings;
CREATE POLICY delivery_staff_settings_self_insert
    ON public.delivery_staff_settings FOR INSERT
    TO authenticated
    WITH CHECK (
        staff_id = auth.uid()
        AND public.is_delivery_staff()
    );

DROP POLICY IF EXISTS delivery_staff_settings_self_update ON public.delivery_staff_settings;
CREATE POLICY delivery_staff_settings_self_update
    ON public.delivery_staff_settings FOR UPDATE
    TO authenticated
    USING (
        staff_id = auth.uid()
        AND public.is_delivery_staff()
    )
    WITH CHECK (
        staff_id = auth.uid()
        AND public.is_delivery_staff()
    );

-- ---- delivery_staff_areas policies ----
DROP POLICY IF EXISTS delivery_staff_areas_admin_all ON public.delivery_staff_areas;
CREATE POLICY delivery_staff_areas_admin_all
    ON public.delivery_staff_areas FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS delivery_staff_areas_self_select ON public.delivery_staff_areas;
CREATE POLICY delivery_staff_areas_self_select
    ON public.delivery_staff_areas FOR SELECT
    TO authenticated
    USING (
        staff_id = auth.uid()
        AND public.is_delivery_staff()
    );

-- ----------------------------------------------------------------------------
-- 4. GUARDED RECONCILIATION FOR public.mark_order_packed(uuid)
-- ----------------------------------------------------------------------------
-- Only creates mark_order_packed if absent so any existing live definition is
-- preserved until explicitly reviewed via pg_get_functiondef().
DO $$
BEGIN
    IF to_regprocedure('public.mark_order_packed(uuid)') IS NULL THEN
        EXECUTE $fn$
            CREATE FUNCTION public.mark_order_packed(p_order_id uuid)
            RETURNS uuid
            LANGUAGE plpgsql
            SECURITY DEFINER
            SET search_path = public
            AS $body$
            DECLARE
                v_uid uuid := auth.uid();
                v_updated_id uuid;
            BEGIN
                IF v_uid IS NULL OR NOT public.is_delivery_staff() THEN
                    RAISE EXCEPTION 'Only active delivery staff can mark orders as packed.';
                END IF;

                IF NOT EXISTS (
                    SELECT 1
                    FROM public.deliveries d
                    WHERE d.order_id = p_order_id
                      AND d.delivery_staff_id = v_uid
                      AND d.status = 'accepted'
                ) THEN
                    RAISE EXCEPTION 'No accepted delivery assignment found for this order.';
                END IF;

                UPDATE public.orders
                   SET status = 'ready_for_dispatch',
                       updated_at = now()
                 WHERE id = p_order_id
                   AND status IN ('confirmed', 'processing')
                RETURNING id INTO v_updated_id;

                IF v_updated_id IS NULL THEN
                    RAISE EXCEPTION 'Order cannot be marked as packed in its current status.';
                END IF;

                RETURN v_updated_id;
            END;
            $body$;
        $fn$;

        REVOKE ALL ON FUNCTION public.mark_order_packed(uuid) FROM PUBLIC, anon;
        GRANT EXECUTE ON FUNCTION public.mark_order_packed(uuid) TO authenticated;
    END IF;
END;
$$;
