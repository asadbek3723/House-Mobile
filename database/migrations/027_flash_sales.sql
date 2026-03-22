-- Migration 027: flash_sales
-- Purpose: Time-limited flash sales with countdown timers.

CREATE TABLE IF NOT EXISTS flash_sales (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title          text NOT NULL,
  description    text,
  discount_pct   numeric NOT NULL CHECK (discount_pct > 0 AND discount_pct <= 90),
  starts_at      timestamptz NOT NULL,
  ends_at        timestamptz NOT NULL CHECK (ends_at > starts_at),
  is_active      boolean NOT NULL DEFAULT true,
  seller_id      uuid REFERENCES profiles(id),  -- NULL = admin-created
  created_by     uuid NOT NULL REFERENCES profiles(id),
  created_at     timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS flash_sale_products (
  flash_sale_id  uuid NOT NULL REFERENCES flash_sales(id) ON DELETE CASCADE,
  product_id     uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  original_price numeric,     -- price snapshot at time of adding
  sale_price     numeric,     -- auto: original * (1 - discount_pct/100)
  sold_count     int NOT NULL DEFAULT 0,
  PRIMARY KEY(flash_sale_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_flash_sales_active ON flash_sales(is_active, starts_at, ends_at);

-- RLS
ALTER TABLE flash_sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "flash_read_all" ON flash_sales FOR SELECT USING (true);
CREATE POLICY "flash_admin_write" ON flash_sales FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
CREATE POLICY "flash_seller_own" ON flash_sales FOR ALL
  USING (seller_id = auth.uid());

ALTER TABLE flash_sale_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "flash_products_read" ON flash_sale_products FOR SELECT USING (true);
CREATE POLICY "flash_products_admin" ON flash_sale_products FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
