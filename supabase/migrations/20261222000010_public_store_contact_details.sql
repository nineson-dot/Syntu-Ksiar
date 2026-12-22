-- ============================================================================
-- Syntu Ksiar – Migration 10: Public Store Contact Details
-- ============================================================================
-- PURPOSE:
--   1. Connect Admin Settings to the customer footer.
--   2. Allow customers and guests to access public business contact details.
--   3. Preserve existing payment, delivery and authentication functions.
--   4. Avoid granting direct public access to the settings table.
--
-- This function exposes only the selected business information.
-- Contact fields must contain information intended for public access.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.get_public_store_contact_details()
RETURNS TABLE (
    store_name text,
    contact_email text,
    contact_phone text,
    store_address text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$

    SELECT
        s.store_name::text,
        s.contact_email::text,
        s.contact_phone::text,
        s.store_address::text

    FROM public.settings AS s

    WHERE s.singleton_guard = true

    LIMIT 1;

$function$;

REVOKE ALL
ON FUNCTION public.get_public_store_contact_details()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE
ON FUNCTION public.get_public_store_contact_details()
TO anon, authenticated;

COMMIT;