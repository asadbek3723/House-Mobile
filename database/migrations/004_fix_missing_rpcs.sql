-- =====================================================================
-- MIGRATION 004: Fix Missing RPCs (Nuclear Drop & Re-creation)
-- Iltimos, ushbu kodni Supabase SQL Editor'da to'liq nusxalab tushiring.
-- =====================================================================

-- 0. TEST FUNKSIYASI (Bog'lanishni tekshirish uchun)
DROP FUNCTION IF EXISTS public.test_rpc_connection();
CREATE OR REPLACE FUNCTION public.test_rpc_connection()
RETURNS text AS $$
BEGIN
    RETURN 'Supabase RPC is working!';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.test_rpc_connection() TO anon, authenticated;


-- 1. increment_content_views (Soddalashtirilgan va xavfsiz)
DROP FUNCTION IF EXISTS public.increment_content_views(uuid, text);
CREATE OR REPLACE FUNCTION public.increment_content_views(
    p_content_id uuid,
    p_content_type text
) RETURNS void AS $$
BEGIN
    -- Product yoki Reel bo'lsa products jadvalini yangilash
    IF p_content_type = 'product' OR p_content_type = 'reel' THEN
        UPDATE public.products
        SET views = COALESCE(views, 0) + 1
        WHERE id = p_content_id;
    
    -- Post bo'lsa va posts jadvali mavjud bo'lsa
    ELSIF p_content_type = 'post' THEN
        -- posts jadvali borligini tekshirish uchun catch block ishlatamiz
        BEGIN
            UPDATE public.posts
            SET views = COALESCE(views, 0) + 1
            WHERE id = p_content_id;
        EXCEPTION WHEN OTHERS THEN
            -- Agar posts jadvali bo'lmasa, public_posts ni tekshiramiz
            BEGIN
                UPDATE public.public_posts
                SET views = COALESCE(views, 0) + 1
                WHERE id = p_content_id;
            EXCEPTION WHEN OTHERS THEN
                -- Hech biri bo'lmasa silently ignore
            END;
        END;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.increment_content_views(uuid, text) TO anon, authenticated;


-- 2. get_personalized_reels (Parametrlarni majburiy qilish moslik uchun)
DROP FUNCTION IF EXISTS public.get_personalized_reels(uuid, int, int);
CREATE OR REPLACE FUNCTION public.get_personalized_reels(
    p_user_id uuid,
    p_limit integer,
    p_offset integer
) RETURNS TABLE (
    id uuid,
    relevance_score numeric
) AS $$
BEGIN
    IF p_user_id IS NULL THEN
        RETURN QUERY
        SELECT p.id, COALESCE(p.views, 0)::numeric
        FROM public.products p
        WHERE EXISTS (
            SELECT 1 FROM public.product_media pm
            WHERE pm.product_id = p.id AND pm.type = 'video'
        )
        ORDER BY p.views DESC, p.created_at DESC
        LIMIT p_limit OFFSET p_offset;
    ELSE
        RETURN QUERY
        SELECT
            p.id,
            COALESCE(
                (
                    SELECT SUM(ui.score)
                    FROM public.user_interests ui
                    WHERE ui.user_id = p_user_id
                      AND ui.category = p.category
                ), 0
            ) +
            CASE
                WHEN p.created_at > now() - interval '7 days' THEN 10
                WHEN p.created_at > now() - interval '30 days' THEN 5
                ELSE 0
            END +
            COALESCE(p.views, 0)::numeric * 0.001 AS score
        FROM public.products p
        WHERE EXISTS (
            SELECT 1 FROM public.product_media pm
            WHERE pm.product_id = p.id AND pm.type = 'video'
        )
        AND NOT EXISTS (
            SELECT 1 FROM public.view_history vh
            WHERE vh.user_id = p_user_id
              AND vh.content_id = p.id
              AND vh.created_at > now() - interval '7 days'
        )
        ORDER BY score DESC, p.created_at DESC
        LIMIT p_limit OFFSET p_offset;
    END IF;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.get_personalized_reels(uuid, integer, integer) TO anon, authenticated;


-- 3. get_comments_with_stats
DROP FUNCTION IF EXISTS public.get_comments_with_stats(uuid);
CREATE OR REPLACE FUNCTION public.get_comments_with_stats(
    p_post_id uuid
) RETURNS json AS $$
DECLARE
    v_user_id uuid;
    v_data json;
BEGIN
    v_user_id := auth.uid();
    
    -- Xatoliklardan qochish uchun subquery bilan yig'amiz
    SELECT json_agg(t) INTO v_data
    FROM (
        SELECT 
            c.id,
            c.post_id,
            c.content,
            c.created_at,
            c.parent_id,
            json_build_object(
                'id', pr.id,
                'full_name', pr.full_name,
                'avatar_url', pr.avatar_url,
                'role', pr.role
            ) as author_json,
            COALESCE((SELECT count(*)::int FROM public.public_post_comment_likes WHERE comment_id = c.id), 0) as likes_count,
            EXISTS (SELECT 1 FROM public.public_post_comment_likes WHERE comment_id = c.id AND user_id = v_user_id) as has_liked
        FROM public.public_post_comments c
        LEFT JOIN public.profiles pr ON pr.id = c.user_id
        WHERE c.post_id = p_post_id
        ORDER BY c.created_at DESC
    ) t;
    
    RETURN COALESCE(v_data, '[]'::json);
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.get_comments_with_stats(uuid) TO anon, authenticated;
