-- ============================================================
-- 002_monetization.sql
-- Blogger Monetizatsiya + Post Ads + Reel Boost tizimi
-- ============================================================

-- --------------------------------------------------------
-- 1. PLATFORM SOZLAMALARI (Admin boshqaradi)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS monetization_platform_settings (
  id int PRIMARY KEY DEFAULT 1,

  -- Post Ads (Blogger daromadi)
  post_ad_cpv_rate          numeric NOT NULL DEFAULT 10,     -- 1 ko'rish = 10 UZS
  post_ad_platform_fee_pct  numeric NOT NULL DEFAULT 15,     -- seller'dan % komissiya
  post_ad_min_views         int     NOT NULL DEFAULT 500,    -- minimal kampaniya ko'rish
  post_ad_is_active         boolean NOT NULL DEFAULT true,   -- global on/off

  -- Reel Boost (Instagram kabi)
  reel_boost_cpv_rate          numeric NOT NULL DEFAULT 8,
  reel_boost_platform_fee_pct  numeric NOT NULL DEFAULT 20,
  reel_boost_min_views         int     NOT NULL DEFAULT 1000,
  reel_boost_is_active         boolean NOT NULL DEFAULT true,

  updated_at  timestamptz DEFAULT now(),
  updated_by  uuid REFERENCES profiles(id)
);

