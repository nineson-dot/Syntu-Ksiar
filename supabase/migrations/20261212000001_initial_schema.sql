-- ============================================================================
-- Syntu Ksiar – Hardened Initial PostgreSQL & Supabase Migration (v2)
-- ============================================================================
-- Preserves the 12-table architecture with production-grade security hardening:
--   1. Server-side atomic checkout RPC (create_order_from_cart) prevents
--      client-side price, total, quantity, and order status manipulation.
--   2. Row-level locking (FOR UPDATE) guarantees atomic stock validation and
--      deduction during concurrent checkouts; stock auto-restores on cancel.
--   3. Customers cannot insert or mark payments as paid; only trusted server
--      webhooks (service_role, after off-DB gateway signature verification)
--      or authorized admins can settle payments.
--   4. Strict finite state machines enforce valid order, payment, and delivery
--      status transitions; failed deliveries revert orders to 'processing' for
--      reassignment or cancellation.
--   5. Locked-down bootstrap_initial_admin() safely initializes the first
--      admin account (explicitly granted to postgres & service_role only).
--   6. Business settings table is admin-only; safe storefront config is
--      exposed via get_public_store_settings().
--   7. All RLS policies block inactive accounts (is_active = false), prevent
--      privilege escalation, and revoke rejected-delivery access immediately.
--
-- Pre-flight check recommended before execution (inspect custom auth triggers):
--   SELECT tgname, proname FROM pg_trigger t
--   JOIN pg_proc p ON p.oid = t.tgfoid
--   JOIN pg_class c ON c.oid = t.tgrelid
--   JOIN pg_namespace n ON n.oid = c.relnamespace
--   WHERE n.nspname = 'auth' AND c.relname = 'users' AND NOT t.tgisinternal;
--
-- Safe to execute without dropping existing tables or deleting existing data.
-- Target Platform: Supabase (PostgreSQL 15+)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. EXTENSIONS
-- ----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 2. SEQUENCES
-- ----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START WITH 1 INCREMENT BY 1;

-- ----------------------------------------------------------------------------
-- 3. CORE TABLES (12-TABLE ARCHITECTURE)
-- ----------------------------------------------------------------------------

