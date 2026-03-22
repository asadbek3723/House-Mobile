-- Migration 025: categories
-- Purpose: Replace hardcoded product categories with a proper 2-level tree structure.
-- Supports i18n (uz/ru/en), per-category commission rates, and product count tracking.

CREATE TABLE IF NOT EXISTS categories (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_uz       text NOT NULL,
  name_ru       text,
  name_en       text,
  slug          text UNIQUE NOT NULL,
  icon          text,            -- emoji or URL
  image_url     text,
  commission    numeric NOT NULL DEFAULT 10,   -- category commission %
  sort_order    int NOT NULL DEFAULT 0,
  is_active     boolean NOT NULL DEFAULT true,
  product_count int NOT NULL DEFAULT 0,        -- updated via trigger
  created_at    timestamptz DEFAULT now(),
  updated_at    timestamptz DEFAULT now()
);

-- Add columns that may not exist if table was created without them
ALTER TABLE categories ADD COLUMN IF NOT EXISTS parent_id uuid REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS name_ru text;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS name_en text;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS icon text;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS commission numeric NOT NULL DEFAULT 10;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS sort_order int NOT NULL DEFAULT 0;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS product_count int NOT NULL DEFAULT 0;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();
ALTER TABLE categories ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_categories_parent ON categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_slug ON categories(slug);
CREATE INDEX IF NOT EXISTS idx_categories_active ON categories(is_active) WHERE is_active = true;

-- Add foreign key to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS
  category_fk uuid REFERENCES categories(id) ON DELETE SET NULL;

-- Auto-migrate existing category strings to new table
CREATE OR REPLACE FUNCTION migrate_product_categories()
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  cat_name text;
  cat_id uuid;
BEGIN
  FOR cat_name IN SELECT DISTINCT category FROM products WHERE category IS NOT NULL
  LOOP
    INSERT INTO categories (name_uz, slug)
    VALUES (cat_name, lower(replace(replace(cat_name, ' ', '-'), '''', '')))
    ON CONFLICT (slug) DO NOTHING
    RETURNING id INTO cat_id;

    IF cat_id IS NULL THEN
      SELECT id INTO cat_id FROM categories
      WHERE slug = lower(replace(replace(cat_name, ' ', '-'), '''', ''));
    END IF;

    UPDATE products SET category_fk = cat_id WHERE category = cat_name;
  END LOOP;
END;
$$;

-- RPC for safe category deletion with product handling
CREATE OR REPLACE FUNCTION delete_category_with_action(
  p_category_id uuid,
  p_action text,           -- 'delete_products' | 'uncategorize' | 'move'
  p_target_id uuid DEFAULT NULL  -- only for 'move'
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF p_action = 'delete_products' THEN
    DELETE FROM products WHERE category_fk = p_category_id;
  ELSIF p_action = 'uncategorize' THEN
    UPDATE products SET category_fk = NULL, category = NULL
    WHERE category_fk = p_category_id;
  ELSIF p_action = 'move' AND p_target_id IS NOT NULL THEN
    UPDATE products SET category_fk = p_target_id
    WHERE category_fk = p_category_id;
  END IF;

  DELETE FROM categories WHERE id = p_category_id;
END;
$$;

-- RLS
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "categories_read_all" ON categories;
CREATE POLICY "categories_read_all" ON categories FOR SELECT USING (true);
DROP POLICY IF EXISTS "categories_admin_write" ON categories;
CREATE POLICY "categories_admin_write" ON categories FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));

-- After running this migration, execute: SELECT migrate_product_categories();
