-- Migration 028: banners
-- Purpose: Homepage carousel banners. Admin-managed only.
-- NOTE: Create a 'banners' storage bucket in Supabase (public read, admin write).

CREATE TABLE IF NOT EXISTS banners (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title          text,
  subtitle       text,
  image_desktop  text NOT NULL,
  image_mobile   text,                  -- NULL = use desktop image
  link_url       text,
  link_type      text DEFAULT 'internal'
                 CHECK (link_type IN ('internal','external','product','category')),
  link_target_id uuid,                  -- product_id or category_id
  platform       text NOT NULL DEFAULT 'both'
                 CHECK (platform IN ('desktop','mobile','both')),
  sort_order     int NOT NULL DEFAULT 0,
  starts_at      timestamptz DEFAULT now(),
  ends_at        timestamptz,           -- NULL = permanent
  is_active      boolean NOT NULL DEFAULT true,
  click_count    int NOT NULL DEFAULT 0,
  created_by     uuid REFERENCES profiles(id),
  created_at     timestamptz DEFAULT now(),
  updated_at     timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_banners_active ON banners(is_active, sort_order)
  WHERE is_active = true;

-- RLS
ALTER TABLE banners ENABLE ROW LEVEL SECURITY;
CREATE POLICY "banners_read_active" ON banners FOR SELECT
  USING (is_active = true AND (ends_at IS NULL OR ends_at > now()));
CREATE POLICY "banners_admin_all" ON banners FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
