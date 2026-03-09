-- =====================================================================
-- MIGRATION 018: Harajatlar (Expenses) — AI Logs + Service Config
-- =====================================================================

-- ── 1. ai_usage_logs — har bir AI so'rov uchun log ────────────

CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
    id            uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id       uuid        REFERENCES public.profiles(id) ON DELETE SET NULL,
    session_id    text,
    model         text        NOT NULL,           -- 'gpt-4o-mini' | 'gpt-4o'
    intent        text,                            -- 'recommendation' | 'comparison' ...
    input_tokens  int         NOT NULL DEFAULT 0,
    output_tokens int         NOT NULL DEFAULT 0,
    total_tokens  int         NOT NULL DEFAULT 0,
    cost_usd      numeric(10,6) DEFAULT 0,         -- estimated dollar cost
    latency_ms    int,                             -- response time ms
    created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_logs_user      ON public.ai_usage_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_logs_created   ON public.ai_usage_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_logs_model     ON public.ai_usage_logs(model);
CREATE INDEX IF NOT EXISTS idx_ai_logs_intent    ON public.ai_usage_logs(intent);

ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;

-- Faqat super_admin ko'ra oladi
CREATE POLICY "admins can view ai logs"
    ON public.ai_usage_logs FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'super_admin'
        )
    );

-- Service role (backend) yoza oladi
CREATE POLICY "service role can insert ai logs"
    ON public.ai_usage_logs FOR INSERT
    WITH CHECK (true);

GRANT INSERT ON public.ai_usage_logs TO service_role;
GRANT SELECT ON public.ai_usage_logs TO authenticated;

-- ── 2. platform_expense_config — admin qo'lda kiritadi ────────

CREATE TABLE IF NOT EXISTS public.platform_expense_config (
    id                   uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    service_name         text        NOT NULL,   -- 'OpenAI', 'Supabase', 'Tavily', 'Domain', 'Server'
    service_type         text        NOT NULL    -- 'ai' | 'hosting' | 'database' | 'search' | 'other'
                                     CHECK (service_type IN ('ai', 'hosting', 'database', 'search', 'other')),
    monthly_cost_usd     numeric(10,2),          -- oylik taxminiy narx
    last_paid_at         timestamptz,            -- ohirgi to'lov sanasi
    last_paid_amount_usd numeric(10,2),          -- ohirgi to'lov miqdori
    balance_remaining    numeric(10,2),          -- qolgan balans
    balance_currency     text        DEFAULT 'USD',
    expiry_date          date,                   -- domain/hosting tugash sanasi
    notes                text,
    is_active            boolean     DEFAULT true,
    updated_at           timestamptz DEFAULT now(),
    updated_by           uuid        REFERENCES public.profiles(id) ON DELETE SET NULL
);

ALTER TABLE public.platform_expense_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins can manage expense config"
    ON public.platform_expense_config FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'super_admin'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'super_admin'
        )
    );

-- Default xizmatlar
INSERT INTO public.platform_expense_config (service_name, service_type, monthly_cost_usd, notes)
VALUES
    ('OpenAI',   'ai',       50.00,  'GPT-4o-mini va GPT-4o modellari, embeddings'),
    ('Supabase', 'database', 25.00,  'PostgreSQL, Auth, Storage, Realtime'),
    ('Tavily',   'search',   20.00,  'RAG uchun web qidiruv API'),
    ('Domain',   'hosting',  15.00,  'housemobile.uz domenni yillik'),
    ('Server',   'hosting',  80.00,  'VPS / Cloud server (house-ai backend)')
ON CONFLICT DO NOTHING;

-- ── 3. RPC: Oylik AI sarfi (grafik uchun) ─────────────────────

