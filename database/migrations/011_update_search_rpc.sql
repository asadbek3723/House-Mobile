-- ================================================================
-- 011: SEARCH RPC UPDATE — Stok ma'lumotlarini qo'shish
-- ================================================================

-- 1. search_content RPC ni yangilash (stock_count va in_stock ustunlarini qo'shish)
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
    rank real,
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
            p.views as views_count,
            p.created_at,
            ts_rank(to_tsvector('simple', p.title || ' ' || COALESCE(p.description, '')), plainto_tsquery('simple', p_query)) as rank,
            p.stock_count,
            p.in_stock
        FROM public.products p
        LEFT JOIN public.profiles pr ON pr.id = p.seller_id
        WHERE p.status = 'active'
          AND EXISTS (SELECT 1 FROM public.product_media pm WHERE pm.product_id = p.id AND pm.type = 'video')
          AND (p_type = 'all' OR p_type = 'reel')
          AND (p_query = '' OR to_tsvector('simple', p.title || ' ' || COALESCE(p.description, '')) @@ plainto_tsquery('simple', p_query))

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
            po.views as views_count,
            po.created_at,
            ts_rank(to_tsvector('simple', po.title || ' ' || po.content), plainto_tsquery('simple', p_query)) as rank,
            NULL::integer as stock_count,
            true as in_stock
        FROM public.public_posts po
        LEFT JOIN public.profiles pr ON pr.id = po.author_id
        WHERE (p_type = 'all' OR p_type = 'post')
          AND (p_query = '' OR to_tsvector('simple', po.title || ' ' || po.content) @@ plainto_tsquery('simple', p_query))
    )
    SELECT * FROM search_results
    ORDER BY 
        CASE 
            WHEN p_sort = 'views' THEN views_count::numeric
            WHEN p_sort = 'recent' THEN extract(epoch from created_at)
            ELSE rank
        END DESC
    LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.search_content(text, text, int, int, text) TO anon, authenticated;
