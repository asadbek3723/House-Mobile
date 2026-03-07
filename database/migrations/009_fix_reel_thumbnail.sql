-- =====================================================================
-- MIGRATION 009: Fix Reel Thumbnail in search_content RPC
-- Reellarda image bo'lmasa, video URL ni thumbnail sifatida qaytaradi
-- =====================================================================

-- Avval mavjud funksiyani o'chiramiz (return type o'zgardi)
DROP FUNCTION IF EXISTS public.search_content(text, text, int, int, text);

CREATE OR REPLACE FUNCTION public.search_content(
    p_query text,
    p_type text DEFAULT 'all',
    p_limit int DEFAULT 20,
    p_offset int DEFAULT 0,
    p_sort text DEFAULT 'relevance'
) RETURNS TABLE (
    id uuid,
    result_type text,
    title text,
    thumbnail text,
    video_url text,
    views_count bigint,
    author_name text,
    author_avatar text,
    created_at timestamptz,
    relevance_score real
) AS $$
DECLARE
    v_tsquery tsquery;
BEGIN
    BEGIN
        v_tsquery := plainto_tsquery('simple', p_query);
    EXCEPTION WHEN OTHERS THEN
        v_tsquery := to_tsquery('simple', quote_literal(p_query));
    END;

    RETURN QUERY
    SELECT * FROM (
        -- Posts
        SELECT
            po.id,
            'post'::text AS result_type,
            po.title,
            COALESCE(po.thumbnail_url,
                (SELECT pm.url FROM public.post_media pm
                 WHERE pm.post_id = po.id AND pm.type = 'image' LIMIT 1),
                po.media_url
            ) AS thumbnail,
            po.media_url AS video_url,
            COALESCE(po.views, 0)::bigint AS views_count,
            pr.full_name AS author_name,
            pr.avatar_url AS author_avatar,
            po.created_at,
            CASE
                WHEN p_query != '' THEN
                    COALESCE(ts_rank(to_tsvector('simple', COALESCE(po.title,'') || ' ' || COALESCE(po.content,'')), v_tsquery), 0)::real
                ELSE 0::real
            END AS relevance_score
        FROM public.public_posts po
        LEFT JOIN public.profiles pr ON pr.id = po.author_id
        WHERE
            (p_type = 'all' OR p_type = 'post')
            AND (
                p_query = '' OR
                po.title ILIKE '%' || p_query || '%' OR
                po.content ILIKE '%' || p_query || '%'
            )

        UNION ALL

        -- Reels (products with video)
        SELECT
            p.id,
            'reel'::text AS result_type,
            p.title,
            -- thumbnail: birinchi image yoki video URL
            COALESCE(
                (SELECT pm_img.url FROM public.product_media pm_img
                 WHERE pm_img.product_id = p.id AND pm_img.type = 'image' LIMIT 1),
                (SELECT pm_vid.url FROM public.product_media pm_vid
                 WHERE pm_vid.product_id = p.id AND pm_vid.type = 'video' LIMIT 1)
            ) AS thumbnail,
            (SELECT pm_vid.url FROM public.product_media pm_vid
             WHERE pm_vid.product_id = p.id AND pm_vid.type = 'video' LIMIT 1) AS video_url,
            COALESCE(p.views, 0)::bigint AS views_count,
            pr.full_name AS author_name,
            pr.avatar_url AS author_avatar,
            p.created_at,
            CASE
                WHEN p_query != '' THEN
                    COALESCE(ts_rank(to_tsvector('simple', COALESCE(p.title,'') || ' ' || COALESCE(p.description,'')), v_tsquery), 0)::real
                ELSE 0::real
            END AS relevance_score
        FROM public.products p
        LEFT JOIN public.profiles pr ON pr.id = p.seller_id
        WHERE
            p.status = 'active'
            AND (p_type = 'all' OR p_type = 'reel')
            AND EXISTS (
                SELECT 1 FROM public.product_media pm
                WHERE pm.product_id = p.id AND pm.type = 'video'
            )
            AND (
                p_query = '' OR
                p.title ILIKE '%' || p_query || '%' OR
                p.description ILIKE '%' || p_query || '%'
            )
    ) AS combined_results
    ORDER BY
        CASE p_sort
            WHEN 'views' THEN views_count::real
            WHEN 'relevance' THEN relevance_score
            ELSE relevance_score
        END DESC,
        CASE p_sort WHEN 'recent' THEN created_at ELSE NULL END DESC,
        created_at DESC
    LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.search_content(text, text, int, int, text) TO anon, authenticated;
