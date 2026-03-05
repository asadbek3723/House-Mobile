-- ================================================================
-- SMS OTP JADVAL — Supabase SQL Editor'da ishga tushiring
-- ================================================================

-- 1. SMS OTP jadvali
CREATE TABLE IF NOT EXISTS public.sms_otps (
  id          uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  phone       text NOT NULL UNIQUE,
  otp_hash    text NOT NULL,
  expires_at  timestamptz NOT NULL,
  attempts    int DEFAULT 0 NOT NULL,
  created_at  timestamptz DEFAULT now() NOT NULL
);

-- Index tezkor qidiruv uchun
CREATE INDEX IF NOT EXISTS idx_sms_otps_phone ON public.sms_otps(phone);
CREATE INDEX IF NOT EXISTS idx_sms_otps_expires ON public.sms_otps(expires_at);

-- RLS yoqish
ALTER TABLE public.sms_otps ENABLE ROW LEVEL SECURITY;

-- Faqat service_role kirish mumkin (anon foydalanuvchilar KIRMAYDI)
CREATE POLICY "service_role_only" ON public.sms_otps
  FOR ALL USING (auth.role() = 'service_role');

-- Muddati o'tgan OTPlarni avtomatik o'chirish uchun trigger
CREATE OR REPLACE FUNCTION cleanup_expired_otps()
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM public.sms_otps WHERE expires_at < now();
END;
$$;

-- ================================================================
-- pgvector EXTENSION — AI RAG uchun (bir marta ishga tushiring)
-- ================================================================
CREATE EXTENSION IF NOT EXISTS vector;

-- ================================================================
-- PRODUCT REVIEWS JADVALI
-- ================================================================
CREATE TABLE IF NOT EXISTS public.product_reviews (
  id           uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id   uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating       int NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment      text,
  images       text[] DEFAULT '{}',
  is_verified  boolean DEFAULT false, -- Haqiqiy xaridormi
  created_at   timestamptz DEFAULT now() NOT NULL,
  updated_at   timestamptz DEFAULT now() NOT NULL,
  UNIQUE(product_id, user_id) -- Bir foydalanuvchi bir mahsulotga 1 ta sharh
);

CREATE INDEX IF NOT EXISTS idx_reviews_product ON public.product_reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_reviews_user ON public.product_reviews(user_id);

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

-- Hamma ko'rishi mumkin
CREATE POLICY "reviews_select_all" ON public.product_reviews
  FOR SELECT USING (true);

-- Faqat o'zi yozishi mumkin
CREATE POLICY "reviews_insert_own" ON public.product_reviews
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Faqat o'zi yangilashi mumkin
CREATE POLICY "reviews_update_own" ON public.product_reviews
  FOR UPDATE USING (auth.uid() = user_id);

-- ================================================================
-- PRODUCTS JADVALI — Brand qo'shish va Full-Text Search
-- ================================================================

-- 1. Brand ustunini qo'shish (agar yo'q bo'lsa)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS brand text;

-- 2. tsvector ustun qo'shish
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS search_vector tsvector;

-- 3. Search vector'ni to'ldirish (brand endi mavjud)
UPDATE public.products
SET search_vector = to_tsvector('simple',
  coalesce(title, '') || ' ' ||
  coalesce(description, '') || ' ' ||
  coalesce(category, '') || ' ' ||
  coalesce(brand, '')
)
WHERE search_vector IS NULL;


-- GIN index (tezkor full-text qidiruv uchun)
CREATE INDEX IF NOT EXISTS idx_products_search
  ON public.products USING gin(search_vector);

-- Avtomatik yangilanadigan trigger
CREATE OR REPLACE FUNCTION update_products_search_vector()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.search_vector := to_tsvector('simple',
    coalesce(NEW.title, '') || ' ' ||
    coalesce(NEW.description, '') || ' ' ||
    coalesce(NEW.category, '') || ' ' ||
    coalesce(NEW.brand, '')
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_search_vector ON public.products;
CREATE TRIGGER trg_products_search_vector
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION update_products_search_vector();

-- ================================================================
-- PRODUCTS — category_id ustuni (Home.tsx TODO hal qilish)
-- ================================================================
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS category_id text;

-- Mavjud category maydonidan to'ldirish
UPDATE public.products
SET category_id = lower(replace(category, ' ', '_'))
WHERE category_id IS NULL AND category IS NOT NULL;

-- ================================================================
-- PRODUCT VARIANTS JADVALI
-- ================================================================
CREATE TABLE IF NOT EXISTS public.product_variants (
  id          uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id  uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  color       text,
  storage     text,  -- 128GB, 256GB
  size        text,
  price       numeric NOT NULL,
  stock       int DEFAULT 0 NOT NULL,
  sku         text UNIQUE,
  created_at  timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_variants_product ON public.product_variants(product_id);

ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "variants_select_all" ON public.product_variants FOR SELECT USING (true);
CREATE POLICY "variants_seller_manage" ON public.product_variants
  FOR ALL USING (
    auth.uid() IN (
      SELECT seller_id FROM public.products WHERE id = product_id
    )
  );