CREATE OR REPLACE FUNCTION public.get_ai_usage_monthly(
    p_months integer DEFAULT 6
)
RETURNS TABLE (
    month          text,
    total_tokens   bigint,
    total_cost_usd numeric,
    request_count  bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT
        to_char(date_trunc('month', created_at), 'YYYY-MM') AS month,
        SUM(total_tokens)::bigint                           AS total_tokens,
        ROUND(SUM(cost_usd), 4)                            AS total_cost_usd,
        COUNT(*)::bigint                                    AS request_count
    FROM public.ai_usage_logs
    WHERE created_at >= date_trunc('month', now()) - ((p_months - 1) * INTERVAL '1 month')
    GROUP BY date_trunc('month', created_at)
    ORDER BY date_trunc('month', created_at);
$$;

GRANT EXECUTE ON FUNCTION public.get_ai_usage_monthly(integer) TO authenticated;

-- ── 4. RPC: Top AI foydalanuvchilar ───────────────────────────

CREATE OR REPLACE FUNCTION public.get_top_ai_users(
    p_limit integer DEFAULT 10,
    p_days  integer DEFAULT 30
)
RETURNS TABLE (
    user_id       uuid,
    full_name     text,
    avatar_url    text,
    total_tokens  bigint,
    total_cost_usd numeric,
    request_count bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT
        l.user_id,
        p.full_name,
        p.avatar_url,
        SUM(l.total_tokens)::bigint  AS total_tokens,
        ROUND(SUM(l.cost_usd), 4)   AS total_cost_usd,
        COUNT(*)::bigint             AS request_count
    FROM public.ai_usage_logs l
    LEFT JOIN public.profiles p ON p.id = l.user_id
    WHERE l.created_at >= now() - (p_days * INTERVAL '1 day')
      AND l.user_id IS NOT NULL
    GROUP BY l.user_id, p.full_name, p.avatar_url
    ORDER BY SUM(l.total_tokens) DESC
    LIMIT p_limit;
$$;

GRANT EXECUTE ON FUNCTION public.get_top_ai_users(integer, integer) TO authenticated;

-- ── 5. RPC: Intent bo'yicha sarflar ───────────────────────────

CREATE OR REPLACE FUNCTION public.get_ai_usage_by_intent(
    p_days integer DEFAULT 30
)
RETURNS TABLE (
    intent        text,
    total_tokens  bigint,
    total_cost_usd numeric,
    request_count bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT
        COALESCE(intent, 'unknown')  AS intent,
        SUM(total_tokens)::bigint    AS total_tokens,
        ROUND(SUM(cost_usd), 4)     AS total_cost_usd,
        COUNT(*)::bigint             AS request_count
    FROM public.ai_usage_logs
    WHERE created_at >= now() - (p_days * INTERVAL '1 day')
    GROUP BY intent
    ORDER BY SUM(total_tokens) DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_ai_usage_by_intent(integer) TO authenticated;

-- ── 6. RPC: Referal xarajat umumiy statistika ─────────────────

CREATE OR REPLACE FUNCTION public.get_referral_expense_summary()
RETURNS json
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT json_build_object(
        'total_earned',    COALESCE((SELECT SUM(total_earned)          FROM public.affiliate_balances), 0),
        'total_spent',     COALESCE((SELECT SUM(total_spent)           FROM public.affiliate_balances), 0),
        'total_pending',   COALESCE((SELECT SUM(commission_amount)     FROM public.commission_transactions WHERE status = 'pending'), 0),
        'total_paid',      COALESCE((SELECT SUM(commission_amount)     FROM public.commission_transactions WHERE status = 'completed'), 0),
        'total_referrals', COALESCE((SELECT COUNT(*)                   FROM public.referrals), 0),
        'active_referrals',COALESCE((SELECT COUNT(*)                   FROM public.referrals WHERE status = 'active'), 0),
        'pending_payouts', COALESCE((SELECT SUM(amount)                FROM public.blogger_payout_requests WHERE status = 'pending'), 0),
        'paid_payouts',    COALESCE((SELECT SUM(amount)                FROM public.blogger_payout_requests WHERE status = 'paid'), 0)
    );
$$;

GRANT EXECUTE ON FUNCTION public.get_referral_expense_summary() TO authenticated;

-- ── 7. RPC: Oylik referal komissiyalari (grafik) ───────────────

CREATE OR REPLACE FUNCTION public.get_referral_commissions_monthly(
    p_months integer DEFAULT 6
)
RETURNS TABLE (
    month            text,
    total_commission numeric,
    request_count    bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT
        to_char(date_trunc('month', created_at), 'YYYY-MM') AS month,
        ROUND(SUM(commission_amount), 0)                     AS total_commission,
        COUNT(*)::bigint                                     AS request_count
    FROM public.commission_transactions
    WHERE created_at >= date_trunc('month', now()) - ((p_months - 1) * INTERVAL '1 month')
    GROUP BY date_trunc('month', created_at)
    ORDER BY date_trunc('month', created_at);
$$;

GRANT EXECUTE ON FUNCTION public.get_referral_commissions_monthly(integer) TO authenticated;
