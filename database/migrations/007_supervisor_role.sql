-- =====================================================================
-- MIGRATION 007: Supervisor Role — DB Schema
-- user_blocks, content_blocks, supervisor_audit_logs
-- =====================================================================

-- 1. profiles jadvaliga supervisor roli qo'shish
-- (profiles.role enum yoki text ekanligini tekshiramiz)
-- Avval tekshirib, kerak bo'lsa constraint yangilanadi
DO $$
BEGIN
  -- profiles.role text type bo'lsa, hech narsa qilmaymiz
  -- Agar enum bo'lsa, quyidagini bajaramiz
  IF EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'user_role'
  ) THEN
    ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'supervisor';
  END IF;
END $$;

-- 2. profiles jadvaliga blocked_until maydoni qo'shish
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS blocked_until timestamptz;

-- 3. user_blocks jadvali — batafsil blok tarixi
CREATE TABLE IF NOT EXISTS public.user_blocks (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason text,
  duration_minutes bigint,          -- null = permanent
  expires_at timestamptz,           -- null = permanent
  is_active boolean DEFAULT true,
  reverted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reverted_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_blocks_user ON public.user_blocks(user_id);
CREATE INDEX IF NOT EXISTS idx_user_blocks_active ON public.user_blocks(is_active, expires_at);

ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "supervisors and admins can manage blocks"
  ON public.user_blocks FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('super_admin', 'supervisor')
    )
  );

-- 4. content_blocks jadvali — kontent vaqtinchalik bloki
CREATE TABLE IF NOT EXISTS public.content_blocks (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  content_id uuid NOT NULL,
  content_type text NOT NULL CHECK (content_type IN ('product', 'story', 'reel')),
  blocked_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason text,
  duration_minutes bigint,          -- null = permanent
  expires_at timestamptz,           -- null = permanent delete
  is_active boolean DEFAULT true,
  reverted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reverted_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_content_blocks_content ON public.content_blocks(content_id);
CREATE INDEX IF NOT EXISTS idx_content_blocks_active ON public.content_blocks(is_active, expires_at);

ALTER TABLE public.content_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "supervisors and admins can manage content blocks"
  ON public.content_blocks FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('super_admin', 'supervisor')
    )
  );

-- 5. supervisor_audit_logs — barcha supervisor harakatlari
CREATE TABLE IF NOT EXISTS public.supervisor_audit_logs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  supervisor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action_type text NOT NULL,
  -- action types: block_user, unblock_user, delete_content, block_content,
  --   unblock_content, cancel_order, approve_blogger, reject_blogger,
  --   update_cpv_rate, pause_campaign, resume_campaign
  target_type text NOT NULL,
  -- target types: user, product, order, campaign, blogger_application, setting
  target_id uuid,
  target_meta jsonb,                -- snapshot of target at time of action
  reason text,
  duration_minutes bigint,          -- for block actions
  expires_at timestamptz,
  reverted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reverted_at timestamptz,
  revert_reason text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_supervisor ON public.supervisor_audit_logs(supervisor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.supervisor_audit_logs(action_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON public.supervisor_audit_logs(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.supervisor_audit_logs(created_at DESC);

ALTER TABLE public.supervisor_audit_logs ENABLE ROW LEVEL SECURITY;

-- Supervisor o'z loglarini ko'radi
CREATE POLICY "supervisors can view own logs"
  ON public.supervisor_audit_logs FOR SELECT
  USING (supervisor_id = auth.uid());

-- Admin barcha loglarni ko'radi
CREATE POLICY "admins can view all logs"
  ON public.supervisor_audit_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'super_admin'
    )
  );

-- Supervisor log yoza oladi (INSERT)
CREATE POLICY "supervisors and admins can insert logs"
  ON public.supervisor_audit_logs FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('super_admin', 'supervisor')
    )
  );

-- Admin bekor qilish meta'sini yangilaydi (UPDATE reverted_by, reverted_at)
CREATE POLICY "admins can update logs for revert"
  ON public.supervisor_audit_logs FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'super_admin'
    )
  );

-- 6. Block User RPC — foydalanuvchini bloklash
CREATE OR REPLACE FUNCTION public.block_user_by_supervisor(
  p_user_id uuid,
  p_duration_minutes bigint,  -- null = permanent
  p_reason text DEFAULT NULL
) RETURNS json AS $$
DECLARE
  v_expires_at timestamptz;
  v_block_id uuid;
