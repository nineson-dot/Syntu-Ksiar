-- ============================================================================
-- Syntu Ksiar – Phase 3 Migration: Categories, Products & Storage Hardening
-- ============================================================================
-- Additive & idempotent migration preserving all existing tables, rows,
-- triggers, functions, and RLS policies.
--
-- Adds:
--   1. categories.display_order, categories.image_path, case-insensitive
--      unique category name index.
--   2. products.short_description, products.discounted_price (validated < price),
--      products.sku (case-insensitive unique when provided).
--   3. product_images.storage_path, file_size, mime_type metadata columns.
--   4. Supabase Storage bucket 'product-images' and admin-only write RLS
--      policies with public storefront read access.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. CATEGORIES ENHANCEMENTS
-- ----------------------------------------------------------------------------
ALTER TABLE public.categories
    ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS image_path text;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_categories_display_order_non_negative'
          AND conrelid = 'public.categories'::regclass
    ) THEN
        ALTER TABLE public.categories
            ADD CONSTRAINT chk_categories_display_order_non_negative
            CHECK (display_order >= 0);
    END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_name_ci
    ON public.categories (lower(trim(name)));

CREATE INDEX IF NOT EXISTS idx_categories_display_order
    ON public.categories (display_order ASC, name ASC);

-- ----------------------------------------------------------------------------
-- 2. PRODUCTS ENHANCEMENTS
-- ----------------------------------------------------------------------------
ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS short_description text,
    ADD COLUMN IF NOT EXISTS discounted_price numeric(10, 2),
    ADD COLUMN IF NOT EXISTS sku varchar(64);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_products_discounted_price_valid'
          AND conrelid = 'public.products'::regclass
    ) THEN
        ALTER TABLE public.products
            ADD CONSTRAINT chk_products_discounted_price_valid
            CHECK (
                discounted_price IS NULL
                OR (discounted_price > 0 AND discounted_price < price)
            );
    END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_products_sku_ci
    ON public.products (lower(trim(sku)))
    WHERE sku IS NOT NULL AND char_length(trim(sku)) > 0;

CREATE INDEX IF NOT EXISTS idx_products_price
    ON public.products (price);

CREATE INDEX IF NOT EXISTS idx_products_created_at
    ON public.products (created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. PRODUCT IMAGES METADATA
-- ----------------------------------------------------------------------------
ALTER TABLE public.product_images
    ADD COLUMN IF NOT EXISTS storage_path text,
    ADD COLUMN IF NOT EXISTS file_size integer,
    ADD COLUMN IF NOT EXISTS mime_type text;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_product_images_file_size_positive'
          AND conrelid = 'public.product_images'::regclass
    ) THEN
        ALTER TABLE public.product_images
            ADD CONSTRAINT chk_product_images_file_size_positive
            CHECK (file_size IS NULL OR file_size > 0);
    END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. SUPABASE STORAGE BUCKET: product-images
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'product-images',
    'product-images',
    true,
    5242880, -- 5 MB max raw upload limit
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ----------------------------------------------------------------------------
-- 5. SUPABASE STORAGE RLS POLICIES (storage.objects)
-- ----------------------------------------------------------------------------
-- Public storefront & authenticated users can read product/category images
DROP POLICY IF EXISTS product_images_storage_public_select ON storage.objects;
CREATE POLICY product_images_storage_public_select
    ON storage.objects FOR SELECT
    TO anon, authenticated
    USING (bucket_id = 'product-images');

-- Only authorized, active administrators can upload, replace, or delete images
DROP POLICY IF EXISTS product_images_storage_admin_insert ON storage.objects;
CREATE POLICY product_images_storage_admin_insert
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'product-images'
        AND public.is_admin()
    );

DROP POLICY IF EXISTS product_images_storage_admin_update ON storage.objects;
CREATE POLICY product_images_storage_admin_update
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'product-images'
        AND public.is_admin()
    )
    WITH CHECK (
        bucket_id = 'product-images'
        AND public.is_admin()
    );

DROP POLICY IF EXISTS product_images_storage_admin_delete ON storage.objects;
CREATE POLICY product_images_storage_admin_delete
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'product-images'
        AND public.is_admin()
    );
