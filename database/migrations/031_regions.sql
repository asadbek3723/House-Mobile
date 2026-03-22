-- Migration 031: regions
-- Purpose: Uzbekistan's 14 regions + Tashkent city for geographic analytics.

CREATE TABLE IF NOT EXISTS regions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_uz     text NOT NULL,
  name_ru     text,
  code        text UNIQUE NOT NULL,
  is_active   boolean NOT NULL DEFAULT true,
  sort_order  int NOT NULL DEFAULT 0,
  created_at  timestamptz DEFAULT now()
);

-- Seed data: all 14 regions of Uzbekistan + Tashkent city
INSERT INTO regions (name_uz, name_ru, code, sort_order) VALUES
  ('Toshkent shahri',      'г. Ташкент',          'tashkent_city',   1),
  ('Toshkent viloyati',    'Ташкентская обл.',     'tashkent',        2),
  ('Samarqand viloyati',   'Самаркандская обл.',   'samarkand',       3),
  ('Farg''ona viloyati',   'Ферганская обл.',      'fergana',         4),
  ('Andijon viloyati',     'Андижанская обл.',     'andijan',         5),
  ('Namangan viloyati',    'Наманганская обл.',    'namangan',        6),
  ('Buxoro viloyati',      'Бухарская обл.',       'bukhara',         7),
  ('Xorazm viloyati',      'Хорезмская обл.',      'khorezm',         8),
  ('Qashqadaryo viloyati', 'Кашкадарьинская обл.', 'kashkadarya',     9),
  ('Surxondaryo viloyati', 'Сурхандарьинская обл.','surkhandarya',    10),
  ('Jizzax viloyati',      'Джизакская обл.',      'jizzakh',         11),
  ('Sirdaryo viloyati',    'Сырдарьинская обл.',   'syrdarya',        12),
  ('Navoiy viloyati',      'Навоийская обл.',      'navoi',           13),
  ('Qoraqalpog''iston R.', 'Каракалпакстан',       'karakalpakstan',  14)
ON CONFLICT (code) DO NOTHING;

-- Add region_id to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS
  region_id uuid REFERENCES regions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_region ON profiles(region_id);

-- RLS
ALTER TABLE regions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "regions_read_all" ON regions FOR SELECT USING (true);
CREATE POLICY "regions_admin_write" ON regions FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
