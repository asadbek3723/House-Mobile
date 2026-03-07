-- =====================================================================
-- MIGRATION 013: Profile Onboarding & Validation Logic
-- 1. Add onboarding flags to profiles
-- 2. Add location coordinates storage
-- 3. Create profile completeness check RPC
-- =====================================================================

-- 1. Profiles jadvaliga yangi ustunlar qo'shish
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS phone_verified boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS location_coords jsonb; -- {lat: number, lng: number}

-- Indexlar
CREATE INDEX IF NOT EXISTS idx_profiles_onboarding ON public.profiles(onboarding_completed);

-- 2. Profil to'liqligini tekshiruvchi RPC funksiyasi (Server-side validation)
-- Bu funksiya sotish yoki sotib olishdan oldin chaqiriladi
CREATE OR REPLACE FUNCTION public.check_profile_completeness(p_user_id uuid)
RETURNS jsonb AS $$
DECLARE
  v_profile public.profiles%ROWTYPE;
  v_is_complete boolean := true;
  v_missing_fields text[] := '{}';
BEGIN
  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('is_complete', false, 'error', 'Profile not found');
  END IF;

  -- Majburiy maydonlarni tekshirish (Business Rules)
  IF v_profile.full_name IS NULL OR length(trim(v_profile.full_name)) < 2 THEN
    v_is_complete := false;
    v_missing_fields := array_append(v_missing_fields, 'full_name');
  END IF;

  IF v_profile.phone IS NULL OR length(trim(v_profile.phone)) < 7 THEN
    v_is_complete := false;
    v_missing_fields := array_append(v_missing_fields, 'phone');
  END IF;

  IF v_profile.address IS NULL OR length(trim(v_profile.address)) < 3 THEN
    v_is_complete := false;
    v_missing_fields := array_append(v_missing_fields, 'address');
  END IF;

  -- Bio majburiy emas tranzaksiyalar uchun, lekin tavsiya etiladi (Master Plan bo'yicha faqat ism, tel, manzil majburiy)
  
  RETURN jsonb_build_object(
    'is_complete', v_is_complete,
    'missing_fields', to_jsonb(v_missing_fields),
    'onboarding_completed', v_profile.onboarding_completed
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.check_profile_completeness(uuid) TO authenticated;

-- 3. Onboarding tugatilganini belgilash funksiyasi
CREATE OR REPLACE FUNCTION public.complete_onboarding()
RETURNS void AS $$
BEGIN
  UPDATE public.profiles
  SET onboarding_completed = true,
      updated_at = now()
  WHERE id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.complete_onboarding() TO authenticated;
