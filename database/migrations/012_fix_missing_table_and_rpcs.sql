-- =====================================================================
-- MIGRATION 012: Fix Missing Table and RPC Conflicts
-- 1. Create role_applications table (fixes 404)
-- 2. Update search_content RPC (fixes 400 & rank conflict)
-- 3. Update supervisor stats (fixes 400)
-- =====================================================================

-- 1. role_applications jadvalini yaratish
CREATE TABLE IF NOT EXISTS public.role_applications (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    type text NOT NULL CHECK (type IN ('seller', 'blogger')),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    full_name text NOT NULL,
    phone text NOT NULL,
    email text,
    telegram text,
    instagram text,
    business_name text,
    business_description text,
    content_theme text,
    audience_size text,
    reason text,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

-- Indexlar
CREATE INDEX IF NOT EXISTS idx_role_apps_user ON public.role_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_role_apps_status ON public.role_applications(status);

-- RLS
ALTER TABLE public.role_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own applications"
    ON public.role_applications FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own applications"
    ON public.role_applications FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins and Supervisors can view all applications"
    ON public.role_applications FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role IN ('super_admin', 'supervisor')
        )
    );

CREATE POLICY "Admins and Supervisors can update applications"
    ON public.role_applications FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role IN ('super_admin', 'supervisor')
        )
    );

-- 2. search_content RPC ni to'g'irlash
DROP FUNCTION IF EXISTS public.search_content(text, text, int, int, text);
CREATE OR REPLACE FUNCTION public.search_content(
    p_query text,
    p_type text DEFAULT 'all',
    p_limit int DEFAULT 30,
    p_offset int DEFAULT 0,
    p_sort text DEFAULT 'relevance'
) RETURNS TABLE (
    id uuid,
    result_type text,
    title text,
    thumbnail text,
    video_url text,
    author_name text,
    author_avatar text,
    views_count bigint,
    created_at timestamptz,
    relevance_rank real,  -- rank nomini relevance_rank ga o'zgartirdik
    stock_count integer,
    in_stock boolean
) AS $$
BEGIN
    RETURN QUERY
    WITH search_results AS (
        -- Reels (from products with video media)
        SELECT 
            p.id,
            'reel'::text as result_type,
            p.title,
            (SELECT pm.thumbnail_url FROM public.product_media pm WHERE pm.product_id = p.id AND pm.type = 'video' LIMIT 1) as thumbnail,
            (SELECT pm.url FROM public.product_media pm WHERE pm.product_id = p.id AND pm.type = 'video' LIMIT 1) as video_url,
            pr.full_name as author_name,
            pr.avatar_url as author_avatar,
            COALESCE(p.views, 0)::bigint as views_count,
            p.created_at,
            ts_rank(to_tsvector('simple', COALESCE(p.title, '') || ' ' || COALESCE(p.description, '')), plainto_tsquery('simple', p_query)) as relevance_rank,
            p.stock_count,
            p.in_stock
        FROM public.products p
        LEFT JOIN public.profiles pr ON pr.id = p.seller_id
        WHERE p.status = 'active'
          AND EXISTS (SELECT 1 FROM public.product_media pm WHERE pm.product_id = p.id AND pm.type = 'video')
          AND (p_type = 'all' OR p_type = 'reel')
          AND (p_query = '' OR to_tsvector('simple', COALESCE(p.title, '') || ' ' || COALESCE(p.description, '')) @@ plainto_tsquery('simple', p_query))

        UNION ALL

        -- Posts
        SELECT 
            po.id,
            'post'::text as result_type,
            po.title,
            po.thumbnail_url as thumbnail,
            po.media_url as video_url,
            pr.full_name as author_name,
            pr.avatar_url as author_avatar,
            COALESCE(po.views, 0)::bigint as views_count,
            po.created_at,
            ts_rank(to_tsvector('simple', COALESCE(po.title, '') || ' ' || COALESCE(po.content, '')), plainto_tsquery('simple', p_query)) as relevance_rank,
            NULL::integer as stock_count,
            true as in_stock
        FROM public.public_posts po
        LEFT JOIN public.profiles pr ON pr.id = po.author_id
        WHERE (p_type = 'all' OR p_type = 'post')
          AND (p_query = '' OR to_tsvector('simple', COALESCE(po.title, '') || ' ' || COALESCE(po.content, '')) @@ plainto_tsquery('simple', p_query))
    )
    SELECT * FROM search_results
    ORDER BY 
        CASE 
            WHEN p_sort = 'views' THEN views_count::numeric
            WHEN p_sort = 'recent' THEN extract(epoch from created_at)
            ELSE relevance_rank
        END DESC
    LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.search_content(text, text, int, int, text) TO anon, authenticated;

-- 3. get_supervisor_dashboard_stats ni yangilangan jadval bilan to'g'irlash
CREATE OR REPLACE FUNCTION public.get_supervisor_dashboard_stats()
RETURNS json AS $$
DECLARE
  v_today_start timestamptz := date_trunc('day', now());
  v_week_start timestamptz := date_trunc('week', now());
BEGIN
  -- Supervisor yoki admin ekanligini tekshirish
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
      'total_products', (SELECT count(*) FROM public.products)
    )
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_supervisor_dashboard_stats() TO authenticated;
