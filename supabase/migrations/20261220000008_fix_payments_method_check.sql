-- ============================================================================
-- Syntu Ksiar – Fix payments_payment_method_check constraint
-- ============================================================================
-- Migration 3's dynamic lookup matched chk_payments_paid_requires_reference
-- (which also contains "payment_method" in its expression), leaving the legacy
-- payments_payment_method_check constraint in place without 'bank_transfer'
-- and 'pay_at_store'.
--
-- This idempotent migration drops the legacy constraint by exact name and
-- ensures chk_payments_method_valid permits all supported payment methods.
-- ============================================================================

ALTER TABLE public.payments
    DROP CONSTRAINT IF EXISTS payments_payment_method_check;

ALTER TABLE public.payments
    DROP CONSTRAINT IF EXISTS chk_payments_method_valid;

ALTER TABLE public.payments
    ADD CONSTRAINT chk_payments_method_valid
    CHECK (payment_method IN (
        'cod',
        'upi',
        'bank_transfer',
        'pay_at_store',
        'card',
        'net_banking',
        'wallet'
    ));
