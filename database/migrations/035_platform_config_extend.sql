-- Migration 035: platform_config_extend
-- Purpose: Extend monetization_platform_settings to serve as complete platform configuration.

ALTER TABLE monetization_platform_settings
  -- Refund settings
  ADD COLUMN IF NOT EXISTS refund_window_days int NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS refund_deduction_pct numeric NOT NULL DEFAULT 30,

  -- Default platform commission
  ADD COLUMN IF NOT EXISTS default_commission_pct numeric NOT NULL DEFAULT 10,

  -- Content limits
  ADD COLUMN IF NOT EXISTS max_product_images int NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS max_reel_duration_sec int NOT NULL DEFAULT 180,
  ADD COLUMN IF NOT EXISTS max_review_length int NOT NULL DEFAULT 500,
  ADD COLUMN IF NOT EXISTS profanity_filter_enabled boolean NOT NULL DEFAULT true,

  -- Minimums
  ADD COLUMN IF NOT EXISTS min_product_price numeric NOT NULL DEFAULT 1000,
  ADD COLUMN IF NOT EXISTS min_withdrawal_amount numeric NOT NULL DEFAULT 50000,

  -- System
  ADD COLUMN IF NOT EXISTS maintenance_mode boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS maintenance_message text DEFAULT 'Tizim yangilanmoqda. Iltimos, biroz kuting.',
  ADD COLUMN IF NOT EXISTS ios_min_version text DEFAULT '1.0.0',
  ADD COLUMN IF NOT EXISTS android_min_version text DEFAULT '1.0.0',
  ADD COLUMN IF NOT EXISTS force_update boolean NOT NULL DEFAULT false,

  -- New user bonus
  ADD COLUMN IF NOT EXISTS new_user_bonus numeric NOT NULL DEFAULT 0;
