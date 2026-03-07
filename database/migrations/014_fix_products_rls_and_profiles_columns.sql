-- =====================================================================
-- FIX: Products PATCH 403 and Profiles GET 400
-- =====================================================================

-- 1. Products jadvali uchun RLS politsiyalarini to'g'irlash (PATCH 403 fix)
-- RLS yoqilganligini tekshirish
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Select hamma uchun ruxsat etilgan
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'products' AND policyname = 'products_select_all') THEN
        CREATE POLICY "products_select_all" ON public.products FOR SELECT USING (true);
    END IF;
END $$;

-- Mahsulot egasi o'z mahsulotini tahrirlashi (PATCH 403 fix)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'products' AND policyname = 'products_update_own') THEN
        CREATE POLICY "products_update_own" ON public.products 
            FOR UPDATE USING (auth.uid() = seller_id);
    END IF;
END $$;

-- Mahsulot egasi o'z mahsulotini o'chirishi
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'products' AND policyname = 'products_delete_own') THEN
        CREATE POLICY "products_delete_own" ON public.products 
            FOR DELETE USING (auth.uid() = seller_id);
    END IF;
END $$;

-- Mahsulot qo'shish
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'products' AND policyname = 'products_insert_own') THEN
        CREATE POLICY "products_insert_own" ON public.products 
            FOR INSERT WITH CHECK (auth.uid() = seller_id);
    END IF;
END $$;


-- 2. Profiles jadvali uchun etishmayotgan ustunlarni qo'shish (GET 400 fix)
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS phone_verified boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS location_coords jsonb;

-- Index xavfsiz yaratish
CREATE INDEX IF NOT EXISTS idx_profiles_phone_verified ON public.profiles(phone_verified);

-- 3. Agar onboarding_completed yo'q bo'lsa uni ham qo'shish
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS onboarding_completed boolean DEFAULT false;

-- Onboarding index
CREATE INDEX IF NOT EXISTS idx_profiles_onboarding ON public.profiles(onboarding_completed);

COMMIT;
