-- =====================================================
-- SYNTU KSIAR
-- Phase 8: UPI Gateway Safety Infrastructure
-- =====================================================

BEGIN;

-- =====================================================
-- 1. CLASSIFY GATEWAY PAYMENTS
-- =====================================================

ALTER TABLE public.payments
    ADD COLUMN gateway_mode text;

ALTER TABLE public.payments
    ADD CONSTRAINT chk_payments_gateway_mode
    CHECK (
        gateway_mode IS NULL
        OR (
            gateway_mode IN ('test', 'live')
            AND gateway_name IS NOT DISTINCT FROM 'razorpay'
            AND payment_method = 'upi'
            AND currency = 'INR'
        )
    );

-- Ensure gateway records match their payment environment

ALTER TABLE public.payments
    ADD CONSTRAINT uq_payments_id_gateway_mode
    UNIQUE (id, gateway_mode);

ALTER TABLE public.payment_gateway_orders
    ADD CONSTRAINT fk_gateway_order_payment_mode
    FOREIGN KEY (payment_id, gateway_mode)
    REFERENCES public.payments(id, gateway_mode)
    ON DELETE RESTRICT;

-- =====================================================
-- 2. PAYMENT GATEWAY CONFIGURATION
-- =====================================================

CREATE TABLE public.payment_gateway_config (

    singleton boolean PRIMARY KEY DEFAULT true
        CHECK (singleton = true),

    mode text NOT NULL DEFAULT 'disabled'
        CHECK (
            mode IN (
                'disabled',
                'test',
                'live'
            )
        ),

    updated_at timestamptz NOT NULL DEFAULT now()

);

-- Keep gateway disabled by default

INSERT INTO public.payment_gateway_config (
    singleton,
    mode
)
VALUES (
    true,
    'disabled'
);

-- =====================================================
-- 3. PROCESSED WEBHOOK EVENTS
-- =====================================================

CREATE TABLE public.payment_webhook_events (

    gateway_mode text NOT NULL
        CHECK (
            gateway_mode IN ('test', 'live')
        ),

    event_id text NOT NULL
        CHECK (
            length(event_id) BETWEEN 1 AND 200
        ),

    event_type text NOT NULL,

    payment_id uuid NOT NULL
        REFERENCES public.payments(id)
        ON DELETE RESTRICT,

    processed_at timestamptz NOT NULL DEFAULT now(),

    PRIMARY KEY (
        gateway_mode,
        event_id
    )

);

CREATE INDEX idx_payment_webhook_events_payment_id
    ON public.payment_webhook_events(payment_id);

-- =====================================================
-- 4. ENABLE ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE public.payment_gateway_config
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.payment_webhook_events
    ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- 5. RESTRICT DIRECT ACCESS
-- =====================================================

REVOKE ALL
    ON public.payment_gateway_config
    FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL
    ON public.payment_webhook_events
    FROM PUBLIC, anon, authenticated, service_role;

-- Backend can read gateway configuration

GRANT SELECT
    ON public.payment_gateway_config
    TO service_role;

-- Backend can record processed webhook events

GRANT SELECT, INSERT
    ON public.payment_webhook_events
    TO service_role;

COMMIT;