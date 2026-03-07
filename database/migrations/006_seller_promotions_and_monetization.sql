-- =====================================================================
-- MIGRATION 006: Seller Promotions DB + Monetization Improvements
-- =====================================================================

-- 1. product_promotions jadvali (SellerPromotions uchun localStorage'dan DB ga)
CREATE TABLE IF NOT EXISTS public.product_promotions (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    seller_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
    product_id uuid REFERENCES public.products(id) ON DELETE CASCADE UNIQUE,
    original_price numeric NOT NULL,
    discounted_price numeric NOT NULL,
    discount_percent int NOT NULL CHECK (discount_percent BETWEEN 1 AND 90),
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_promotions_seller ON public.product_promotions(seller_id);
CREATE INDEX IF NOT EXISTS idx_product_promotions_product ON public.product_promotions(product_id);

-- RLS
ALTER TABLE public.product_promotions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Seller can manage own promotions"
    ON public.product_promotions
    FOR ALL
    USING (seller_id = auth.uid())
    WITH CHECK (seller_id = auth.uid());

CREATE POLICY "Anyone can read promotions"
    ON public.product_promotions
    FOR SELECT
    USING (true);

-- 2. products jadvaliga discount_price va is_on_sale maydoni qo'shish
ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS discount_price numeric,
    ADD COLUMN IF NOT EXISTS is_on_sale boolean DEFAULT false;

-- 3. Trigger: product_promotions INSERT/DELETE da products.discount_price va is_on_sale yangilansin
CREATE OR REPLACE FUNCTION sync_product_promotion_to_products()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'INSERT' OR TG_OP = 'UPDATE') THEN
        UPDATE public.products
        SET discount_price = NEW.discounted_price,
            is_on_sale = true,
            updated_at = now()
        WHERE id = NEW.product_id;
        RETURN NEW;
    ELSIF (TG_OP = 'DELETE') THEN
        UPDATE public.products
        SET discount_price = NULL,
            is_on_sale = false,
            updated_at = now()
        WHERE id = OLD.product_id;
        RETURN OLD;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_sync_promotion ON public.product_promotions;
CREATE TRIGGER trg_sync_promotion
    AFTER INSERT OR UPDATE OR DELETE ON public.product_promotions
    FOR EACH ROW EXECUTE FUNCTION sync_product_promotion_to_products();

-- 4. Get active promotions for a seller
CREATE OR REPLACE FUNCTION get_seller_promotions(p_seller_id uuid)
RETURNS TABLE (
    id uuid,
    product_id uuid,
    product_title text,
    product_image text,
    original_price numeric,
    discounted_price numeric,
    discount_percent int,
    currency text,
    created_at timestamptz
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        pp.id,
        pp.product_id,
        p.title,
        (SELECT url FROM public.product_media pm WHERE pm.product_id = p.id ORDER BY pm.position LIMIT 1),
        pp.original_price,
        pp.discounted_price,
        pp.discount_percent,
        COALESCE(p.currency, 'UZS'),
        pp.created_at
    FROM public.product_promotions pp
    JOIN public.products p ON p.id = pp.product_id
    WHERE pp.seller_id = p_seller_id
    ORDER BY pp.created_at DESC;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION get_seller_promotions(uuid) TO authenticated;

-- 5. monetization_platform_settings jadvalida tekshirish
CREATE TABLE IF NOT EXISTS public.monetization_platform_settings (
    id int PRIMARY KEY DEFAULT 1,
    post_ad_cpv_rate numeric DEFAULT 10,
    post_ad_platform_fee_pct numeric DEFAULT 15,
    post_ad_min_views int DEFAULT 500,
    post_ad_is_active boolean DEFAULT true,
    reel_boost_cpv_rate numeric DEFAULT 8,
    reel_boost_platform_fee_pct numeric DEFAULT 20,
    reel_boost_min_views int DEFAULT 1000,
    reel_boost_is_active boolean DEFAULT true,
    updated_at timestamptz DEFAULT now()
);

INSERT INTO public.monetization_platform_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 6. blogger_monetization_applications tekshirish
CREATE TABLE IF NOT EXISTS public.blogger_monetization_applications (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    blogger_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
    status text DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    is_monetization_enabled boolean DEFAULT false,
    payment_method text,
    payment_account text,
    bank_name text,
    reason text,
    admin_note text,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.blogger_monetization_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bloggers can see own application" ON public.blogger_monetization_applications;
CREATE POLICY "bloggers can see own application"
    ON public.blogger_monetization_applications
    FOR SELECT
    USING (blogger_id = auth.uid());

DROP POLICY IF EXISTS "bloggers can insert own application" ON public.blogger_monetization_applications;
CREATE POLICY "bloggers can insert own application"
    ON public.blogger_monetization_applications
    FOR INSERT
    WITH CHECK (blogger_id = auth.uid());

DROP POLICY IF EXISTS "bloggers can update own application" ON public.blogger_monetization_applications;
CREATE POLICY "bloggers can update own application"
    ON public.blogger_monetization_applications
    FOR UPDATE
    USING (blogger_id = auth.uid());

-- 7. blogger_earnings tekshirish
CREATE TABLE IF NOT EXISTS public.blogger_earnings (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    blogger_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
    campaign_id uuid,
    amount numeric NOT NULL DEFAULT 0,
    views_count int DEFAULT 0,
    status text DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'rejected')),
    created_at timestamptz DEFAULT now()
);

ALTER TABLE public.blogger_earnings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bloggers can see own earnings" ON public.blogger_earnings;
CREATE POLICY "bloggers can see own earnings"
    ON public.blogger_earnings
    FOR SELECT
    USING (blogger_id = auth.uid());

-- 8. blogger_payout_requests tekshirish
CREATE TABLE IF NOT EXISTS public.blogger_payout_requests (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    blogger_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
    amount numeric NOT NULL,
    payment_method text NOT NULL,
    payment_account text NOT NULL,
    status text DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'rejected')),
    admin_note text,
    processed_at timestamptz,
    created_at timestamptz DEFAULT now()
);

