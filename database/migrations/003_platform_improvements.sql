-- =====================================================================
-- MIGRATION 003: Platform Improvements
-- Views atomic fix + Performance indexes + Personalization + Upload + Search
-- =====================================================================

-- ─────────────────────────────────────────────
-- P1: ATOMIC VIEWS INCREMENT
-- ─────────────────────────────────────────────

CREATE OR REPLACE FUNCTION increment_content_views(
    p_content_id uuid,
    p_content_type text  -- 'post' | 'product' | 'reel'
) RETURNS void AS $$
BEGIN
    IF p_content_type = 'post' THEN
        UPDATE posts
        SET views = COALESCE(views, 0) + 1
        WHERE id = p_content_id;
    ELSE
        -- products va reels ikkalasi ham products jadvalida
        UPDATE products
        SET views = COALESCE(views, 0) + 1
        WHERE id = p_content_id;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION increment_content_views(uuid, text) TO anon, authenticated;

-- ─────────────────────────────────────────────
-- P2: PERFORMANCE INDEXES
-- ─────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_products_created
    ON products(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_posts_created
    ON posts(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_view_history_user_type
    ON view_history(user_id, content_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_likes_user_type
    ON likes(user_id, content_type);

-- product_media da video bo'lgan productlar tezroq topilishi uchun
CREATE INDEX IF NOT EXISTS idx_product_media_type
    ON product_media(product_id) WHERE type = 'video';

-- ─────────────────────────────────────────────
-- P3: PERSONALIZATION — USER INTERESTS
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS user_interests (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
    category text NOT NULL,
    score numeric DEFAULT 0,
    last_activity timestamptz DEFAULT now(),
    UNIQUE(user_id, category)
);

CREATE INDEX IF NOT EXISTS idx_user_interests_user
    ON user_interests(user_id, score DESC);

-- Trigger function: view_history → user_interests score yangilash
CREATE OR REPLACE FUNCTION update_user_interests_from_view()
RETURNS TRIGGER AS $$
BEGIN
    -- Faqat reel yoki product view uchun (category bo'lsa)
    IF NEW.content_type IN ('reel', 'product') THEN
        INSERT INTO user_interests(user_id, category, score, last_activity)
        SELECT NEW.user_id, p.category, 1, now()
        FROM products p
        WHERE p.id = NEW.content_id
          AND p.category IS NOT NULL
        ON CONFLICT(user_id, category)
        DO UPDATE SET
            score = user_interests.score + 1,
            last_activity = now();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_update_interests_on_view ON view_history;
CREATE TRIGGER trg_update_interests_on_view
    AFTER INSERT ON view_history
    FOR EACH ROW EXECUTE FUNCTION update_user_interests_from_view();

-- likes → user_interests (+3)
CREATE OR REPLACE FUNCTION update_user_interests_from_like()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.content_type IN ('reel', 'product') THEN
        INSERT INTO user_interests(user_id, category, score, last_activity)
        SELECT NEW.user_id, p.category, 3, now()
        FROM products p
        WHERE p.id = NEW.content_id
          AND p.category IS NOT NULL
        ON CONFLICT(user_id, category)
        DO UPDATE SET score = user_interests.score + 3, last_activity = now();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_update_interests_on_like ON likes;
CREATE TRIGGER trg_update_interests_on_like
    AFTER INSERT ON likes
    FOR EACH ROW EXECUTE FUNCTION update_user_interests_from_like();

-- Personalized Reels RPC
-- Reels = product_media da type='video' bo'lgan productlar
CREATE OR REPLACE FUNCTION get_personalized_reels(
    p_user_id uuid DEFAULT NULL,
    p_limit int DEFAULT 20,
    p_offset int DEFAULT 0
) RETURNS TABLE (
    id uuid,
    relevance_score numeric
) AS $$
BEGIN
    IF p_user_id IS NULL THEN
        -- Fallback: trending by views
        RETURN QUERY
        SELECT p.id, COALESCE(p.views, 0)::numeric AS relevance_score
        FROM products p
        WHERE EXISTS (
            SELECT 1 FROM product_media pm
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
                    FROM user_interests ui
                    WHERE ui.user_id = p_user_id
                      AND ui.category = p.category
                ), 0
            ) +
            -- Recency bonus
            CASE
                WHEN p.created_at > now() - interval '7 days' THEN 10
                WHEN p.created_at > now() - interval '30 days' THEN 5
                ELSE 0
            END +
            -- Engagement bonus
            COALESCE(p.views, 0)::numeric * 0.001 AS relevance_score
        FROM products p
        WHERE EXISTS (
            SELECT 1 FROM product_media pm
            WHERE pm.product_id = p.id AND pm.type = 'video'
        )
        AND NOT EXISTS (
            SELECT 1 FROM view_history vh
            WHERE vh.user_id = p_user_id
              AND vh.content_id = p.id
              AND vh.created_at > now() - interval '7 days'
        )
        ORDER BY relevance_score DESC, p.created_at DESC
        LIMIT p_limit OFFSET p_offset;
    END IF;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION get_personalized_reels(uuid, int, int) TO anon, authenticated;

-- Personalized Home Feed RPC
CREATE OR REPLACE FUNCTION get_personalized_feed(
    p_user_id uuid DEFAULT NULL,
    p_limit int DEFAULT 20,
    p_offset int DEFAULT 0
) RETURNS TABLE (
    id uuid,
    content_type text,
    relevance_score numeric
) AS $$
BEGIN
    IF p_user_id IS NULL THEN
        RETURN QUERY
        SELECT po.id, 'post'::text, 0::numeric
        FROM posts po
        ORDER BY po.created_at DESC
        LIMIT p_limit OFFSET p_offset;
    ELSE
        RETURN QUERY
        SELECT
            po.id,
            'post'::text,
            CASE WHEN EXISTS (
                SELECT 1 FROM follows f
                WHERE f.follower_id = p_user_id AND f.following_id = po.user_id
            ) THEN 20 ELSE 0 END +
            CASE
                WHEN po.created_at > now() - interval '1 day' THEN 15
                WHEN po.created_at > now() - interval '3 days' THEN 8
                WHEN po.created_at > now() - interval '7 days' THEN 3
                ELSE 0
            END +
            COALESCE(po.views, 0)::numeric * 0.002 AS relevance_score
        FROM posts po
        ORDER BY relevance_score DESC, po.created_at DESC
        LIMIT p_limit OFFSET p_offset;
    END IF;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION get_personalized_feed(uuid, int, int) TO anon, authenticated;

-- ─────────────────────────────────────────────
-- P4: SMART UPLOAD — PRODUCT FIELDS
-- ─────────────────────────────────────────────

ALTER TABLE products
    ADD COLUMN IF NOT EXISTS condition text DEFAULT 'new'
        CHECK (condition IN ('new', 'used_excellent', 'used_good', 'used_fair')),
    ADD COLUMN IF NOT EXISTS tags text[] DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_products_condition ON products(condition);
CREATE INDEX IF NOT EXISTS idx_products_tags ON products USING GIN(tags);

-- ─────────────────────────────────────────────
-- P5: SMART SEARCH — FULL TEXT SEARCH
-- ─────────────────────────────────────────────

-- Posts FTS
ALTER TABLE posts
    ADD COLUMN IF NOT EXISTS search_vector tsvector
        GENERATED ALWAYS AS (
            to_tsvector('russian',
                coalesce(title, '') || ' ' ||
                coalesce(content, '')
            )
        ) STORED;

CREATE INDEX IF NOT EXISTS idx_posts_fts ON posts USING GIN(search_vector);

-- Products FTS
ALTER TABLE products
    ADD COLUMN IF NOT EXISTS search_vector tsvector;

CREATE OR REPLACE FUNCTION update_product_search_vector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector := to_tsvector('russian',
        coalesce(NEW.title, '') || ' ' ||
        coalesce(NEW.description, '') || ' ' ||
        coalesce(NEW.category, '') || ' ' ||
        coalesce(array_to_string(NEW.tags, ' '), '')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_product_search_vector ON products;
CREATE TRIGGER trg_product_search_vector
    BEFORE INSERT OR UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION update_product_search_vector();

-- Mavjud productlar uchun search_vector to'ldirish
UPDATE products SET search_vector = to_tsvector('russian',
    coalesce(title, '') || ' ' ||
    coalesce(description, '') || ' ' ||
    coalesce(category, '')
) WHERE search_vector IS NULL;

CREATE INDEX IF NOT EXISTS idx_products_fts ON products USING GIN(search_vector);

-- Unified content search RPC
CREATE OR REPLACE FUNCTION search_content(
    p_query text,
    p_type text DEFAULT 'all',      -- 'all' | 'reel' | 'post'
    p_limit int DEFAULT 20,
    p_offset int DEFAULT 0,
    p_sort text DEFAULT 'relevance' -- 'relevance' | 'recent' | 'views'
) RETURNS TABLE (
    id uuid,
    result_type text,
    title text,
    thumbnail text,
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
        v_tsquery := plainto_tsquery('russian', p_query);
    EXCEPTION WHEN OTHERS THEN
        v_tsquery := to_tsquery('russian', quote_literal(p_query));
    END;

    RETURN QUERY
    SELECT * FROM (
        -- Posts
        SELECT
            po.id,
            'post'::text AS result_type,
            po.title,
            (SELECT pm.url FROM post_media pm
             WHERE pm.post_id = po.id AND pm.type = 'image' LIMIT 1) AS thumbnail,
            COALESCE(po.views, 0)::bigint,
            pr.full_name AS author_name,
            pr.avatar_url AS author_avatar,
            po.created_at,
            ts_rank(po.search_vector, v_tsquery)::real AS relevance_score
        FROM posts po
        LEFT JOIN profiles pr ON pr.id = po.user_id
        WHERE
            (p_type = 'all' OR p_type = 'post')
            AND (po.search_vector @@ v_tsquery
                 OR po.title ILIKE '%' || p_query || '%')

        UNION ALL

        -- Reels (products with video in product_media)
        SELECT
            p.id,
            'reel'::text AS result_type,
            p.title,
            (SELECT pm.url FROM product_media pm
             WHERE pm.product_id = p.id AND pm.type = 'image' LIMIT 1) AS thumbnail,
            COALESCE(p.views, 0)::bigint,
            pr.full_name AS author_name,
            pr.avatar_url AS author_avatar,
            p.created_at,
            ts_rank(p.search_vector, v_tsquery)::real AS relevance_score
        FROM products p
        LEFT JOIN profiles pr ON pr.id = p.seller_id
        WHERE
            (p_type = 'all' OR p_type = 'reel')
            AND EXISTS (
                SELECT 1 FROM product_media pm
                WHERE pm.product_id = p.id AND pm.type = 'video'
            )
            AND (p.search_vector @@ v_tsquery
                 OR p.title ILIKE '%' || p_query || '%')
    ) AS combined_results
    ORDER BY
        CASE p_sort
            WHEN 'relevance' THEN relevance_score
            WHEN 'views' THEN views_count::real
            ELSE 0
        END DESC,
        CASE p_sort WHEN 'recent' THEN created_at ELSE NULL END DESC,
        relevance_score DESC
    LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION search_content(text, text, int, int, text) TO anon, authenticated;

-- Trending topics function
CREATE OR REPLACE FUNCTION get_trending_topics(p_limit int DEFAULT 10)
RETURNS TABLE(topic text, count bigint) AS $$
BEGIN
    RETURN QUERY
    SELECT unnest(p.tags) AS topic, COUNT(*) AS count
    FROM products p
    WHERE p.tags IS NOT NULL
      AND array_length(p.tags, 1) > 0
      AND p.created_at > now() - interval '30 days'
      AND EXISTS (
          SELECT 1 FROM product_media pm
          WHERE pm.product_id = p.id AND pm.type = 'video'
      )
    GROUP BY 1
    ORDER BY count DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION get_trending_topics(int) TO anon, authenticated;
