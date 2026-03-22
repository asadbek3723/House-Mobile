-- MIGRATION 024: Create RPC function to fetch profiles with role
-- Bypasses PostgREST reserved word conflict with 'role' column
-- Run this in Supabase SQL Editor

CREATE OR REPLACE FUNCTION get_profiles_with_role(role_filter text DEFAULT NULL)
RETURNS TABLE(
  id uuid,
  full_name text,
  username text,
  phone text,
  avatar_url text,
  updated_at timestamptz,
  is_blocked boolean,
  user_role text
)
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT
    id, full_name, username, phone, avatar_url, updated_at, is_blocked,
    role as user_role
  FROM profiles
  WHERE (role_filter IS NULL OR role = role_filter)
  ORDER BY updated_at DESC;
$$;
