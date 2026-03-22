-- Migration 034: product_reviews_extend
-- Purpose: Add moderation columns to product_reviews for admin review management.

ALTER TABLE product_reviews
  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_flagged boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS flag_reason text,
  ADD COLUMN IF NOT EXISTS hidden_by uuid REFERENCES profiles(id),
  ADD COLUMN IF NOT EXISTS hidden_at timestamptz,
  ADD COLUMN IF NOT EXISTS admin_note text;

CREATE INDEX IF NOT EXISTS idx_reviews_flagged ON product_reviews(is_flagged) WHERE is_flagged = true;
CREATE INDEX IF NOT EXISTS idx_reviews_hidden ON product_reviews(is_hidden) WHERE is_hidden = true;

-- Update RLS: regular users see non-hidden reviews; admin sees all
DROP POLICY IF EXISTS "reviews_select_all" ON product_reviews;
CREATE POLICY "reviews_select_visible" ON product_reviews FOR SELECT
  USING (
    is_hidden = false
    OR auth.uid() IN (SELECT id FROM profiles WHERE role IN ('admin','super_admin','supervisor'))
    OR user_id = auth.uid()
  );

DROP POLICY IF EXISTS "reviews_admin_all" ON product_reviews;
CREATE POLICY "reviews_admin_all" ON product_reviews FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