ALTER TABLE public.blogger_payout_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bloggers can see own payout requests" ON public.blogger_payout_requests;
CREATE POLICY "bloggers can see own payout requests"
    ON public.blogger_payout_requests
    FOR SELECT
    USING (blogger_id = auth.uid());

DROP POLICY IF EXISTS "bloggers can insert own payout requests" ON public.blogger_payout_requests;
CREATE POLICY "bloggers can insert own payout requests"
    ON public.blogger_payout_requests
    FOR INSERT
    WITH CHECK (blogger_id = auth.uid());

-- 9. ad_campaigns jadvali tekshirish
CREATE TABLE IF NOT EXISTS public.ad_campaigns (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    seller_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
    product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
    campaign_type text NOT NULL CHECK (campaign_type IN ('post_ad', 'reel_boost')),
    title text NOT NULL,
    total_views int NOT NULL DEFAULT 0,
    remaining_views int NOT NULL DEFAULT 0,
    total_cost numeric NOT NULL DEFAULT 0,
    status text DEFAULT 'draft' CHECK (status IN ('draft', 'pending_payment', 'active', 'paused', 'completed', 'rejected')),
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.ad_campaigns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sellers can manage own campaigns" ON public.ad_campaigns;
CREATE POLICY "sellers can manage own campaigns"
    ON public.ad_campaigns
    FOR ALL
    USING (seller_id = auth.uid())
    WITH CHECK (seller_id = auth.uid());

CREATE INDEX IF NOT EXISTS idx_ad_campaigns_seller ON public.ad_campaigns(seller_id);
CREATE INDEX IF NOT EXISTS idx_ad_campaigns_status ON public.ad_campaigns(status);

COMMIT;