BEGIN
  -- Supervisor yoki admin ekanligini tekshirish
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid()
      AND role IN ('super_admin', 'supervisor')
  ) THEN
    RAISE EXCEPTION 'Sizda bu amalni bajarish huquqi yo''q';
  END IF;

  -- admin bloklanmaydi
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id AND role = 'super_admin') THEN
    RAISE EXCEPTION 'Admin bloklanmaydi';
  END IF;

  -- Avvalgi aktiv blokni o'chirish
  UPDATE public.user_blocks SET is_active = false WHERE user_id = p_user_id AND is_active = true;

  -- expires_at hisoblash
  IF p_duration_minutes IS NOT NULL THEN
    v_expires_at := now() + (p_duration_minutes * interval '1 minute');
  END IF;

  -- Yangi blok yaratish
  INSERT INTO public.user_blocks (user_id, blocked_by, reason, duration_minutes, expires_at)
  VALUES (p_user_id, auth.uid(), p_reason, p_duration_minutes, v_expires_at)
  RETURNING id INTO v_block_id;

  -- profiles.is_blocked ni yangilash
  UPDATE public.profiles
  SET is_blocked = true,
      blocked_until = v_expires_at
  WHERE id = p_user_id;

  RETURN json_build_object('success', true, 'block_id', v_block_id, 'expires_at', v_expires_at);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.block_user_by_supervisor(uuid, bigint, text) TO authenticated;

-- 7. Unblock User RPC
CREATE OR REPLACE FUNCTION public.unblock_user_by_supervisor(
  p_user_id uuid,
  p_reason text DEFAULT NULL
) RETURNS json AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid()
      AND role IN ('super_admin', 'supervisor')
  ) THEN
    RAISE EXCEPTION 'Sizda bu amalni bajarish huquqi yo''q';
  END IF;

  UPDATE public.user_blocks
  SET is_active = false,
      reverted_by = auth.uid(),
      reverted_at = now()
  WHERE user_id = p_user_id AND is_active = true;

  UPDATE public.profiles
  SET is_blocked = false, blocked_until = NULL
  WHERE id = p_user_id;

  RETURN json_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.unblock_user_by_supervisor(uuid, text) TO authenticated;

-- 8. Auto-unblock expired blocks (scheduled via cron or checked on login)
CREATE OR REPLACE FUNCTION public.auto_unblock_expired_users()
RETURNS void AS $$
BEGIN
  -- Muddati tugagan bloklarni o'chirish
  UPDATE public.user_blocks
  SET is_active = false
  WHERE is_active = true
    AND expires_at IS NOT NULL
    AND expires_at < now();

  -- profiles.is_blocked ni yangilash
  UPDATE public.profiles p
  SET is_blocked = false, blocked_until = NULL
  WHERE p.is_blocked = true
    AND p.blocked_until IS NOT NULL
    AND p.blocked_until < now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. Get supervisor dashboard stats
CREATE OR REPLACE FUNCTION public.get_supervisor_dashboard_stats()
RETURNS json AS $$
DECLARE
  v_today_start timestamptz := date_trunc('day', now());
  v_week_start timestamptz := date_trunc('week', now());
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid()
      AND role IN ('super_admin', 'supervisor')
  ) THEN
    RAISE EXCEPTION 'Sizda bu amalni bajarish huquqi yo''q';
  END IF;

  RETURN (
    SELECT json_build_object(
      'total_users', (SELECT count(*) FROM public.profiles WHERE role = 'user'),
      'blocked_users', (SELECT count(*) FROM public.profiles WHERE is_blocked = true),
      'active_orders', (SELECT count(*) FROM public.orders WHERE status = 'pending'),
      'pending_blogger_apps', (
        SELECT count(*) FROM public.blogger_monetization_applications WHERE status = 'pending'
      ),
      'today_actions', (
        SELECT count(*) FROM public.supervisor_audit_logs
        WHERE supervisor_id = auth.uid() AND created_at >= v_today_start
      ),
      'week_actions', (
        SELECT count(*) FROM public.supervisor_audit_logs
        WHERE supervisor_id = auth.uid() AND created_at >= v_week_start
      ),
      'pending_applications', (
        SELECT count(*) FROM public.role_applications WHERE status = 'pending'
      ),
      'total_products', (SELECT count(*) FROM public.products WHERE in_stock = true)
    )
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_supervisor_dashboard_stats() TO authenticated;

COMMIT;
