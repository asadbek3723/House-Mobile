-- Add seller_settings JSONB column to profiles table
-- Stores bank details, notification prefs, return/delivery policies for sellers
-- Replaces insecure localStorage storage of financial information

ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS seller_settings jsonb DEFAULT '{}'::jsonb;

COMMENT ON COLUMN profiles.seller_settings IS 'Seller-specific settings: bank details, notification prefs, policies';
