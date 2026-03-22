-- Migration 030: refunds
-- Purpose: Refund system. Buyer has 3-day window after delivery. 70/30 split on approval.
-- Idempotent: safe to re-run even if table already exists with different columns.

CREATE TABLE IF NOT EXISTS refunds (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        uuid NOT NULL REFERENCES orders(id),
  buyer_id        uuid NOT NULL REFERENCES profiles(id),
  seller_id       uuid NOT NULL REFERENCES profiles(id),
  order_amount    numeric NOT NULL DEFAULT 0,
  deduction_pct   numeric NOT NULL DEFAULT 30,
  deduction_amt   numeric NOT NULL DEFAULT 0,
  seller_gets     numeric NOT NULL DEFAULT 0,
  buyer_gets      numeric NOT NULL DEFAULT 0,
  reason          text NOT NULL DEFAULT '',
  status          text NOT NULL DEFAULT 'pending',
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

-- Add all columns idempotently (handles tables created with older schemas)
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS product_id      uuid REFERENCES products(id);
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS reason_category text CHECK (reason_category IN ('defective','wrong_item','not_as_described','changed_mind','other'));
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS images          text[] DEFAULT '{}';
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS reviewed_by     uuid REFERENCES profiles(id);
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS reviewer_note   text;
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS order_delivered_at  timestamptz;
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS refund_deadline     timestamptz;
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS deduction_pct   numeric NOT NULL DEFAULT 30;
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS deduction_amt   numeric NOT NULL DEFAULT 0;
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS seller_gets     numeric NOT NULL DEFAULT 0;
ALTER TABLE refunds ADD COLUMN IF NOT EXISTS buyer_gets      numeric NOT NULL DEFAULT 0;

-- Add status check constraint (drop first to avoid duplicate)
ALTER TABLE refunds DROP CONSTRAINT IF EXISTS refunds_status_check;
ALTER TABLE refunds ADD CONSTRAINT refunds_status_check
  CHECK (status IN ('pending','approved','rejected','expired'));

CREATE INDEX IF NOT EXISTS idx_refunds_status ON refunds(status);
CREATE INDEX IF NOT EXISTS idx_refunds_buyer ON refunds(buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_refunds_seller ON refunds(seller_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_refunds_order ON refunds(order_id);

-- RPC: Process refund (approve or reject)
CREATE OR REPLACE FUNCTION process_refund(
  p_refund_id uuid,
  p_action text,        -- 'approve' | 'reject'
  p_reviewer_id uuid,
  p_note text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_refund refunds%ROWTYPE;
BEGIN
  SELECT * INTO v_refund FROM refunds WHERE id = p_refund_id;

  IF v_refund IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Refund topilmadi');
  END IF;

  IF v_refund.status != 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Bu so''rov allaqachon ko''rib chiqilgan');
  END IF;

  IF p_action = 'approve' THEN
    UPDATE refunds SET
      status = 'approved',
      reviewed_by = p_reviewer_id,
      reviewer_note = p_note,
      updated_at = now()
    WHERE id = p_refund_id;

    UPDATE orders SET status = 'refunded' WHERE id = v_refund.order_id;

  ELSIF p_action = 'reject' THEN
    UPDATE refunds SET
      status = 'rejected',
      reviewed_by = p_reviewer_id,
      reviewer_note = p_note,
      updated_at = now()
    WHERE id = p_refund_id;
  END IF;

  RETURN jsonb_build_object('success', true, 'status', p_action || 'd');
END;
$$;

-- Auto-expire overdue refund requests (for cron/scheduled function)
CREATE OR REPLACE FUNCTION expire_old_refunds()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE refunds
  SET status = 'expired', updated_at = now()
  WHERE status = 'pending'
    AND refund_deadline IS NOT NULL
    AND refund_deadline < now();
END;
$$;

-- RLS
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "refunds_buyer_own"   ON refunds;
DROP POLICY IF EXISTS "refunds_seller_own"  ON refunds;
DROP POLICY IF EXISTS "refunds_buyer_insert" ON refunds;
DROP POLICY IF EXISTS "refunds_admin"       ON refunds;

CREATE POLICY "refunds_buyer_own" ON refunds FOR SELECT
  USING (buyer_id = auth.uid());
CREATE POLICY "refunds_seller_own" ON refunds FOR SELECT
  USING (seller_id = auth.uid());
CREATE POLICY "refunds_buyer_insert" ON refunds FOR INSERT
  WITH CHECK (buyer_id = auth.uid());
CREATE POLICY "refunds_admin" ON refunds FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
      AND role IN ('admin','super_admin','supervisor')
  ));
