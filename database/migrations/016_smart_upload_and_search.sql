-- =====================================================================
-- MIGRATION 016: Smart Upload & Advanced Search
-- Yangi upload maydonlari + FTS fix (russian→simple) + kengaytirilgan filtrlar
-- =====================================================================

-- ─────────────────────────────────────────────
-- P1: PRODUCTS — YANGI MAYDONLAR
-- ─────────────────────────────────────────────

ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS location       text,               -- Uzbekiston shahri
    ADD COLUMN IF NOT EXISTS warranty       text,               -- Kafolat: "12 oy", "6 oy", "yo'q"
    ADD COLUMN IF NOT EXISTS delivery_available boolean DEFAULT false,
    ADD COLUMN IF NOT EXISTS delivery_price numeric  DEFAULT 0,
    ADD COLUMN IF NOT EXISTS price_min      numeric,            -- Narx oraligi (pastki)
    ADD COLUMN IF NOT EXISTS price_max      numeric,            -- Narx oraligi (yuqori)
    ADD COLUMN IF NOT EXISTS specs          jsonb    DEFAULT '{}'; -- {"Xotira":"128GB","Rang":"Qora"}

-- Indexlar
CREATE INDEX IF NOT EXISTS idx_products_location
    ON public.products(location) WHERE location IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_products_brand
    ON public.products(brand)    WHERE brand IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_products_delivery
    ON public.products(delivery_available) WHERE delivery_available = true;

-- ─────────────────────────────────────────────
-- P2: FTS FIX — 'russian' → 'simple'
-- O'zbek va rus tillarini ham qo'llab-quvvatlaydi,
-- simple config harflarni stem qilmaydi = to'g'ri ishlaydi
-- ─────────────────────────────────────────────

