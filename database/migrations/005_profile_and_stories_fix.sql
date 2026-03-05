-- =====================================================================
-- MIGRATION 005: Profile Stats & Story View Fixes
-- Aggregated likes, views and smart story increment
-- =====================================================================

-- 1. Improved Story Views Increment
-- Prevents owner from incrementing their own story views
DROP FUNCTION IF EXISTS public.increment_story_views(uuid, uuid);
CREATE OR REPLACE FUNCTION public.increment_story_views(
    p_story_id uuid,
    p_viewer_id uuid
) RETURNS void AS $$
DECLARE
    v_owner_id uuid;
BEGIN
    -- Get story owner
    SELECT user_id INTO v_owner_id FROM public.stories WHERE id = p_story_id;
    
    -- Only increment if viewer is NOT the owner
    IF v_owner_id IS NOT NULL AND v_owner_id != p_viewer_id THEN
        -- Insert into log (ignore if already viewed to prevent spam)
        INSERT INTO public.story_views (story_id, viewer_id)
        VALUES (p_story_id, p_viewer_id)
        ON CONFLICT (story_id, viewer_id) DO NOTHING;
        
        -- Update main counter in stories table
        IF FOUND THEN
            UPDATE public.stories
            SET view_count = COALESCE(view_count, 0) + 1
            WHERE id = p_story_id;
        END IF;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.increment_story_views(uuid, uuid) TO authenticated;

-- 2. Aggregated User Stats RPC
-- Returns all profile counts in one go (Posts, Followers, Following, Total Likes, Total Views)
DROP FUNCTION IF EXISTS public.get_user_profile_stats(uuid);
CREATE OR REPLACE FUNCTION public.get_user_profile_stats(
    p_user_id uuid
) RETURNS json AS $$
DECLARE
    v_posts_count bigint;
    v_followers_count bigint;
    v_following_count bigint;
    v_total_likes bigint;
    v_total_views bigint;
BEGIN
    -- Posts count
    SELECT count(*) INTO v_posts_count FROM public.products WHERE seller_id = p_user_id;
    
    -- Followers / Following from follows table
    SELECT count(*) INTO v_followers_count FROM public.follows WHERE following_id = p_user_id;
    SELECT count(*) INTO v_following_count FROM public.follows WHERE follower_id = p_user_id;
    
    -- Total Likes across all products/reels
    SELECT COALESCE(count(*), 0) INTO v_total_likes 
    FROM public.product_likes pl
    JOIN public.products p ON p.id = pl.product_id
    WHERE p.seller_id = p_user_id;
    
    -- Total Views across all products/reels
    SELECT COALESCE(SUM(views), 0) INTO v_total_views 
    FROM public.products 
    WHERE seller_id = p_user_id;

    RETURN json_build_object(
        'posts', v_posts_count,
        'followers', v_followers_count,
        'following', v_following_count,
        'total_likes', v_total_likes,
        'total_views', v_total_views
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.get_user_profile_stats(uuid) TO anon, authenticated;
