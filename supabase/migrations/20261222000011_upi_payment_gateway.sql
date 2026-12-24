-- =====================================================
-- SYNTU KSIAR
-- Phase 8: UPI Payment Gateway Infrastructure
-- =====================================================

BEGIN;

-- =====================================================
-- 1. PAYMENT GATEWAY ORDERS
-- =====================================================

CREATE TABLE public.payment_gateway_orders (

    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    payment_id uuid NOT NULL UNIQUE
        REFERENCES public.payments(id)
        ON DELETE RESTRICT,

    gateway_name text NOT NULL DEFAULT 'razorpay'
        CHECK (gateway_name = 'razorpay'),

    gateway_mode text NOT NULL
        CHECK (gateway_mode IN ('test', 'live')),

    gateway_order_id text,

    receipt varchar(40) NOT NULL UNIQUE
        CHECK (length(receipt) > 0),

    amount_paise bigint NOT NULL
        CHECK (amount_paise > 0),

    currency text NOT NULL DEFAULT 'INR'
        CHECK (currency = 'INR'),

    status text NOT NULL DEFAULT 'creating'
        CHECK (
            status IN (
                'creating',
                'created',
                'paid',
                'needs_review'
            )
        ),

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now(),

    UNIQUE (gateway_mode, gateway_order_id),

    CONSTRAINT chk_gateway_order_id_required
        CHECK (
            status NOT IN ('created', 'paid')
            OR gateway_order_id IS NOT NULL
        )

);

-- =====================================================
-- 2. PAYMENT ATTEMPTS
-- =====================================================

CREATE TABLE public.payment_attempts (

    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    gateway_order_record_id uuid NOT NULL
        REFERENCES public.payment_gateway_orders(id)
        ON DELETE RESTRICT,

    gateway_payment_id text NOT NULL UNIQUE,

    amount_paise bigint NOT NULL
        CHECK (amount_paise > 0),

    currency text NOT NULL DEFAULT 'INR'
        CHECK (currency = 'INR'),

    status text NOT NULL DEFAULT 'created'
        CHECK (
            status IN (
                'created',
                'authorized',
                'captured',
                'failed',
                'refunded'
            )
        ),

    verified_at timestamptz,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now()

);

-- =====================================================
-- 3. INDEXES
-- =====================================================

CREATE INDEX idx_payment_attempts_gateway_order
    ON public.payment_attempts(gateway_order_record_id);

-- =====================================================
-- 4. ENABLE ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE public.payment_gateway_orders
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.payment_attempts
    ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- 5. RESTRICT DIRECT ACCESS
-- =====================================================

REVOKE ALL ON public.payment_gateway_orders
    FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON public.payment_attempts
    FROM PUBLIC, anon, authenticated, service_role;

-- =====================================================
-- 6. ALLOW SERVER-SIDE ACCESS
-- =====================================================

GRANT SELECT, INSERT, UPDATE
    ON public.payment_gateway_orders
    TO service_role;

GRANT SELECT, INSERT, UPDATE
    ON public.payment_attempts
    TO service_role;

COMMIT;