-- =====================================================================
-- MIGRATION 019: Super-App Dashboard Infrastructure
-- =====================================================================

-- 1. profiles.role enum type-ga yangi rollar qo'shish (agar mavjud bo'lmasa)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'user_role'
  ) THEN
    ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'finance_admin';
    ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'support';
    ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'security_admin';
  END IF;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 2. system_health_logs jadvali
CREATE TABLE IF NOT EXISTS public.system_health_logs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  timestamp timestamptz DEFAULT now() NOT NULL,
  metric_name text NOT NULL, -- masalan: 'api_latency', 'supabase_uptime', 'redis_uptime', 'error_rate'
  value_ms numeric,
  status text NOT NULL, -- masalan: 'OK', 'ERROR', 'WARNING'
  details jsonb -- xatolik haqida batafsil ma'lumot
);

CREATE INDEX IF NOT EXISTS idx_sys_health_time ON public.system_health_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_sys_health_metric ON public.system_health_logs(metric_name);

ALTER TABLE public.system_health_logs ENABLE ROW LEVEL SECURITY;

-- Faqat ruxsat etilgan adminlar logs o'qiydi
CREATE POLICY "super_admins_and_support_can_view_health_logs" ON public.system_health_logs
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('super_admin', 'supervisor', 'support', 'security_admin')
    )
  );

-- Barcha authentificatsiyadan o'tgan userlar (yoki faqat server) log yoza oladi. 
-- Lekin client-sidedan o'zicha health log yozmasligi uchun faqat service_role ruxsat berilishi yoki admin berilishi afzal
-- Hozircha DB-da ruxsat etilgan rollar yozoladi deyishimiz mumkin, lek real-time loglar serverdan yoziladi (service role).
CREATE POLICY "admin_can_insert_health_logs" ON public.system_health_logs
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('super_admin', 'supervisor', 'security_admin')
    )
  );

-- 3. fraud_alerts jadvali
CREATE TABLE IF NOT EXISTS public.fraud_alerts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason_code text NOT NULL, -- masalan: 'vp_proxy_detected', 'multiple_login_failures', 'spam_products'
  status text DEFAULT 'pending', -- 'pending', 'investigating', 'resolved', 'ignored'
  severity text DEFAULT 'medium', -- 'low', 'medium', 'high', 'critical'
  metadata jsonb,
  created_at timestamptz DEFAULT now() NOT NULL,
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_fraud_alerts_status ON public.fraud_alerts(status);
CREATE INDEX IF NOT EXISTS idx_fraud_alerts_user ON public.fraud_alerts(user_id);

ALTER TABLE public.fraud_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "security_admins_can_manage_fraud" ON public.fraud_alerts
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('super_admin', 'security_admin', 'supervisor')
    )
  );

-- 4. mv_daily_metrics uchun oddiy jadval (view o'rniga tez orada update qilina oladigan aggregate jadval yaxshi, lekin logikaga qarab quramiz)
-- Mat View real vaqtda yangilanmasligi, DB ni band qilmasligi uchun "daily_metrics_summary" nomli jadval yaratamiz.
CREATE TABLE IF NOT EXISTS public.daily_metrics_summary (
  date date PRIMARY KEY,
  total_gmv numeric DEFAULT 0,
  platform_revenue numeric DEFAULT 0,
  new_orders int DEFAULT 0,
  active_users int DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

-- RLS
ALTER TABLE public.daily_metrics_summary ENABLE ROW LEVEL SECURITY;
CREATE POLICY "finance_admins_can_view_daily_metrics" ON public.daily_metrics_summary
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('super_admin', 'finance_admin', 'supervisor')
    )
  );


-- RPC for Dashboard Pulse and Stats
CREATE OR REPLACE FUNCTION public.get_superapp_dashboard_stats()
RETURNS json AS $$
DECLARE
  v_today date := current_date;
  v_total_gmv numeric := 0;
  v_revenue numeric := 0;
  v_orders int := 0;
  v_urgent_alerts int := 0;
  v_sys_status text := 'OK';
BEGIN
  -- Har bir profilni tekshirish (Admin/Finance va hk)
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid()
      AND role IN ('super_admin', 'supervisor', 'finance_admin', 'support', 'security_admin')
  ) THEN
    RAISE EXCEPTION 'Sizda bu amalni bajarish huquqi yo''q';
  END IF;

  -- 1. Bugungi GMV va Revenue (Faraz qilamizki, order itemlar yoki to'lovlardan)
  -- Agar "orders" jadvali bo'lsa
  -- Hozirgi kunda mavjud orders jadvalidan
  SELECT COALESCE(SUM(total_amount), 0), COUNT(*) 
  INTO v_total_gmv, v_orders
  FROM public.orders 
  WHERE created_at >= date_trunc('day', now());

  -- Revenue (Aytaylik 5% komissiya, yoki mavjud revenue jadvali)
  -- Hozir taxminan 5% GMV deb olamiz, realda seller hisob-kitoblaridan keladi
  v_revenue := v_total_gmv * 0.05;

  -- 2. Urgent Alerts
  SELECT COUNT(*) INTO v_urgent_alerts 
  FROM public.fraud_alerts WHERE status = 'pending' AND severity IN ('high', 'critical');

  -- 3. System Status
  SELECT COALESCE((SELECT status FROM public.system_health_logs ORDER BY timestamp DESC LIMIT 1), 'OK') INTO v_sys_status;

  RETURN json_build_object(
    'today_gmv', v_total_gmv,
    'today_revenue', v_revenue,
    'today_orders', v_orders,
    'urgent_alerts', v_urgent_alerts,
    'system_status', v_sys_status
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_superapp_dashboard_stats() TO authenticated;

COMMIT;
