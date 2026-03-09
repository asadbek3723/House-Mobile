-- ============================================================
-- Migration 017: AI Improvements
-- Price alerts + AI product view history
-- ============================================================

-- ── 1. Price Alerts ─────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.price_alerts (
    id          uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id     uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    product_id  uuid        NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    target_price numeric    NOT NULL CHECK (target_price > 0),
    currency    text        NOT NULL DEFAULT 'UZS',
    is_active   boolean     NOT NULL DEFAULT true,
    notified_at timestamptz,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, product_id)
);

-- RLS: users manage only their own alerts
ALTER TABLE public.price_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users see own alerts"
    ON public.price_alerts FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users insert own alerts"
    ON public.price_alerts FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own alerts"
    ON public.price_alerts FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users delete own alerts"
    ON public.price_alerts FOR DELETE
    USING (auth.uid() = user_id);

-- Index for fast product price check
CREATE INDEX IF NOT EXISTS idx_price_alerts_product
    ON public.price_alerts (product_id, is_active, target_price);

-- ── 2. AI Product View History ───────────────────────────────

CREATE TABLE IF NOT EXISTS public.ai_product_views (
    id          uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id     uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    product_id  uuid        NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    session_id  text,
    viewed_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, product_id)
);

-- RLS
ALTER TABLE public.ai_product_views ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users see own views"
    ON public.ai_product_views FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users insert own views"
    ON public.ai_product_views FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Update viewed_at on conflict (upsert)
CREATE OR REPLACE FUNCTION public.upsert_ai_product_view(
    p_user_id    uuid,
    p_product_id uuid,
    p_session_id text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
    INSERT INTO public.ai_product_views (user_id, product_id, session_id, viewed_at)
    VALUES (p_user_id, p_product_id, p_session_id, now())
    ON CONFLICT (user_id, product_id)
    DO UPDATE SET viewed_at = now(), session_id = EXCLUDED.session_id;
END;
$$;

-- ── 3. RPC: get active price alerts for a product ───────────

CREATE OR REPLACE FUNCTION public.get_active_price_alerts(
    p_product_id uuid,
    p_current_price numeric
)
RETURNS TABLE (
    alert_id    uuid,
    user_id     uuid,
    target_price numeric,
    currency    text
)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT id, user_id, target_price, currency
    FROM public.price_alerts
    WHERE product_id    = p_product_id
      AND is_active     = true
      AND target_price  >= p_current_price
      AND notified_at   IS NULL;
$$;

-- ── 4. RPC: get user viewed categories (for personalization) ─

CREATE OR REPLACE FUNCTION public.get_user_viewed_categories(
    p_user_id uuid,
    p_limit   int DEFAULT 5
)
RETURNS TABLE (category text, cnt bigint)
LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT p.category, count(*) AS cnt
    FROM public.ai_product_views v
    JOIN public.products p ON p.id = v.product_id
    WHERE v.user_id = p_user_id
      AND p.category IS NOT NULL
    GROUP BY p.category
    ORDER BY cnt DESC
    LIMIT p_limit;
$$;

-- ── 5. Grant execute on RPCs ──────────────────────────────────

GRANT EXECUTE ON FUNCTION public.upsert_ai_product_view TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_active_price_alerts TO service_role;
GRANT EXECUTE ON FUNCTION public.get_user_viewed_categories TO authenticated, service_role;

-- ── 6. Ad Requests (from Advertising.tsx public form) ────────

CREATE TABLE IF NOT EXISTS public.ad_requests (
    id              uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
    company_name    text        NOT NULL,
    contact_name    text        NOT NULL,
    email           text        NOT NULL,
    phone           text,
    ad_type         text,
    budget          text,
    message         text,
    status          text        NOT NULL DEFAULT 'new'
                                CHECK (status IN ('new', 'contacted', 'closed')),
    created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ad_requests ENABLE ROW LEVEL SECURITY;

-- Anyone can submit a request (public form)
CREATE POLICY "Anyone can insert ad_requests"
    ON public.ad_requests FOR INSERT
    WITH CHECK (true);

-- Only admins and supervisors can view/manage
CREATE POLICY "Admins can manage ad_requests"
    ON public.ad_requests FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid()
              AND role IN ('super_admin', 'supervisor')
        )
    );

-- ── 7. Personalized Reels Algorithm (replace dummy with real) ─

