-- MIGRATION 023: Fix profiles_role_check constraint to include 'supervisor'
-- Run this in Supabase SQL Editor

DO $$
BEGIN
  -- Drop existing constraint if it exists
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name = 'profiles' AND constraint_name = 'profiles_role_check'
  ) THEN
    ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;
  END IF;

  -- Add updated constraint with 'supervisor' included
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check
    CHECK (role IN ('user', 'blogger', 'super_admin', 'admin', 'supervisor', 'seller'));
END $$;