-- Default qiymatlar
INSERT INTO monetization_platform_settings (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- --------------------------------------------------------
-- 2. BLOGGER MONETIZATSIYA ARIZALARI
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS blogger_monetization_applications (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  blogger_id  uuid        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status      text        NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending', 'approved', 'rejected')),

  -- To'lov ma'lumotlari
  payment_method   text,          -- 'payme' | 'click' | 'bank'
  payment_account  text,          -- karta yoki hisob raqami
  bank_name        text,

  -- Ariza matni
  reason       text,
  admin_note   text,

  -- Admin nazorat: tasdiqlangandan keyin yoqib/o'chirish mumkin
  is_monetization_enabled  boolean NOT NULL DEFAULT true,

  reviewed_by  uuid REFERENCES profiles(id),
  created_at   timestamptz DEFAULT now(),
  updated_at   timestamptz DEFAULT now()
);

-- Har blogger faqat 1 ta aktiv ariza
CREATE UNIQUE INDEX IF NOT EXISTS uniq_blogger_monetization_active
  ON blogger_monetization_applications (blogger_id)
  WHERE status IN ('pending', 'approved');

-- --------------------------------------------------------
-- 3. REKLAMA KAMPANIYALARI
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS ad_campaigns (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id    uuid NOT NULL REFERENCES profiles(id),
  product_id   uuid REFERENCES products(id) ON DELETE SET NULL,

  campaign_type  text NOT NULL CHECK (campaign_type IN ('post_ad', 'reel_boost')),

  title        text NOT NULL,
  description  text,

  -- Reel Boost targeting (faqat reel_boost uchun)
  target_age_min    int,
  target_age_max    int,
  target_gender     text DEFAULT 'all' CHECK (target_gender IN ('all', 'male', 'female')),
  target_categories text[],     -- masalan: ARRAY['electronics', 'fashion']

  -- Ko'rish va narx
  total_views      int     NOT NULL CHECK (total_views > 0),
  remaining_views  int     NOT NULL CHECK (remaining_views >= 0),
  cpv_rate         numeric NOT NULL,   -- narx snapshot (admin o'zgartirsa eski kampaniyaga ta'sir qilmaydi)
  base_cost        numeric NOT NULL,   -- total_views * cpv_rate
  platform_fee     numeric NOT NULL,   -- base_cost * fee%
  total_cost       numeric NOT NULL,   -- base_cost + platform_fee
  currency         text    NOT NULL DEFAULT 'UZS',

  -- Holat
  status      text NOT NULL DEFAULT 'draft'
              CHECK (status IN ('draft', 'pending_payment', 'active', 'paused', 'completed', 'rejected')),
  admin_note  text,
  payment_id  text,     -- Payme/Click transaction ID

  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ad_campaigns_active
  ON ad_campaigns (campaign_type, status)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_ad_campaigns_seller
  ON ad_campaigns (seller_id, created_at DESC);

-- --------------------------------------------------------
-- 4. KO'RISHLAR LOGI
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS ad_views (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id  uuid NOT NULL REFERENCES ad_campaigns(id) ON DELETE CASCADE,

  content_type  text NOT NULL CHECK (content_type IN ('post', 'reel')),
  content_id    uuid NOT NULL,    -- post_id yoki reel_id (products.id)

  -- Post_ad uchun: post muallifining blogger_id
  blogger_id   uuid REFERENCES profiles(id) ON DELETE SET NULL,

  viewer_id    uuid REFERENCES profiles(id) ON DELETE SET NULL,
  viewer_ip    text,

  viewed_at    timestamptz DEFAULT now(),

  -- Fraud prevention: bir viewer bir content uchun 1x
  CONSTRAINT uniq_ad_view UNIQUE (campaign_id, viewer_id, content_id)
);

CREATE INDEX IF NOT EXISTS idx_ad_views_campaign
  ON ad_views (campaign_id, viewed_at DESC);

CREATE INDEX IF NOT EXISTS idx_ad_views_blogger
  ON ad_views (blogger_id, viewed_at DESC);

-- --------------------------------------------------------
-- 5. BLOGGER DAROMADI
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS blogger_earnings (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blogger_id   uuid NOT NULL REFERENCES profiles(id),
  source_type  text NOT NULL DEFAULT 'post_ad',
  campaign_id  uuid REFERENCES ad_campaigns(id) ON DELETE SET NULL,

  views_count  int     NOT NULL DEFAULT 0,
  amount       numeric NOT NULL DEFAULT 0,
  currency     text    NOT NULL DEFAULT 'UZS',

  status       text NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'paid')),

  period_start  timestamptz,
  period_end    timestamptz,
  created_at    timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_blogger_earnings_blogger
  ON blogger_earnings (blogger_id, created_at DESC);

-- --------------------------------------------------------
-- 6. BLOGGER PAYOUT SO'ROVLARI
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS blogger_payout_requests (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blogger_id       uuid NOT NULL REFERENCES profiles(id),

  amount           numeric NOT NULL CHECK (amount > 0),
  payment_method   text    NOT NULL,   -- 'payme' | 'click' | 'bank'
  payment_account  text    NOT NULL,

  status      text NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending', 'paid', 'rejected')),
  admin_note  text,

  processed_by  uuid REFERENCES profiles(id),
  created_at    timestamptz DEFAULT now(),
  processed_at  timestamptz
);

CREATE INDEX IF NOT EXISTS idx_payout_requests_blogger
  ON blogger_payout_requests (blogger_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payout_requests_status
  ON blogger_payout_requests (status)
  WHERE status = 'pending';

-- --------------------------------------------------------
-- 7. TRIGGER: Ko'rish bo'lganda avtomatik hisoblash
-- --------------------------------------------------------
CREATE OR REPLACE FUNCTION handle_ad_view()
RETURNS TRIGGER AS $$
DECLARE
  v_campaign  ad_campaigns%ROWTYPE;
  v_cpv_rate  numeric;
BEGIN
  -- Kampaniyani olish
  SELECT * INTO v_campaign FROM ad_campaigns WHERE id = NEW.campaign_id;

  IF NOT FOUND OR v_campaign.status != 'active' THEN
    RETURN NEW;
  END IF;

  -- remaining_views kamaytirish
  UPDATE ad_campaigns
  SET
    remaining_views = remaining_views - 1,
    status = CASE WHEN remaining_views - 1 <= 0 THEN 'completed' ELSE status END,
    updated_at = now()
  WHERE id = NEW.campaign_id;

  -- Post Ad bo'lsa blogger earnings oshirish
  IF NEW.content_type = 'post' AND NEW.blogger_id IS NOT NULL THEN
    -- Bugungi blogger earnings yozuvini yangilash yoki yaratish
    INSERT INTO blogger_earnings (blogger_id, source_type, campaign_id, views_count, amount, currency, period_start, period_end)
    VALUES (
      NEW.blogger_id,
      'post_ad',
      NEW.campaign_id,
      1,
      v_campaign.cpv_rate,
      v_campaign.currency,
      date_trunc('day', now()),
      date_trunc('day', now()) + interval '1 day'
    )
    ON CONFLICT DO NOTHING;

    -- Mavjud bo'lsa update
    UPDATE blogger_earnings
    SET
      views_count = views_count + 1,
      amount = amount + v_campaign.cpv_rate
    WHERE blogger_id = NEW.blogger_id
      AND campaign_id = NEW.campaign_id
      AND period_start = date_trunc('day', now());
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER trg_ad_view_after_insert
  AFTER INSERT ON ad_views
  FOR EACH ROW
  EXECUTE FUNCTION handle_ad_view();

-- --------------------------------------------------------
-- 8. HELPER FUNCTION: Post uchun aktiv reklama olish
-- --------------------------------------------------------
CREATE OR REPLACE FUNCTION get_active_ad_for_post(p_content_id uuid, p_viewer_id uuid DEFAULT NULL)
RETURNS TABLE (
  campaign_id   uuid,
  product_id    uuid,
  title         text,
  cpv_rate      numeric,
  campaign_type text
) AS $$
BEGIN
  -- Monetizatsiya global on ekanligini tekshirish
  IF NOT (SELECT post_ad_is_active FROM monetization_platform_settings WHERE id = 1) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    ac.id,
    ac.product_id,
    ac.title,
    ac.cpv_rate,
    ac.campaign_type
  FROM ad_campaigns ac
  WHERE
    ac.campaign_type = 'post_ad'
    AND ac.status = 'active'
    AND ac.remaining_views > 0
    -- Viewer bu reklamani allaqachon ko'rmaganligini tekshirish
    AND (
      p_viewer_id IS NULL OR
      NOT EXISTS (
        SELECT 1 FROM ad_views av
        WHERE av.campaign_id = ac.id
          AND av.viewer_id = p_viewer_id
          AND av.content_id = p_content_id
      )
    )
  ORDER BY RANDOM()
  LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- --------------------------------------------------------
-- 9. HELPER FUNCTION: Reel Boost — targetlangan reellar
-- --------------------------------------------------------
CREATE OR REPLACE FUNCTION get_boosted_reels(
  p_viewer_age    int DEFAULT NULL,
  p_viewer_gender text DEFAULT NULL,
  p_categories    text[] DEFAULT NULL,
  p_limit         int DEFAULT 5
)
RETURNS TABLE (
  product_id    uuid,
  campaign_id   uuid,
  boost_score   numeric
) AS $$
BEGIN
  IF NOT (SELECT reel_boost_is_active FROM monetization_platform_settings WHERE id = 1) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    ac.product_id,
    ac.id AS campaign_id,
    1.0 AS boost_score
  FROM ad_campaigns ac
  WHERE
    ac.campaign_type = 'reel_boost'
    AND ac.status = 'active'
    AND ac.remaining_views > 0
    -- Age targeting
    AND (ac.target_age_min IS NULL OR p_viewer_age IS NULL OR p_viewer_age >= ac.target_age_min)
    AND (ac.target_age_max IS NULL OR p_viewer_age IS NULL OR p_viewer_age <= ac.target_age_max)
    -- Gender targeting
    AND (ac.target_gender = 'all' OR p_viewer_gender IS NULL OR ac.target_gender = p_viewer_gender)
    -- Category targeting
    AND (ac.target_categories IS NULL OR p_categories IS NULL OR ac.target_categories && p_categories)
  ORDER BY RANDOM()
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- --------------------------------------------------------
-- 10. RLS (Row Level Security) qo'shish
-- --------------------------------------------------------
ALTER TABLE monetization_platform_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin_only_settings" ON monetization_platform_settings
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin')
  );
-- Read is public (frontend needs CPV rate for price calculation)
CREATE POLICY "public_read_settings" ON monetization_platform_settings
  FOR SELECT USING (true);

ALTER TABLE blogger_monetization_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "blogger_own_application" ON blogger_monetization_applications
  FOR ALL USING (blogger_id = auth.uid());
CREATE POLICY "admin_all_applications" ON blogger_monetization_applications
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin')
  );

ALTER TABLE ad_campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seller_own_campaigns" ON ad_campaigns
  FOR ALL USING (seller_id = auth.uid());
CREATE POLICY "admin_all_campaigns" ON ad_campaigns
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin')
  );
CREATE POLICY "public_read_active" ON ad_campaigns
  FOR SELECT USING (status = 'active');

ALTER TABLE ad_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY "insert_own_view" ON ad_views
  FOR INSERT WITH CHECK (viewer_id = auth.uid() OR viewer_id IS NULL);
CREATE POLICY "admin_read_views" ON ad_views
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin')
  );

ALTER TABLE blogger_earnings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "blogger_own_earnings" ON blogger_earnings
  FOR SELECT USING (blogger_id = auth.uid());
CREATE POLICY "admin_all_earnings" ON blogger_earnings
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin')
  );

ALTER TABLE blogger_payout_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "blogger_own_payouts" ON blogger_payout_requests
  FOR ALL USING (blogger_id = auth.uid());
CREATE POLICY "admin_all_payouts" ON blogger_payout_requests
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin')
  );
