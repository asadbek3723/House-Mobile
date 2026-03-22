-- Migration 032: banned_words
-- Purpose: Profanity filter. Reviews containing banned words are automatically blocked.

CREATE TABLE IF NOT EXISTS banned_words (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  word      text UNIQUE NOT NULL,
  added_by  uuid REFERENCES profiles(id),
  added_at  timestamptz DEFAULT now()
);

-- RPC: Check text for banned words
CREATE OR REPLACE FUNCTION check_content_profanity(p_text text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM banned_words
    WHERE p_text ILIKE '%' || word || '%'
  );
$$;

-- Trigger: block reviews containing banned words
CREATE OR REPLACE FUNCTION trg_check_review_profanity()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF check_content_profanity(NEW.comment) THEN
    RAISE EXCEPTION 'Sharh taqiqlangan so''zlarni o''z ichiga oladi';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_review_before_insert ON product_reviews;
CREATE TRIGGER check_review_before_insert
  BEFORE INSERT OR UPDATE ON product_reviews
  FOR EACH ROW EXECUTE FUNCTION trg_check_review_profanity();

-- RLS
ALTER TABLE banned_words ENABLE ROW LEVEL SECURITY;
CREATE POLICY "banned_words_admin" ON banned_words FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
CREATE POLICY "banned_words_read" ON banned_words FOR SELECT USING (true);
