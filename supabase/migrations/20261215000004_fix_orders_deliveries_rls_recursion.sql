-- ============================================================================
-- Syntu Ksiar – Hotfix Migration: Resolve Mutual RLS Recursion on orders
-- ============================================================================
-- Root Cause:
--   orders_select_scoped queried public.deliveries, while
--   deliveries_select_scoped queried public.orders, causing PostgreSQL to raise:
--   "infinite recursion detected in policy for relation 'orders'"
--   whenever a non-admin user selected from public.orders.
--
-- Fix:
--   Use a SECURITY DEFINER helper function to check delivery assignment on
--   public.deliveries without re-entering deliveries RLS, breaking the cycle
--   while preserving exact role & rejected-delivery security semantics.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_assigned_delivery_staff_for_order(p_order_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.deliveries d
        WHERE d.order_id = p_order_id
          AND d.delivery_staff_id = auth.uid()
          AND d.status <> 'rejected'
    );
$$;

REVOKE ALL ON FUNCTION public.is_assigned_delivery_staff_for_order(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_assigned_delivery_staff_for_order(uuid) TO authenticated;

DROP POLICY IF EXISTS orders_select_scoped ON public.orders;
CREATE POLICY orders_select_scoped
    ON public.orders FOR SELECT
    TO authenticated
    USING (
        public.is_admin()
        OR (user_id = auth.uid() AND public.is_active_user())
        OR (
            public.is_delivery_staff()
            AND public.is_assigned_delivery_staff_for_order(orders.id)
        )
    );

DROP POLICY IF EXISTS order_items_select_scoped ON public.order_items;
CREATE POLICY order_items_select_scoped
    ON public.order_items FOR SELECT
    TO authenticated
    USING (
        public.is_admin()
        OR (
            public.is_active_user()
            AND EXISTS (
                SELECT 1 FROM public.orders o
                WHERE o.id = order_items.order_id
                  AND o.user_id = auth.uid()
            )
        )
        OR (
            public.is_delivery_staff()
            AND public.is_assigned_delivery_staff_for_order(order_items.order_id)
        )
    );
