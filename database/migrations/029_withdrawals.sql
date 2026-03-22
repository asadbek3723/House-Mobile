-- Migration 029: withdrawals
-- Purpose: Seller and blogger withdrawal requests with SMS verification.
-- Idempotent: safe to re-run even if table already exists with different columns.

CREATE TABLE IF NOT EXISTS withdrawals (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES profiles(id),
  amount         numeric NOT NULL DEFAULT 0,
  card_number    text NOT NULL DEFAULT '',
  status         text NOT NULL DEFAULT 'pending',
  created_at     timestamptz DEFAULT now()
);

-- Add all columns idempotently (handles tables created without these columns)
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS user_id        uuid REFERENCES profiles(id);
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS user_type      text NOT NULL DEFAULT 'seller';
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS currency       text NOT NULL DEFAULT 'UZS';
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS card_holder    text;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS bank_name      text;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS sms_code       text;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS sms_verified   boolean NOT NULL DEFAULT false;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS sms_sent_at    timestamptz;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS sms_expires_at timestamptz;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS processed_at   timestamptz;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS completed_at   timestamptz;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS failure_reason text;
ALTER TABLE withdrawals ADD COLUMN IF NOT EXISTS admin_note     text;

-- Add/update check constraints
ALTER TABLE withdrawals DROP CONSTRAINT IF EXISTS withdrawals_user_type_check;
ALTER TABLE withdrawals ADD CONSTRAINT withdrawals_user_type_check
  CHECK (user_type IN ('seller','blogger'));

ALTER TABLE withdrawals DROP CONSTRAINT IF EXISTS withdrawals_status_check;
ALTER TABLE withdrawals ADD CONSTRAINT withdrawals_status_check
  CHECK (status IN ('pending','sms_sent','sms_verified','processing','completed','failed','cancelled'));

ALTER TABLE withdrawals DROP CONSTRAINT IF EXISTS withdrawals_amount_check;
ALTER TABLE withdrawals ADD CONSTRAINT withdrawals_amount_check
  CHECK (amount > 0);

CREATE INDEX IF NOT EXISTS idx_withdrawals_user ON withdrawals(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_withdrawals_status ON withdrawals(status)
  WHERE status IN ('pending','sms_sent','processing');

-- RPC: Request withdrawal (generates SMS code)
CREATE OR REPLACE FUNCTION request_withdrawal(
  p_user_id uuid,
  p_amount numeric,
  p_card_number text,
  p_card_holder text DEFAULT NULL,
  p_user_type text DEFAULT 'seller'
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_code text;
  v_id uuid;
BEGIN
  v_code := lpad(floor(random() * 1000000)::text, 6, '0');

  INSERT INTO withdrawals (user_id, user_type, amount, card_number, card_holder, sms_code, status, sms_sent_at, sms_expires_at)
  VALUES (p_user_id, p_user_type, p_amount, p_card_number, p_card_holder, v_code, 'sms_sent', now(), now() + interval '5 minutes')
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('success', true, 'withdrawal_id', v_id, 'sms_code', v_code);
END;
$$;

-- RPC: Verify withdrawal SMS code
CREATE OR REPLACE FUNCTION verify_withdrawal_sms(
  p_withdrawal_id uuid,
  p_code text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_w withdrawals%ROWTYPE;
BEGIN
  SELECT * INTO v_w FROM withdrawals WHERE id = p_withdrawal_id;

  IF v_w IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'So''rov topilmadi');
  END IF;

  IF v_w.sms_expires_at < now() THEN
    RETURN jsonb_build_object('success', false, 'error', 'SMS kod muddati o''tgan');
  END IF;

  IF v_w.sms_code != p_code THEN
    RETURN jsonb_build_object('success', false, 'error', 'Noto''g''ri kod');
  END IF;

  UPDATE withdrawals
  SET sms_verified = true, status = 'processing'
  WHERE id = p_withdrawal_id;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- RLS
ALTER TABLE withdrawals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "withdrawals_own"        ON withdrawals;
DROP POLICY IF EXISTS "withdrawals_insert_own" ON withdrawals;
DROP POLICY IF EXISTS "withdrawals_admin"      ON withdrawals;

CREATE POLICY "withdrawals_own" ON withdrawals FOR SELECT
  USING (user_id = auth.uid());
CREATE POLICY "withdrawals_insert_own" ON withdrawals FOR INSERT
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "withdrawals_admin" ON withdrawals FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
      AND role IN ('admin','super_admin','supervisor')
  ));
