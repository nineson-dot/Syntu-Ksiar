-- =========================================
-- ADMIN REALTIME ORDER NOTIFICATIONS
-- =========================================

DO $$
BEGIN

  IF (
    SELECT COUNT(*)
    FROM pg_class c
    JOIN pg_namespace n
      ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname IN ('orders', 'payments')
      AND c.relrowsecurity = true
  ) <> 2 THEN

    RAISE EXCEPTION
      'Orders and payments tables must exist with RLS enabled.';

  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'orders'
  ) THEN

    ALTER PUBLICATION supabase_realtime
    ADD TABLE public.orders;

  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'payments'
  ) THEN

    ALTER PUBLICATION supabase_realtime
    ADD TABLE public.payments;

  END IF;

END $$;