-- 3.1 Profiles (linked 1:1 to Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name text NOT NULL CHECK (char_length(trim(full_name)) > 0),
    email text NOT NULL UNIQUE,
    phone text,
    avatar_url text,
    role text NOT NULL DEFAULT 'customer'
        CHECK (role IN ('admin', 'customer', 'delivery_staff')),
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.2 Addresses (multiple delivery addresses per customer)
CREATE TABLE IF NOT EXISTS public.addresses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    label text,
    recipient_name text NOT NULL CHECK (char_length(trim(recipient_name)) > 0),
    phone text NOT NULL CHECK (char_length(trim(phone)) > 0),
    address_line1 text NOT NULL CHECK (char_length(trim(address_line1)) > 0),
    address_line2 text,
    landmark text,
    city text NOT NULL CHECK (char_length(trim(city)) > 0),
    state text NOT NULL CHECK (char_length(trim(state)) > 0),
    postal_code text NOT NULL CHECK (char_length(trim(postal_code)) > 0),
    country text NOT NULL DEFAULT 'India',
    is_default boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.3 Categories
CREATE TABLE IF NOT EXISTS public.categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name varchar(100) NOT NULL CHECK (char_length(trim(name)) > 0),
    slug text NOT NULL UNIQUE CHECK (char_length(trim(slug)) > 0),
    description text,
    image_url text,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.4 Products
CREATE TABLE IF NOT EXISTS public.products (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
    name varchar(150) NOT NULL CHECK (char_length(trim(name)) > 0),
    slug text NOT NULL UNIQUE CHECK (char_length(trim(slug)) > 0),
    description text,
    price numeric(10, 2) NOT NULL CHECK (price > 0),
    stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    low_stock_threshold integer NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
    is_active boolean NOT NULL DEFAULT true,
    is_featured boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.5 Product Images (multiple images per product; primary image is main)
CREATE TABLE IF NOT EXISTS public.product_images (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    image_url text NOT NULL CHECK (char_length(trim(image_url)) > 0),
    alt_text text,
    sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
    is_primary boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.6 Carts (one active cart per user)
CREATE TABLE IF NOT EXISTS public.carts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.7 Cart Items
CREATE TABLE IF NOT EXISTS public.cart_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    cart_id uuid NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
    product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    quantity integer NOT NULL CHECK (quantity > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_cart_items_cart_product UNIQUE (cart_id, product_id)
);

-- 3.8 Orders (preserves shipping address snapshot + server-calculated totals)
CREATE TABLE IF NOT EXISTS public.orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number text NOT NULL UNIQUE,
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    address_id uuid REFERENCES public.addresses(id) ON DELETE SET NULL,
    shipping_recipient_name text NOT NULL,
    shipping_phone text NOT NULL,
    shipping_address_line1 text NOT NULL,
    shipping_address_line2 text,
    shipping_landmark text,
    shipping_city text NOT NULL,
    shipping_state text NOT NULL,
    shipping_postal_code text NOT NULL,
    shipping_country text NOT NULL DEFAULT 'India',
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending',
            'confirmed',
            'processing',
            'out_for_delivery',
            'delivered',
            'cancelled'
        )),
    subtotal numeric(10, 2) NOT NULL CHECK (subtotal >= 0),
    delivery_fee numeric(10, 2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
    tax_amount numeric(10, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
    discount_amount numeric(10, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    total_amount numeric(10, 2) NOT NULL CHECK (total_amount >= 0),
    notes text,
    cancelled_reason text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT chk_orders_total_matches
        CHECK (total_amount = subtotal + delivery_fee + tax_amount - discount_amount)
);

-- 3.9 Order Items (preserves product name & unit price snapshots)
CREATE TABLE IF NOT EXISTS public.order_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
    product_name text NOT NULL CHECK (char_length(trim(product_name)) > 0),
    product_image_url text,
    unit_price numeric(10, 2) NOT NULL CHECK (unit_price > 0),
    quantity integer NOT NULL CHECK (quantity > 0),
    line_total numeric(10, 2) GENERATED ALWAYS AS (unit_price * quantity) STORED,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.10 Payments
CREATE TABLE IF NOT EXISTS public.payments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    amount numeric(10, 2) NOT NULL CHECK (amount > 0),
    currency varchar(3) NOT NULL DEFAULT 'INR',
    payment_method text NOT NULL
        CHECK (payment_method IN ('upi', 'card', 'net_banking', 'wallet', 'cod')),
    payment_status text NOT NULL DEFAULT 'pending'
        CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
    transaction_reference text UNIQUE,
    gateway_name text,
    paid_at timestamptz,
    verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    verified_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT chk_payments_paid_requires_reference
        CHECK (
            payment_status <> 'paid'
            OR payment_method = 'cod'
            OR (transaction_reference IS NOT NULL AND char_length(trim(transaction_reference)) > 0)
        )
);

-- 3.11 Deliveries (assign, accept, reject, start, complete & reassignment)
CREATE TABLE IF NOT EXISTS public.deliveries (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
    delivery_staff_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    status text NOT NULL DEFAULT 'assigned'
        CHECK (status IN (
            'assigned',
            'accepted',
            'rejected',
            'in_transit',
            'delivered',
            'failed'
        )),
    assigned_at timestamptz NOT NULL DEFAULT now(),
    accepted_at timestamptz,
    rejected_at timestamptz,
    rejection_reason text,
    started_at timestamptz,
    delivered_at timestamptz,
    delivery_notes text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT chk_deliveries_rejection_reason
        CHECK (
            status <> 'rejected'
            OR (rejection_reason IS NOT NULL AND char_length(trim(rejection_reason)) > 0)
        ),
    CONSTRAINT chk_deliveries_failure_notes
        CHECK (
            status <> 'failed'
            OR (delivery_notes IS NOT NULL AND char_length(trim(delivery_notes)) > 0)
        )
);

-- 3.12 Settings (singleton business configuration; private to admins directly)
CREATE TABLE IF NOT EXISTS public.settings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    store_name text NOT NULL DEFAULT 'Syntu Ksiar',
    tagline text DEFAULT 'Fresh flowers and plants delivered to your doorstep',
    contact_email text,
    contact_phone text,
    store_address text,
    currency_code varchar(3) NOT NULL DEFAULT 'INR',
    currency_symbol varchar(5) NOT NULL DEFAULT '₹',
    delivery_fee numeric(10, 2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
    free_delivery_threshold numeric(10, 2)
        CHECK (free_delivery_threshold IS NULL OR free_delivery_threshold >= 0),
    tax_rate numeric(5, 2) NOT NULL DEFAULT 0 CHECK (tax_rate >= 0 AND tax_rate <= 100),
    low_stock_threshold integer NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
    is_store_open boolean NOT NULL DEFAULT true,
    singleton_guard boolean NOT NULL DEFAULT true UNIQUE CHECK (singleton_guard = true),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Seed default settings row if absent
INSERT INTO public.settings (store_name)
VALUES ('Syntu Ksiar')
ON CONFLICT (singleton_guard) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. INDEXES
-- ----------------------------------------------------------------------------

-- Profiles
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_is_active ON public.profiles(is_active);

-- Addresses
CREATE INDEX IF NOT EXISTS idx_addresses_user_id ON public.addresses(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_addresses_single_default_per_user
    ON public.addresses(user_id)
    WHERE is_default = true;

-- Categories
CREATE INDEX IF NOT EXISTS idx_categories_is_active ON public.categories(is_active);

-- Products
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_is_active ON public.products(is_active);
CREATE INDEX IF NOT EXISTS idx_products_is_featured ON public.products(is_featured)
    WHERE is_featured = true;
CREATE INDEX IF NOT EXISTS idx_products_stock_quantity ON public.products(stock_quantity);

-- Product Images
CREATE INDEX IF NOT EXISTS idx_product_images_product_id_sort
    ON public.product_images(product_id, sort_order);
CREATE UNIQUE INDEX IF NOT EXISTS uq_product_images_single_primary
    ON public.product_images(product_id)
    WHERE is_primary = true;

-- Cart Items
CREATE INDEX IF NOT EXISTS idx_cart_items_cart_id ON public.cart_items(cart_id);
CREATE INDEX IF NOT EXISTS idx_cart_items_product_id ON public.cart_items(product_id);

-- Orders
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);

-- Order Items
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items(product_id);

-- Payments
CREATE INDEX IF NOT EXISTS idx_payments_order_id ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_user_id ON public.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(payment_status);
CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_single_paid_per_order
    ON public.payments(order_id)
    WHERE payment_status = 'paid';

-- Deliveries
CREATE INDEX IF NOT EXISTS idx_deliveries_order_id ON public.deliveries(order_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_staff_status
    ON public.deliveries(delivery_staff_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS uq_deliveries_one_active_per_order
    ON public.deliveries(order_id)
    WHERE status IN ('assigned', 'accepted', 'in_transit');

-- ----------------------------------------------------------------------------
-- 5. SECURITY HELPERS, BUSINESS FUNCTIONS & TRIGGERS
-- ----------------------------------------------------------------------------

-- 5.1 Generic updated_at timestamp maintenance
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

-- 5.2 Auto-generate human-readable order_number when omitted
CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.order_number IS NULL OR char_length(trim(NEW.order_number)) = 0 THEN
        NEW.order_number :=
            'SK-' || to_char(now(), 'YYYY') || '-' ||
            lpad(nextval('public.order_number_seq')::text, 6, '0');
    END IF;
    RETURN NEW;
END;
$$;

-- 5.3 Role & active-account lookup helpers (SECURITY DEFINER avoids RLS recursion)
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role
    FROM public.profiles
    WHERE id = auth.uid() AND is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid() AND is_active = true
    );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT COALESCE(public.get_current_user_role() = 'admin', false);
$$;

CREATE OR REPLACE FUNCTION public.is_delivery_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT COALESCE(public.get_current_user_role() = 'delivery_staff', false);
$$;

-- 5.4 Auto-create profile on Supabase Auth signup (ALWAYS defaults to 'customer')
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, email, phone, role)
    VALUES (
        NEW.id,
        COALESCE(
            NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
            split_part(COALESCE(NEW.email, 'User'), '@', 1)
        ),
        COALESCE(NEW.email, ''),
        NULLIF(trim(NEW.raw_user_meta_data ->> 'phone'), ''),
        'customer'
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

-- 5.5 Guard profile updates against privilege escalation & last-admin lockout
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_other_active_admins integer;
BEGIN
    IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
        IF NEW.role IS DISTINCT FROM OLD.role THEN
            RAISE EXCEPTION 'Only administrators can change user roles.';
        END IF;
        IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
            RAISE EXCEPTION 'Only administrators can change account active status.';
        END IF;
        IF NEW.email IS DISTINCT FROM OLD.email THEN
            RAISE EXCEPTION 'Email cannot be modified directly on profiles.';
        END IF;
    END IF;

    -- Prevent demoting or deactivating the last remaining active admin
    IF OLD.role = 'admin' AND OLD.is_active = true
       AND (NEW.role <> 'admin' OR NEW.is_active = false) THEN
        SELECT count(*) INTO v_other_active_admins
        FROM public.profiles
        WHERE role = 'admin' AND is_active = true AND id <> OLD.id;

        IF v_other_active_admins = 0 THEN
            RAISE EXCEPTION 'Cannot demote or deactivate the last active administrator.';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

-- 5.6 Secure one-time initial admin bootstrap (SQL Editor / service_role only)
CREATE OR REPLACE FUNCTION public.bootstrap_initial_admin(p_admin_email text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id uuid;
BEGIN
    -- Block execution from any client session (anon or authenticated JWT)
    IF auth.uid() IS NOT NULL
       OR COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
        RAISE EXCEPTION 'bootstrap_initial_admin can only be executed from SQL Editor (postgres) or trusted service_role.';
    END IF;

    -- Allow only when no active admin exists yet
    IF EXISTS (
        SELECT 1 FROM public.profiles WHERE role = 'admin' AND is_active = true
    ) THEN
        RAISE EXCEPTION 'An active administrator already exists. Use an existing admin account to manage roles.';
    END IF;

    SELECT id INTO v_admin_id
    FROM public.profiles
    WHERE lower(email) = lower(trim(p_admin_email));

    IF v_admin_id IS NULL THEN
        RAISE EXCEPTION 'No user profile found for email %. Create the account in Supabase Auth first.', p_admin_email;
    END IF;

    UPDATE public.profiles
       SET role = 'admin',
           is_active = true,
           updated_at = now()
     WHERE id = v_admin_id;

    RETURN v_admin_id;
END;
$$;

-- 5.7 Public storefront settings accessor (hides private operational settings)
CREATE OR REPLACE FUNCTION public.get_public_store_settings()
RETURNS TABLE (
    store_name text,
    tagline text,
    currency_code varchar(3),
    currency_symbol varchar(5),
    delivery_fee numeric(10, 2),
    free_delivery_threshold numeric(10, 2),
    tax_rate numeric(5, 2),
    is_store_open boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        s.store_name,
        s.tagline,
        s.currency_code,
        s.currency_symbol,
        s.delivery_fee,
        s.free_delivery_threshold,
        s.tax_rate,
        s.is_store_open
    FROM public.settings s
    WHERE s.singleton_guard = true
    LIMIT 1;
$$;

-- 5.8 Atomic, server-verified checkout RPC (Cart -> Order + Order Items + Payment)
CREATE OR REPLACE FUNCTION public.create_order_from_cart(
    p_address_id uuid,
    p_payment_method text,
    p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_cart_id uuid;
    v_address public.addresses%ROWTYPE;
    v_settings public.settings%ROWTYPE;
    v_order_id uuid;
    v_subtotal numeric(10, 2) := 0;
    v_delivery_fee numeric(10, 2) := 0;
    v_tax_amount numeric(10, 2) := 0;
    v_total_amount numeric(10, 2) := 0;
    v_item_count integer := 0;
    v_cart_item_ids uuid[] := ARRAY[]::uuid[];
    v_item record;
    v_primary_image text;
BEGIN
    -- 1. Verify authenticated & active user
    IF v_user_id IS NULL OR NOT public.is_active_user() THEN
        RAISE EXCEPTION 'Authentication with an active account is required to place an order.';
    END IF;

    -- 2. Validate payment method
    IF p_payment_method NOT IN ('upi', 'card', 'net_banking', 'wallet', 'cod') THEN
        RAISE EXCEPTION 'Invalid payment method: %', COALESCE(p_payment_method, 'NULL');
    END IF;

    -- 3. Load business settings & verify store is open
    SELECT * INTO v_settings
    FROM public.settings
    WHERE singleton_guard = true;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Store settings are not configured.';
    END IF;

    IF NOT v_settings.is_store_open THEN
        RAISE EXCEPTION 'The store is currently closed and not accepting new orders.';
    END IF;

    -- 4. Verify address belongs to caller
    SELECT * INTO v_address
    FROM public.addresses
    WHERE id = p_address_id AND user_id = v_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Selected delivery address was not found.';
    END IF;

    -- 5. Lock caller's cart row (serializes concurrent checkouts for this user)
    SELECT id INTO v_cart_id
    FROM public.carts
    WHERE user_id = v_user_id
    FOR UPDATE;

    IF v_cart_id IS NULL THEN
        RAISE EXCEPTION 'Your cart is empty.';
    END IF;

    -- 6. Explicitly lock BOTH cart_items AND products in deterministic order
    --    so concurrent cart mutations or checkouts cannot alter quantities or stock.
    PERFORM ci.id
    FROM public.cart_items ci
    JOIN public.products p ON p.id = ci.product_id
    WHERE ci.cart_id = v_cart_id
    ORDER BY ci.product_id, ci.id
    FOR UPDATE OF ci, p;

    -- 7. Validate locked cart items, verify stock, record exact item IDs & compute subtotal
    FOR v_item IN
        SELECT
            ci.id AS cart_item_id,
            ci.product_id,
            ci.quantity,
            p.name AS product_name,
            p.price AS unit_price,
            p.stock_quantity,
            p.is_active AS product_active,
            c.is_active AS category_active
        FROM public.cart_items ci
        JOIN public.products p ON p.id = ci.product_id
        JOIN public.categories c ON c.id = p.category_id
        WHERE ci.cart_id = v_cart_id
        ORDER BY ci.product_id, ci.id
    LOOP
        v_item_count := v_item_count + 1;
        v_cart_item_ids := array_append(v_cart_item_ids, v_item.cart_item_id);

        IF NOT v_item.product_active OR NOT v_item.category_active THEN
            RAISE EXCEPTION 'Product "%" is no longer available.', v_item.product_name;
        END IF;

        IF v_item.quantity <= 0 THEN
            RAISE EXCEPTION 'Invalid quantity for product "%".', v_item.product_name;
        END IF;

        IF v_item.stock_quantity < v_item.quantity THEN
            RAISE EXCEPTION 'Insufficient stock for "%". Available: %, Requested: %.',
                v_item.product_name, v_item.stock_quantity, v_item.quantity;
        END IF;

        v_subtotal := v_subtotal + (v_item.unit_price * v_item.quantity);
    END LOOP;

    IF v_item_count = 0 THEN
        RAISE EXCEPTION 'Your cart is empty.';
    END IF;

    -- 8. Calculate delivery fee, tax, and total strictly on the server
    IF v_settings.free_delivery_threshold IS NOT NULL
       AND v_subtotal >= v_settings.free_delivery_threshold THEN
        v_delivery_fee := 0;
    ELSE
        v_delivery_fee := v_settings.delivery_fee;
    END IF;

    v_tax_amount := round((v_subtotal * v_settings.tax_rate) / 100.0, 2);
    v_total_amount := v_subtotal + v_delivery_fee + v_tax_amount;

    -- 9. Create order with shipping snapshot & server-enforced 'pending' status
    INSERT INTO public.orders (
        user_id,
        address_id,
        shipping_recipient_name,
        shipping_phone,
        shipping_address_line1,
        shipping_address_line2,
        shipping_landmark,
        shipping_city,
        shipping_state,
        shipping_postal_code,
        shipping_country,
        status,
        subtotal,
        delivery_fee,
        tax_amount,
        discount_amount,
        total_amount,
        notes
    )
    VALUES (
        v_user_id,
        v_address.id,
        v_address.recipient_name,
        v_address.phone,
        v_address.address_line1,
        v_address.address_line2,
        v_address.landmark,
        v_address.city,
        v_address.state,
        v_address.postal_code,
        v_address.country,
        'pending',
        v_subtotal,
        v_delivery_fee,
        v_tax_amount,
        0,
        v_total_amount,
        NULLIF(trim(COALESCE(p_notes, '')), '')
    )
    RETURNING id INTO v_order_id;

    -- 10. Insert order_items snapshots and atomically decrement stock for the exact locked cart items
    FOR v_item IN
        SELECT
            ci.product_id,
            ci.quantity,
            p.name AS product_name,
            p.price AS unit_price
        FROM public.cart_items ci
        JOIN public.products p ON p.id = ci.product_id
        WHERE ci.id = ANY(v_cart_item_ids)
        ORDER BY ci.product_id, ci.id
    LOOP
        SELECT pi.image_url INTO v_primary_image
        FROM public.product_images pi
        WHERE pi.product_id = v_item.product_id
        ORDER BY pi.is_primary DESC, pi.sort_order ASC
        LIMIT 1;

        INSERT INTO public.order_items (
            order_id,
            product_id,
            product_name,
            product_image_url,
            unit_price,
            quantity
        )
        VALUES (
            v_order_id,
            v_item.product_id,
            v_item.product_name,
            v_primary_image,
            v_item.unit_price,
            v_item.quantity
        );

        UPDATE public.products
           SET stock_quantity = stock_quantity - v_item.quantity,
               updated_at = now()
         WHERE id = v_item.product_id;
    END LOOP;

    -- 11. Create initial pending payment record (never marked 'paid' by client)
    INSERT INTO public.payments (
        order_id,
        user_id,
        amount,
        currency,
        payment_method,
        payment_status
    )
    VALUES (
        v_order_id,
        v_user_id,
        v_total_amount,
        v_settings.currency_code,
        p_payment_method,
        'pending'
    );

    -- 12. Clear only the exact validated cart items
    DELETE FROM public.cart_items WHERE id = ANY(v_cart_item_ids);

    RETURN v_order_id;
END;
$$;

-- 5.9 Enforce valid order status transitions & restore stock on cancellation
CREATE OR REPLACE FUNCTION public.handle_order_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        -- Enforce valid order state machine
        IF OLD.status = 'delivered' THEN
            RAISE EXCEPTION 'Delivered orders cannot change status.';
        ELSIF OLD.status = 'cancelled' THEN
            RAISE EXCEPTION 'Cancelled orders cannot be reopened.';
        ELSIF OLD.status = 'pending' AND NEW.status NOT IN ('confirmed', 'cancelled') THEN
            RAISE EXCEPTION 'Invalid order status transition from % to %.', OLD.status, NEW.status;
        ELSIF OLD.status = 'confirmed' AND NEW.status NOT IN ('processing', 'out_for_delivery', 'cancelled') THEN
            RAISE EXCEPTION 'Invalid order status transition from % to %.', OLD.status, NEW.status;
        ELSIF OLD.status = 'processing' AND NEW.status NOT IN ('out_for_delivery', 'cancelled') THEN
            RAISE EXCEPTION 'Invalid order status transition from % to %.', OLD.status, NEW.status;
        ELSIF OLD.status = 'out_for_delivery' AND NEW.status NOT IN ('delivered', 'processing', 'cancelled') THEN
            RAISE EXCEPTION 'Invalid order status transition from % to %.', OLD.status, NEW.status;
        END IF;

        -- Atomically restore product stock when an order is cancelled
        IF NEW.status = 'cancelled' THEN
            UPDATE public.products p
               SET stock_quantity = p.stock_quantity + oi.quantity,
                   updated_at = now()
              FROM public.order_items oi
             WHERE oi.order_id = NEW.id
               AND oi.product_id = p.id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

-- 5.10 Enforce valid payment status transitions & trusted settlement guard
-- NOTE: Cryptographic payment gateway signature verification (e.g., Razorpay /
-- Stripe webhook HMAC verification) MUST happen outside PostgreSQL in a trusted
-- backend service or Supabase Edge Function using service_role before updating
-- payment_status to 'paid'.
CREATE OR REPLACE FUNCTION public.handle_payment_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.payment_status IS DISTINCT FROM OLD.payment_status THEN
        IF OLD.payment_status = 'pending' AND NEW.payment_status NOT IN ('paid', 'failed') THEN
            RAISE EXCEPTION 'Invalid payment status transition from % to %.', OLD.payment_status, NEW.payment_status;
        ELSIF OLD.payment_status = 'paid' AND NEW.payment_status NOT IN ('refunded') THEN
            RAISE EXCEPTION 'Invalid payment status transition from % to %.', OLD.payment_status, NEW.payment_status;
        ELSIF OLD.payment_status IN ('failed', 'refunded') THEN
            RAISE EXCEPTION 'Payment in terminal status % cannot be modified.', OLD.payment_status;
        END IF;

        -- Defense-in-depth: only trusted backend (service_role / postgres) or an
        -- authorized active admin may mark a payment as 'paid' or 'refunded'.
        IF NEW.payment_status IN ('paid', 'refunded')
           AND auth.uid() IS NOT NULL
           AND NOT public.is_admin() THEN
            RAISE EXCEPTION 'Only an authorized administrator or trusted backend payment service can set payment status to %.',
                NEW.payment_status;
        END IF;

        IF NEW.payment_status = 'paid' THEN
            IF NEW.paid_at IS NULL THEN
                NEW.paid_at := now();
            END IF;
            IF auth.uid() IS NOT NULL AND public.is_admin() THEN
                NEW.verified_by := COALESCE(NEW.verified_by, auth.uid());
                NEW.verified_at := COALESCE(NEW.verified_at, now());
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

-- 5.11 Validate delivery assignment on INSERT
CREATE OR REPLACE FUNCTION public.validate_delivery_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_order_status text;
BEGIN
    -- Staff member must be active and have role 'delivery_staff'
    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = NEW.delivery_staff_id
          AND role = 'delivery_staff'
          AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Assigned user must be an active delivery staff member.';
    END IF;

    -- Target order must be eligible for delivery
    SELECT status INTO v_order_status
    FROM public.orders
    WHERE id = NEW.order_id;

    IF v_order_status IS NULL OR v_order_status NOT IN ('confirmed', 'processing') THEN
        RAISE EXCEPTION 'Delivery can only be assigned to confirmed or processing orders (current status: %).',
            COALESCE(v_order_status, 'NULL');
    END IF;

    -- New assignments always start as 'assigned'
    IF NEW.status <> 'assigned' THEN
        RAISE EXCEPTION 'New delivery assignments must start with status "assigned".';
    END IF;

    RETURN NEW;
END;
$$;

-- 5.12 Enforce strict delivery status transitions, guard metadata & sync order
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
               AND status IN ('confirmed', 'processing');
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

-- Lock down function execution permissions explicitly
REVOKE ALL ON FUNCTION public.bootstrap_initial_admin(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_initial_admin(text) TO postgres, service_role;

REVOKE ALL ON FUNCTION public.create_order_from_cart(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order_from_cart(uuid, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_public_store_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_store_settings() TO anon, authenticated;

-- Attach updated_at triggers to all 12 tables
DO $$
DECLARE
    tbl text;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'profiles',
        'addresses',
        'categories',
        'products',
        'product_images',
        'carts',
        'cart_items',
        'orders',
        'order_items',
        'payments',
        'deliveries',
        'settings'
    ]
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
        EXECUTE format(
            'CREATE TRIGGER trg_%I_updated_at
             BEFORE UPDATE ON public.%I
             FOR EACH ROW
             EXECUTE FUNCTION public.set_updated_at();',
            tbl, tbl
        );
    END LOOP;
END;
$$;

-- Attach domain triggers
-- Namespaced trigger name avoids colliding with or overwriting any pre-existing
-- custom trigger named on_auth_user_created on auth.users.
DROP TRIGGER IF EXISTS trg_syntu_ksiar_on_auth_user_created ON auth.users;
CREATE TRIGGER trg_syntu_ksiar_on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS trg_profiles_prevent_escalation ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_escalation
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

DROP TRIGGER IF EXISTS trg_orders_generate_number ON public.orders;
CREATE TRIGGER trg_orders_generate_number
    BEFORE INSERT ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.generate_order_number();

DROP TRIGGER IF EXISTS trg_orders_status_change ON public.orders;
CREATE TRIGGER trg_orders_status_change
    BEFORE UPDATE OF status ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_order_status_change();

DROP TRIGGER IF EXISTS trg_payments_status_change ON public.payments;
CREATE TRIGGER trg_payments_status_change
    BEFORE UPDATE OF payment_status ON public.payments
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_payment_status_change();

DROP TRIGGER IF EXISTS trg_deliveries_validate_assignment ON public.deliveries;
CREATE TRIGGER trg_deliveries_validate_assignment
    BEFORE INSERT ON public.deliveries
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_delivery_assignment();

DROP TRIGGER IF EXISTS trg_deliveries_status_sync ON public.deliveries;
CREATE TRIGGER trg_deliveries_status_sync
    BEFORE UPDATE ON public.deliveries
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_delivery_status_change();

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings       ENABLE ROW LEVEL SECURITY;

-- ---- 6.1 profiles ----
DROP POLICY IF EXISTS profiles_select_own_or_admin ON public.profiles;
CREATE POLICY profiles_select_own_or_admin
    ON public.profiles FOR SELECT
    TO authenticated
    USING ((id = auth.uid() AND is_active = true) OR public.is_admin());

DROP POLICY IF EXISTS profiles_update_own_or_admin ON public.profiles;
CREATE POLICY profiles_update_own_or_admin
    ON public.profiles FOR UPDATE
    TO authenticated
    USING ((id = auth.uid() AND is_active = true) OR public.is_admin())
    WITH CHECK ((id = auth.uid() AND is_active = true) OR public.is_admin());

DROP POLICY IF EXISTS profiles_insert_admin ON public.profiles;
CREATE POLICY profiles_insert_admin
    ON public.profiles FOR INSERT
    TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS profiles_delete_admin ON public.profiles;
CREATE POLICY profiles_delete_admin
    ON public.profiles FOR DELETE
    TO authenticated
    USING (public.is_admin());

-- ---- 6.2 addresses ----
DROP POLICY IF EXISTS addresses_select_own_or_admin ON public.addresses;
CREATE POLICY addresses_select_own_or_admin
    ON public.addresses FOR SELECT
    TO authenticated
    USING ((user_id = auth.uid() AND public.is_active_user()) OR public.is_admin());

DROP POLICY IF EXISTS addresses_insert_own ON public.addresses;
CREATE POLICY addresses_insert_own
    ON public.addresses FOR INSERT
    TO authenticated
    WITH CHECK ((user_id = auth.uid() AND public.is_active_user()) OR public.is_admin());

DROP POLICY IF EXISTS addresses_update_own_or_admin ON public.addresses;
CREATE POLICY addresses_update_own_or_admin
    ON public.addresses FOR UPDATE
    TO authenticated
    USING ((user_id = auth.uid() AND public.is_active_user()) OR public.is_admin())
    WITH CHECK ((user_id = auth.uid() AND public.is_active_user()) OR public.is_admin());

DROP POLICY IF EXISTS addresses_delete_own_or_admin ON public.addresses;
CREATE POLICY addresses_delete_own_or_admin
    ON public.addresses FOR DELETE
    TO authenticated
    USING ((user_id = auth.uid() AND public.is_active_user()) OR public.is_admin());

-- ---- 6.3 categories ----
DROP POLICY IF EXISTS categories_select_public_or_admin ON public.categories;
CREATE POLICY categories_select_public_or_admin
    ON public.categories FOR SELECT
    TO anon, authenticated
    USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS categories_manage_admin ON public.categories;
CREATE POLICY categories_manage_admin
    ON public.categories FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- ---- 6.4 products ----
DROP POLICY IF EXISTS products_select_public_or_admin ON public.products;
CREATE POLICY products_select_public_or_admin
    ON public.products FOR SELECT
    TO anon, authenticated
    USING (
        public.is_admin()
        OR (
            is_active = true
            AND EXISTS (
                SELECT 1 FROM public.categories c
                WHERE c.id = products.category_id
                  AND c.is_active = true
            )
        )
    );

DROP POLICY IF EXISTS products_manage_admin ON public.products;
CREATE POLICY products_manage_admin
    ON public.products FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- ---- 6.5 product_images ----
DROP POLICY IF EXISTS product_images_select_public_or_admin ON public.product_images;
CREATE POLICY product_images_select_public_or_admin
    ON public.product_images FOR SELECT
    TO anon, authenticated
    USING (
        public.is_admin()
        OR EXISTS (
            SELECT 1
            FROM public.products p
            JOIN public.categories c ON c.id = p.category_id
            WHERE p.id = product_images.product_id
              AND p.is_active = true
              AND c.is_active = true
        )
    );

DROP POLICY IF EXISTS product_images_manage_admin ON public.product_images;
CREATE POLICY product_images_manage_admin
    ON public.product_images FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- ---- 6.6 carts ----
DROP POLICY IF EXISTS carts_select_own_or_admin ON public.carts;
CREATE POLICY carts_select_own_or_admin
    ON public.carts FOR SELECT
    TO authenticated
    USING ((user_id = auth.uid() AND public.is_active_user()) OR public.is_admin());

DROP POLICY IF EXISTS carts_insert_own ON public.carts;
CREATE POLICY carts_insert_own
    ON public.carts FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid() AND public.is_active_user());

DROP POLICY IF EXISTS carts_update_own ON public.carts;
CREATE POLICY carts_update_own
    ON public.carts FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid() AND public.is_active_user())
    WITH CHECK (user_id = auth.uid() AND public.is_active_user());

DROP POLICY IF EXISTS carts_delete_own_or_admin ON public.carts;
CREATE POLICY carts_delete_own_or_admin
    ON public.carts FOR DELETE
    TO authenticated
    USING ((user_id = auth.uid() AND public.is_active_user()) OR public.is_admin());

-- ---- 6.7 cart_items ----
DROP POLICY IF EXISTS cart_items_select_own_or_admin ON public.cart_items;
CREATE POLICY cart_items_select_own_or_admin
    ON public.cart_items FOR SELECT
    TO authenticated
    USING (
        public.is_admin()
        OR (
            public.is_active_user()
            AND EXISTS (
                SELECT 1 FROM public.carts c
                WHERE c.id = cart_items.cart_id
                  AND c.user_id = auth.uid()
            )
        )
    );

DROP POLICY IF EXISTS cart_items_insert_own ON public.cart_items;
CREATE POLICY cart_items_insert_own
    ON public.cart_items FOR INSERT
    TO authenticated
    WITH CHECK (
        public.is_active_user()
        AND EXISTS (
            SELECT 1 FROM public.carts c
            WHERE c.id = cart_items.cart_id
              AND c.user_id = auth.uid()
        )
        AND EXISTS (
            SELECT 1 FROM public.products p
            JOIN public.categories cat ON cat.id = p.category_id
            WHERE p.id = cart_items.product_id
              AND p.is_active = true
              AND cat.is_active = true
        )
    );

DROP POLICY IF EXISTS cart_items_update_own ON public.cart_items;
CREATE POLICY cart_items_update_own
    ON public.cart_items FOR UPDATE
    TO authenticated
    USING (
        public.is_active_user()
        AND EXISTS (
            SELECT 1 FROM public.carts c
            WHERE c.id = cart_items.cart_id
              AND c.user_id = auth.uid()
        )
    )
    WITH CHECK (
        public.is_active_user()
        AND EXISTS (
            SELECT 1 FROM public.carts c
            WHERE c.id = cart_items.cart_id
              AND c.user_id = auth.uid()
        )
        AND EXISTS (
            SELECT 1 FROM public.products p
            JOIN public.categories cat ON cat.id = p.category_id
            WHERE p.id = cart_items.product_id
              AND p.is_active = true
              AND cat.is_active = true
        )
    );

DROP POLICY IF EXISTS cart_items_delete_own ON public.cart_items;
CREATE POLICY cart_items_delete_own
    ON public.cart_items FOR DELETE
    TO authenticated
    USING (
        public.is_admin()
        OR (
            public.is_active_user()
            AND EXISTS (
                SELECT 1 FROM public.carts c
                WHERE c.id = cart_items.cart_id
                  AND c.user_id = auth.uid()
            )
        )
    );

-- ---- 6.8 orders (customers create orders ONLY via create_order_from_cart RPC) ----
DROP POLICY IF EXISTS orders_select_scoped ON public.orders;
CREATE POLICY orders_select_scoped
    ON public.orders FOR SELECT
    TO authenticated
    USING (
        public.is_admin()
        OR (user_id = auth.uid() AND public.is_active_user())
        OR (
            public.is_delivery_staff()
            AND EXISTS (
                SELECT 1 FROM public.deliveries d
                WHERE d.order_id = orders.id
                  AND d.delivery_staff_id = auth.uid()
                  AND d.status <> 'rejected'
            )
        )
    );

DROP POLICY IF EXISTS orders_insert_customer_or_admin ON public.orders;
DROP POLICY IF EXISTS orders_insert_admin ON public.orders;
CREATE POLICY orders_insert_admin
    ON public.orders FOR INSERT
    TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS orders_update_admin ON public.orders;
CREATE POLICY orders_update_admin
    ON public.orders FOR UPDATE
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS orders_delete_admin ON public.orders;
CREATE POLICY orders_delete_admin
    ON public.orders FOR DELETE
    TO authenticated
    USING (public.is_admin());

-- ---- 6.9 order_items (customers create items ONLY via create_order_from_cart RPC) ----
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
            AND EXISTS (
                SELECT 1 FROM public.deliveries d
                WHERE d.order_id = order_items.order_id
                  AND d.delivery_staff_id = auth.uid()
                  AND d.status <> 'rejected'
            )
        )
    );

DROP POLICY IF EXISTS order_items_insert_customer_or_admin ON public.order_items;
DROP POLICY IF EXISTS order_items_insert_admin ON public.order_items;
CREATE POLICY order_items_insert_admin
    ON public.order_items FOR INSERT
    TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS order_items_manage_admin ON public.order_items;
CREATE POLICY order_items_manage_admin
    ON public.order_items FOR UPDATE
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS order_items_delete_admin ON public.order_items;
CREATE POLICY order_items_delete_admin
    ON public.order_items FOR DELETE
    TO authenticated
    USING (public.is_admin());

-- ---- 6.10 payments (no direct customer INSERT/UPDATE; settled by webhook/admin only) ----
DROP POLICY IF EXISTS payments_select_own_or_admin ON public.payments;
CREATE POLICY payments_select_own_or_admin
    ON public.payments FOR SELECT
    TO authenticated
    USING ((user_id = auth.uid() AND public.is_active_user()) OR public.is_admin());

DROP POLICY IF EXISTS payments_insert_own_or_admin ON public.payments;
DROP POLICY IF EXISTS payments_insert_admin ON public.payments;
CREATE POLICY payments_insert_admin
    ON public.payments FOR INSERT
    TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS payments_update_admin ON public.payments;
CREATE POLICY payments_update_admin
    ON public.payments FOR UPDATE
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS payments_delete_admin ON public.payments;
CREATE POLICY payments_delete_admin
    ON public.payments FOR DELETE
    TO authenticated
    USING (public.is_admin());

-- ---- 6.11 deliveries ----
DROP POLICY IF EXISTS deliveries_select_scoped ON public.deliveries;
CREATE POLICY deliveries_select_scoped
    ON public.deliveries FOR SELECT
    TO authenticated
    USING (
        public.is_admin()
        OR (delivery_staff_id = auth.uid() AND public.is_delivery_staff())
        OR (
            public.is_active_user()
            AND EXISTS (
                SELECT 1 FROM public.orders o
                WHERE o.id = deliveries.order_id
                  AND o.user_id = auth.uid()
            )
        )
    );

DROP POLICY IF EXISTS deliveries_insert_admin ON public.deliveries;
CREATE POLICY deliveries_insert_admin
    ON public.deliveries FOR INSERT
    TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS deliveries_update_staff_or_admin ON public.deliveries;
CREATE POLICY deliveries_update_staff_or_admin
    ON public.deliveries FOR UPDATE
    TO authenticated
    USING (
        public.is_admin()
        OR (
            delivery_staff_id = auth.uid()
            AND public.is_delivery_staff()
            AND status IN ('assigned', 'accepted', 'in_transit')
        )
    )
    WITH CHECK (
        public.is_admin()
        OR (
            delivery_staff_id = auth.uid()
            AND public.is_delivery_staff()
        )
    );

DROP POLICY IF EXISTS deliveries_delete_admin ON public.deliveries;
CREATE POLICY deliveries_delete_admin
    ON public.deliveries FOR DELETE
    TO authenticated
    USING (public.is_admin());

-- ---- 6.12 settings (admin-only directly; public fields served via get_public_store_settings()) ----
DROP POLICY IF EXISTS settings_select_public ON public.settings;
DROP POLICY IF EXISTS settings_manage_admin ON public.settings;
CREATE POLICY settings_manage_admin
    ON public.settings FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());
