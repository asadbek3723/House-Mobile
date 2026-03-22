-- Migration 036: legal_acceptances
-- Purpose: Track user acceptance of legal documents with timestamp, version, and IP.

CREATE TABLE IF NOT EXISTS legal_acceptances (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  document_type   text NOT NULL CHECK (document_type IN (
    'terms_of_service',
    'privacy_policy',
    'seller_agreement',
    'blogger_agreement',
    'refund_policy',
    'escrow_terms',
    'community_guidelines',
    'ip_policy'
  )),
  document_version text NOT NULL,       -- e.g. '1.0.0', '1.1.0'
  accepted_at     timestamptz NOT NULL DEFAULT now(),
  ip_address      text,
  user_agent      text,
  revoked_at      timestamptz           -- NULL = still active
);

CREATE INDEX IF NOT EXISTS idx_legal_user ON legal_acceptances(user_id, document_type);
CREATE INDEX IF NOT EXISTS idx_legal_version ON legal_acceptances(document_type, document_version);

ALTER TABLE legal_acceptances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "legal_own" ON legal_acceptances FOR SELECT
  USING (user_id = auth.uid());
CREATE POLICY "legal_insert_own" ON legal_acceptances FOR INSERT
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "legal_admin" ON legal_acceptances FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
