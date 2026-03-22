-- Migration 033: seller_documents
-- Purpose: Seller verification documents. Sellers upload; admin reviews and approves/rejects.
-- NOTE: Create a 'seller-documents' storage bucket (private, admin-only read).

CREATE TABLE IF NOT EXISTS seller_documents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type          text NOT NULL CHECK (type IN ('inn','passport','license','certificate','other')),
  file_url      text NOT NULL,
  file_name     text,
  file_size     int,
  status        text NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','approved','rejected')),
  reviewed_by   uuid REFERENCES profiles(id),
  reviewed_at   timestamptz,
  reject_reason text,
  created_at    timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_seller_docs_seller ON seller_documents(seller_id);
CREATE INDEX IF NOT EXISTS idx_seller_docs_status ON seller_documents(status);

-- RLS
ALTER TABLE seller_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seller_docs_own" ON seller_documents FOR SELECT
  USING (seller_id = auth.uid());
CREATE POLICY "seller_docs_insert_own" ON seller_documents FOR INSERT
  WITH CHECK (seller_id = auth.uid());
CREATE POLICY "seller_docs_admin" ON seller_documents FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