-- Products search_vector trigger ni yangilash
CREATE OR REPLACE FUNCTION public.update_product_search_vector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector := to_tsvector('simple',
        coalesce(NEW.title, '')       || ' ' ||
        coalesce(NEW.description, '') || ' ' ||
        coalesce(NEW.category, '')    || ' ' ||
        coalesce(NEW.brand, '')       || ' ' ||
        coalesce(NEW.location, '')    || ' ' ||
        coalesce(array_to_string(NEW.tags, ' '), '')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_product_search_vector ON public.products;
CREATE TRIGGER trg_product_search_vector
    BEFORE INSERT OR UPDATE ON public.products
    FOR EACH ROW EXECUTE FUNCTION public.update_product_search_vector();

-- Mavjud mahsulotlar search_vector ni qayta hisoblash
UPDATE public.products
SET search_vector = to_tsvector('simple',
    coalesce(title, '')       || ' ' ||
    coalesce(description, '') || ' ' ||
    coalesce(category, '')    || ' ' ||
    coalesce(brand, '')       || ' ' ||
    coalesce(location, '')    || ' ' ||
    coalesce(array_to_string(tags, ' '), '')
);

-- ─────────────────────────────────────────────
-- P3: KENGAYTIRILGAN MAHSULOT QIDIRISH RPC
-- brand, condition, location, delivery filtrlar bilan
-- ─────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.search_products_advanced(text, text, text[], text[], text, numeric, numeric, boolean, text, int, int);

CREATE OR REPLACE FUNCTION public.search_products_advanced(
    p_query         text        DEFAULT '',
    p_category      text        DEFAULT NULL,
    p_brands        text[]      DEFAULT NULL,   -- ['Apple', 'Samsung']
    p_conditions    text[]      DEFAULT NULL,   -- ['new', 'used_excellent']
    p_location      text        DEFAULT NULL,
    p_min_price     numeric     DEFAULT NULL,
    p_max_price     numeric     DEFAULT NULL,
    p_delivery_only boolean     DEFAULT false,
    p_sort          text        DEFAULT 'newest', -- 'newest'|'price_asc'|'price_desc'|'popular'|'relevant'
    p_limit         int         DEFAULT 20,
    p_offset        int         DEFAULT 0
) RETURNS TABLE (
    id              uuid,
    title           text,
    description     text,
    price           numeric,
    price_min       numeric,
    price_max       numeric,
    currency        text,
    category        text,
    brand           text,
    condition       text,
    location        text,
    in_stock        boolean,
    stock_count     integer,
    delivery_available boolean,
    delivery_price  numeric,
    warranty        text,
    tags            text[],
    specs           jsonb,
    views           integer,
    seller_id       uuid,
    created_at      timestamptz,
    thumbnail_url   text,
    video_url       text,
    relevance_score real,
    total_count     bigint
) AS $$
DECLARE
    v_tsquery tsquery;
    v_has_query boolean;
BEGIN
    v_has_query := p_query IS NOT NULL AND trim(p_query) != '';

    IF v_has_query THEN
        BEGIN
            v_tsquery := plainto_tsquery('simple', p_query);
        EXCEPTION WHEN OTHERS THEN
            v_tsquery := NULL;
            v_has_query := false;
        END;
    END IF;

    RETURN QUERY
    WITH filtered AS (
        SELECT
            p.*,
            (SELECT pm.url
             FROM public.product_media pm
             WHERE pm.product_id = p.id AND pm.type = 'image'
             ORDER BY pm.order_index ASC NULLS LAST
             LIMIT 1) AS _thumbnail,

            (SELECT pm.url
             FROM public.product_media pm
             WHERE pm.product_id = p.id AND pm.type = 'video'
             LIMIT 1) AS _video,

            CASE
                WHEN v_has_query AND p.search_vector IS NOT NULL AND v_tsquery IS NOT NULL
                THEN ts_rank(p.search_vector, v_tsquery)
                ELSE 0
            END::real AS _rank,

            COUNT(*) OVER() AS _total
        FROM public.products p
        WHERE
            p.status = 'active'
            -- Matn qidiruv
            AND (
                NOT v_has_query
                OR p.search_vector @@ v_tsquery
                OR p.title ILIKE '%' || p_query || '%'
                OR p.brand ILIKE '%' || p_query || '%'
            )
            -- Kategoriya
            AND (p_category IS NULL OR p.category = p_category)
            -- Brand (bir nechta)
            AND (p_brands IS NULL OR p.brand ILIKE ANY(
                SELECT '%' || unnest(p_brands) || '%'
            ))
            -- Holat
            AND (p_conditions IS NULL OR p.condition = ANY(p_conditions))
            -- Shahar
            AND (p_location IS NULL OR p.location ILIKE '%' || p_location || '%')
            -- Narx filtri (price_min/price_max ni ham hisobga olish)
            AND (p_min_price IS NULL OR COALESCE(p.price_min, p.price) >= p_min_price)
            AND (p_max_price IS NULL OR COALESCE(p.price_max, p.price) <= p_max_price)
            -- Yetkazib berish
            AND (NOT p_delivery_only OR p.delivery_available = true)
    )
    SELECT
        f.id,
        f.title,
        f.description,
        f.price,
        f.price_min,
        f.price_max,
        f.currency,
        f.category,
        f.brand,
        f.condition,
        f.location,
        f.in_stock,
        f.stock_count,
        f.delivery_available,
        f.delivery_price,
        f.warranty,
        f.tags,
        f.specs,
        f.views,
        f.seller_id,
        f.created_at,
        f._thumbnail AS thumbnail_url,
        f._video     AS video_url,
        f._rank      AS relevance_score,
        f._total     AS total_count
    FROM filtered f
    ORDER BY
        CASE p_sort
            WHEN 'relevant'   THEN f._rank
            WHEN 'popular'    THEN COALESCE(f.views, 0)::real
            WHEN 'price_asc'  THEN COALESCE(f.price_min, f.price)::real
            ELSE 0
        END DESC,
        CASE p_sort
            WHEN 'price_desc' THEN COALESCE(f.price_max, f.price)
            ELSE NULL
        END DESC NULLS LAST,
        CASE p_sort
            WHEN 'newest' THEN f.created_at
            ELSE NULL
        END DESC NULLS LAST,
        f.created_at DESC
    LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.search_products_advanced(
    text, text, text[], text[], text, numeric, numeric, boolean, text, int, int
) TO anon, authenticated;

-- ─────────────────────────────────────────────
-- P4: SEARCH CONTENT RPC YANGILASH
-- brand/tags/condition ni qidiruvga qo'shish
-- ─────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.search_content(text, text, int, int, text);

CREATE OR REPLACE FUNCTION public.search_content(
    p_query text,
    p_type  text DEFAULT 'all',
    p_limit int  DEFAULT 30,
    p_offset int DEFAULT 0,
    p_sort  text DEFAULT 'relevance'
) RETURNS TABLE (
    id           uuid,
    result_type  text,
    title        text,
    thumbnail    text,
    video_url    text,
    author_name  text,
    author_avatar text,
    views_count  bigint,
    created_at   timestamptz,
    rank         real,
    stock_count  integer,
    in_stock     boolean
) AS $$
BEGIN
    RETURN QUERY
    WITH search_results AS (
        -- Reels (video bo'lgan mahsulotlar)
        SELECT
            p.id,
            'reel'::text AS result_type,
            p.title,
            (SELECT pm.thumbnail_url
             FROM public.product_media pm
             WHERE pm.product_id = p.id AND pm.type = 'video'
             LIMIT 1) AS thumbnail,
            (SELECT pm.url
             FROM public.product_media pm
             WHERE pm.product_id = p.id AND pm.type = 'video'
             LIMIT 1) AS video_url,
            pr.full_name  AS author_name,
            pr.avatar_url AS author_avatar,
            p.views       AS views_count,
            p.created_at,
            ts_rank(
                to_tsvector('simple', p.title || ' ' || COALESCE(p.description,'') || ' ' || COALESCE(p.brand,'')),
                plainto_tsquery('simple', p_query)
            ) AS rank,
            p.stock_count,
            p.in_stock
        FROM public.products p
        LEFT JOIN public.profiles pr ON pr.id = p.seller_id
        WHERE p.status = 'active'
          AND EXISTS (
              SELECT 1 FROM public.product_media pm
              WHERE pm.product_id = p.id AND pm.type = 'video'
          )
          AND (p_type = 'all' OR p_type = 'reel')
          AND (
              p_query = ''
              OR to_tsvector('simple', p.title || ' ' || COALESCE(p.description,'') || ' ' || COALESCE(p.brand,''))
                 @@ plainto_tsquery('simple', p_query)
              OR p.title ILIKE '%' || p_query || '%'
          )

        UNION ALL

        -- Posts
        SELECT
            po.id,
            'post'::text AS result_type,
            po.title,
            po.thumbnail_url  AS thumbnail,
            po.media_url      AS video_url,
            pr.full_name      AS author_name,
            pr.avatar_url     AS author_avatar,
            po.views          AS views_count,
            po.created_at,
            ts_rank(
                to_tsvector('simple', po.title || ' ' || po.content),
                plainto_tsquery('simple', p_query)
            ) AS rank,
            NULL::integer AS stock_count,
            true          AS in_stock
        FROM public.public_posts po
        LEFT JOIN public.profiles pr ON pr.id = po.author_id
        WHERE (p_type = 'all' OR p_type = 'post')
          AND (
              p_query = ''
              OR to_tsvector('simple', po.title || ' ' || po.content)
                 @@ plainto_tsquery('simple', p_query)
              OR po.title ILIKE '%' || p_query || '%'
          )
    )
    SELECT * FROM search_results
    ORDER BY
        CASE
            WHEN p_sort = 'views'  THEN views_count::numeric
            WHEN p_sort = 'recent' THEN extract(epoch FROM created_at)
            ELSE rank
        END DESC
    LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.search_content(text, text, int, int, text) TO anon, authenticated;

-- ─────────────────────────────────────────────
-- P5: BRAND AUTOCOMPLETE RPC
-- ─────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_brands_by_category(
    p_category text DEFAULT NULL,
    p_limit    int  DEFAULT 30
) RETURNS TABLE(brand text, product_count bigint) AS $$
BEGIN
    RETURN QUERY
    SELECT
        p.brand,
        COUNT(*) AS product_count
    FROM public.products p
    WHERE p.brand IS NOT NULL
      AND p.status = 'active'
      AND (p_category IS NULL OR p.category = p_category)
    GROUP BY p.brand
    ORDER BY product_count DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.get_brands_by_category(text, int) TO anon, authenticated;

-- ─────────────────────────────────────────────
-- P6: LOCATION (SHAHARLAR) ROYHATI
-- ─────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_active_locations(p_limit int DEFAULT 20)
RETURNS TABLE(location text, product_count bigint) AS $$
BEGIN
    RETURN QUERY
    SELECT
        p.location,
        COUNT(*) AS product_count
    FROM public.products p
    WHERE p.location IS NOT NULL
      AND p.status = 'active'
    GROUP BY p.location
    ORDER BY product_count DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.get_active_locations(int) TO anon, authenticated;