DROP FUNCTION IF EXISTS public.get_personalized_reels(uuid, integer, integer);
CREATE OR REPLACE FUNCTION public.get_personalized_reels(
    p_user_id  uuid,
    p_limit    integer DEFAULT 50,
    p_offset   integer DEFAULT 0
)
RETURNS TABLE (id uuid, relevance_score numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    WITH
    -- Categories user has viewed (from reels/products)
    viewed_cats AS (
        SELECT p.category, count(*) AS cnt
        FROM   view_history vh
        JOIN   products p ON p.id = vh.content_id
        WHERE  p_user_id IS NOT NULL
          AND  vh.user_id    = p_user_id
          AND  vh.content_type IN ('product', 'reel')
          AND  p.category IS NOT NULL
        GROUP  BY p.category
    ),
    -- Categories from liked products
    liked_cats AS (
        SELECT p.category, count(*) AS cnt
        FROM   product_likes pl
        JOIN   products p ON p.id = pl.product_id
        WHERE  p_user_id IS NOT NULL
          AND  pl.user_id = p_user_id
          AND  p.category IS NOT NULL
        GROUP  BY p.category
    ),
    -- Sellers the user follows
    followed_sellers AS (
        SELECT following_id AS seller_id
        FROM   follows
        WHERE  p_user_id IS NOT NULL
          AND  follower_id = p_user_id
    ),
    -- Videos the user already watched (small penalty)
    watched AS (
        SELECT content_id AS product_id
        FROM   view_history
        WHERE  p_user_id IS NOT NULL
          AND  user_id     = p_user_id
          AND  content_type = 'reel'
    ),
    scored AS (
        SELECT
            p.id,
            (
                -- Category match from view history (max +6)
                COALESCE((SELECT LEAST(vc.cnt, 2) * 3 FROM viewed_cats vc WHERE vc.category = p.category), 0)
                -- Category match from likes (max +4)
                + COALESCE((SELECT LEAST(lc.cnt, 2) * 2 FROM liked_cats lc WHERE lc.category = p.category), 0)
                -- Seller is followed (+5)
                + CASE WHEN EXISTS (SELECT 1 FROM followed_sellers fs WHERE fs.seller_id = p.seller_id) THEN 5 ELSE 0 END
                -- Not yet watched bonus (+3), already watched penalty (-1)
                + CASE WHEN NOT EXISTS (SELECT 1 FROM watched w WHERE w.product_id = p.id) THEN 3 ELSE -1 END
                -- Popularity score (views / 1000, capped at 5)
                + LEAST(COALESCE(p.views, 0)::numeric / 1000.0, 5.0)
                -- Recency bonus: newer = higher (up to +3 for content < 7 days old)
                + GREATEST(0, 3.0 - EXTRACT(EPOCH FROM (now() - p.created_at)) / 86400.0 * 0.43)
            )::numeric AS score
        FROM products p
        WHERE p.status = 'active'
          AND EXISTS (
              SELECT 1 FROM product_media pm
              WHERE  pm.product_id = p.id AND pm.type = 'video'
          )
    )
    SELECT s.id, s.score AS relevance_score
    FROM   scored s
    -- Small random jitter at same score so feed varies
    ORDER  BY s.score DESC, random()
    LIMIT  p_limit OFFSET p_offset;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_personalized_reels(uuid, integer, integer) TO anon, authenticated;

-- ── 8. Personalized Posts Feed Algorithm ─────────────────────

CREATE OR REPLACE FUNCTION public.get_personalized_posts(
    p_user_id  uuid,
    p_limit    integer DEFAULT 40,
    p_offset   integer DEFAULT 0
)
RETURNS TABLE (
    id              uuid,
    relevance_score numeric
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    WITH
    -- Categories of posts the user has liked
    liked_post_cats AS (
        SELECT pp.category, count(*) AS cnt
        FROM   public_post_likes pl
        JOIN   posts pp ON pp.id = pl.post_id
        WHERE  p_user_id IS NOT NULL
          AND  pl.user_id  = p_user_id
          AND  pp.category IS NOT NULL
        GROUP  BY pp.category
    ),
    -- Categories of posts the user has saved
    saved_post_cats AS (
        SELECT pp.category, count(*) AS cnt
        FROM   public_post_saved ps
        JOIN   posts pp ON pp.id = ps.post_id
        WHERE  p_user_id IS NOT NULL
          AND  ps.user_id  = p_user_id
          AND  pp.category IS NOT NULL
        GROUP  BY pp.category
    ),
    -- Authors the user follows
    followed_authors AS (
        SELECT following_id AS author_id
        FROM   follows
        WHERE  p_user_id IS NOT NULL
          AND  follower_id = p_user_id
    ),
    scored AS (
        SELECT
            p.id,
            (
                -- Category liked before (max +6)
                COALESCE((SELECT LEAST(lc.cnt, 3) * 2 FROM liked_post_cats lc WHERE lc.category = p.category), 0)
                -- Category saved before (max +4)
                + COALESCE((SELECT LEAST(sc.cnt, 2) * 2 FROM saved_post_cats sc WHERE sc.category = p.category), 0)
                -- Author followed (+6)
                + CASE WHEN EXISTS (SELECT 1 FROM followed_authors fa WHERE fa.author_id = p.author_id) THEN 6 ELSE 0 END
                -- Popularity (views / 1000, capped at 5)
                + LEAST(COALESCE(p.views, 0)::numeric / 1000.0, 5.0)
                -- Recency: <1 day = +4, <3 days = +2, <7 days = +1
                + CASE
                    WHEN p.created_at > now() - interval '1 day'  THEN 4
                    WHEN p.created_at > now() - interval '3 days' THEN 2
                    WHEN p.created_at > now() - interval '7 days' THEN 1
                    ELSE 0
                  END
            )::numeric AS score
        FROM posts p
        WHERE p.id IS NOT NULL
    )
    SELECT s.id, s.score
    FROM   scored s
    ORDER  BY s.score DESC, random()
    LIMIT  p_limit OFFSET p_offset;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_personalized_posts(uuid, integer, integer) TO authenticated;
