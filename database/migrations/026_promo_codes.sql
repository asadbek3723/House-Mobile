-- Migration 026: promo_codes
-- Purpose: Platform-level and seller-level promotional codes.

CREATE TABLE IF NOT EXISTS promo_codes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code            text UNIQUE NOT NULL,
  type            text NOT NULL CHECK (type IN ('percent','fixed','free_delivery','first_order')),
  value           numeric NOT NULL CHECK (value > 0),
  min_order       numeric DEFAULT 0,
  max_uses        int,                    -- NULL = unlimited
  used_count      int NOT NULL DEFAULT 0,
  per_user_limit  int NOT NULL DEFAULT 1,
  category_ids    uuid[],                 -- NULL = all categories
  seller_id       uuid REFERENCES profiles(id) ON DELETE CASCADE,
  product_id      uuid REFERENCES products(id) ON DELETE SET NULL,
  starts_at       timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz,
  is_active       boolean NOT NULL DEFAULT true,
  created_by      uuid NOT NULL REFERENCES profiles(id),
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS promo_code_uses (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_id     uuid NOT NULL REFERENCES promo_codes(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES profiles(id),
  order_id    uuid REFERENCES orders(id),
  discount    numeric NOT NULL,
  used_at     timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_promo_codes_code ON promo_codes(code);
CREATE INDEX IF NOT EXISTS idx_promo_codes_active ON promo_codes(is_active, starts_at, expires_at);
CREATE INDEX IF NOT EXISTS idx_promo_code_uses_user ON promo_code_uses(code_id, user_id);

-- RPC to apply a promo code (validates all limits, calculates discount)
CREATE OR REPLACE FUNCTION apply_promo_code(
  p_code text,
  p_user_id uuid,
  p_order_total numeric,
  p_category_id uuid DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_promo promo_codes%ROWTYPE;
  v_user_uses int;
  v_discount numeric;
BEGIN
  SELECT * INTO v_promo FROM promo_codes
  WHERE code = upper(p_code) AND is_active = true;

  IF v_promo IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Promo kod topilmadi');
  END IF;

  IF v_promo.expires_at IS NOT NULL AND now() > v_promo.expires_at THEN
    RETURN jsonb_build_object('success', false, 'error', 'Promo kod muddati tugagan');
  END IF;
  IF now() < v_promo.starts_at THEN
    RETURN jsonb_build_object('success', false, 'error', 'Promo kod hali boshlanmagan');
  END IF;

  IF v_promo.max_uses IS NOT NULL AND v_promo.used_count >= v_promo.max_uses THEN
    RETURN jsonb_build_object('success', false, 'error', 'Promo kod limiti tugagan');
  END IF;

  SELECT COUNT(*) INTO v_user_uses FROM promo_code_uses
  WHERE code_id = v_promo.id AND user_id = p_user_id;
  IF v_user_uses >= v_promo.per_user_limit THEN
    RETURN jsonb_build_object('success', false, 'error', 'Siz bu promo kodni ishlatib bo''lgansiz');
  END IF;

  IF p_order_total < v_promo.min_order THEN
    RETURN jsonb_build_object('success', false, 'error',
      format('Minimal buyurtma: %s so''m', v_promo.min_order));
  END IF;

  IF v_promo.category_ids IS NOT NULL AND p_category_id IS NOT NULL
     AND NOT (p_category_id = ANY(v_promo.category_ids)) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Bu kategoriya uchun ishlamaydi');
  END IF;

  IF v_promo.type = 'percent' THEN
    v_discount := p_order_total * v_promo.value / 100;
  ELSIF v_promo.type = 'fixed' THEN
    v_discount := LEAST(v_promo.value, p_order_total);
  ELSIF v_promo.type = 'free_delivery' THEN
    v_discount := 0;
  ELSIF v_promo.type = 'first_order' THEN
    v_discount := p_order_total * v_promo.value / 100;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'discount', v_discount,
    'type', v_promo.type,
    'promo_id', v_promo.id
  );
END;
$$;

-- RLS
ALTER TABLE promo_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "promo_admin_all" ON promo_codes FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
CREATE POLICY "promo_seller_own" ON promo_codes FOR ALL
  USING (seller_id = auth.uid());
CREATE POLICY "promo_read_active" ON promo_codes FOR SELECT
  USING (is_active = true AND (expires_at IS NULL OR expires_at > now()));

ALTER TABLE promo_code_uses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "promo_uses_admin" ON promo_code_uses FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
