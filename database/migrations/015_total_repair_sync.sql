-- =====================================================================
-- TOTAL REPAIR: Products & Profiles Schema Synchronization
-- =====================================================================

-- 1. Products jadvali ustunlarini tekshirish va qo'shish
ALTER TABLE public.products 
  ADD COLUMN IF NOT EXISTS stock_count integer DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS condition text DEFAULT 'new' 
    CHECK (condition IN ('new', 'used_excellent', 'used_good', 'used_fair')),
  ADD COLUMN IF NOT EXISTS tags text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS brand text,
  ADD COLUMN IF NOT EXISTS category_id text,
  ADD COLUMN IF NOT EXISTS discount_price numeric,
  ADD COLUMN IF NOT EXISTS is_on_sale boolean DEFAULT false;

-- 2. Indexlar yaratish (tezkor qidiruv va filtrlar uchun)
CREATE INDEX IF NOT EXISTS idx_products_stock_repair ON public.products(stock_count) WHERE stock_count IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_products_status_repair ON public.products(status) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_products_tags_repair ON public.products USING GIN(tags);

-- 3. Profiles jadvali ustunlarini tekshirish (013/014 migratsiya uchun dublyaj)
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS phone_verified boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS location_coords jsonb,
  ADD COLUMN IF NOT EXISTS onboarding_completed boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_professional boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_blocked boolean DEFAULT false;

-- 4. RLS Politsiyalarini to'liq yangilash (Products uchun)
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
    -- DROP mavjud politsiyalar (ziddiyatni oldini olish uchun)
    DROP POLICY IF EXISTS "products_select_all" ON public.products;
    DROP POLICY IF EXISTS "products_update_own" ON public.products;
    DROP POLICY IF EXISTS "products_delete_own" ON public.products;
    DROP POLICY IF EXISTS "products_insert_own" ON public.products;
    DROP POLICY IF EXISTS "Anyone can view products" ON public.products;
    DROP POLICY IF EXISTS "Sellers can manage own products" ON public.products;
    
    -- Yangi politsiyalarni yaratish
    CREATE POLICY "products_select_all" ON public.products FOR SELECT USING (true);
    
    CREATE POLICY "products_insert_own" ON public.products 
        FOR INSERT WITH CHECK (auth.uid() = seller_id);
        
    CREATE POLICY "products_update_own" ON public.products 
        FOR UPDATE USING (auth.uid() = seller_id);
        
    CREATE POLICY "products_delete_own" ON public.products 
        FOR DELETE USING (auth.uid() = seller_id);
END $$;

-- 5. Profil uchun role check constraintni yangilash ('seller' qo'shish)
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE table_name = 'profiles' AND constraint_name = 'profiles_role_check'
    ) THEN
        ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;
    END IF;
    
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check 
    CHECK (role IN ('user', 'blogger', 'super_admin', 'admin', 'supervisor', 'seller'));
END $$;

COMMIT;
