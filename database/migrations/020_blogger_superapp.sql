-- =====================================================================
-- MIGRATION 020: Blogger Super-App schema
-- =====================================================================

-- 1. Add withdrawal_fee_pct to monetization_platform_settings
ALTER TABLE public.monetization_platform_settings
    ADD COLUMN IF NOT EXISTS withdrawal_fee_pct numeric DEFAULT 2;

-- 2. Update blogger_payout_requests for fees and admin status
ALTER TABLE public.blogger_payout_requests
    ADD COLUMN IF NOT EXISTS fee_percent numeric DEFAULT 0,
    ADD COLUMN IF NOT EXISTS fee_amount numeric DEFAULT 0,
    ADD COLUMN IF NOT EXISTS net_amount numeric DEFAULT 0;

-- Drop check constraint and recreate to include pending_admin
ALTER TABLE public.blogger_payout_requests DROP CONSTRAINT IF EXISTS blogger_payout_requests_status_check;
ALTER TABLE public.blogger_payout_requests ADD CONSTRAINT blogger_payout_requests_status_check 
    CHECK (status IN ('pending', 'pending_admin', 'paid', 'rejected'));

-- 3. Provide RPC for dashboard data
CREATE OR REPLACE FUNCTION get_blogger_dashboard_data(p_blogger_id uuid)
RETURNS json AS $$
DECLARE
    v_total_views bigint := 0;
    v_total_likes bigint := 0;
    v_total_comments bigint := 0;
    v_total_followers bigint;
    v_today_followers bigint;
    v_total_earnings numeric := 0;
    v_monthly_earnings numeric := 0;
    v_today_views bigint := 0;
    v_today_earnings numeric := 0;
    
    v_engagement_rate numeric := 0;
    v_avg_cpm numeric := 0;
    
    v_reel_views bigint := 0;
BEGIN
    -- 1. Followers
    SELECT count(*) INTO v_total_followers FROM public.follows WHERE following_id = p_blogger_id;
    SELECT count(*) INTO v_today_followers FROM public.follows WHERE following_id = p_blogger_id AND created_at >= CURRENT_DATE;

    -- 2. Posts Views/Likes
    SELECT 
        COALESCE(SUM(views), 0), 
        COALESCE(SUM(likes_count), 0), 
        COALESCE(SUM(comment_count), 0) 
    INTO v_total_views, v_total_likes, v_total_comments 
    FROM public.posts WHERE user_id = p_blogger_id;

    -- 2. Reels Views
    SELECT COALESCE(SUM(views), 0) INTO v_reel_views 
    FROM public.products 
    WHERE seller_id = p_blogger_id AND video_url IS NOT NULL;
    
    v_total_views := v_total_views + v_reel_views;

    -- 3. Earnings
    SELECT COALESCE(SUM(amount), 0) INTO v_total_earnings
    FROM public.blogger_earnings WHERE blogger_id = p_blogger_id;

    SELECT COALESCE(SUM(amount), 0) INTO v_monthly_earnings
    FROM public.blogger_earnings 
    WHERE blogger_id = p_blogger_id AND date_trunc('month', created_at) = date_trunc('month', CURRENT_DATE);

    SELECT COALESCE(SUM(amount), 0) INTO v_today_earnings
    FROM public.blogger_earnings 
    WHERE blogger_id = p_blogger_id AND created_at >= CURRENT_DATE;

    -- 4. Calculate Rates
    IF v_total_views > 0 THEN
        v_engagement_rate := round(((v_total_likes + v_total_comments)::numeric / v_total_views::numeric) * 100, 2);
        v_avg_cpm := round((v_total_earnings / v_total_views::numeric) * 1000, 0);
    END IF;

    -- Let frontend rely on its fallback or calculate real today_views if ad_views is heavy
    v_today_views := 0; 

    -- Return JSON payload
    RETURN json_build_object(
        'totalViews', v_total_views,
        'totalLikes', v_total_likes,
        'totalFollowers', v_total_followers,
        'totalEarnings', v_total_earnings,
        'monthlyEarnings', v_monthly_earnings,
        'todayViews', v_today_views,
        'todayFollowers', v_today_followers,
        'todayEarnings', v_today_earnings,
        'engagementRate', v_engagement_rate,
        'avgCPM', v_avg_cpm
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION get_blogger_dashboard_data(uuid) TO authenticated;
