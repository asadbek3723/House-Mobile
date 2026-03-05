import { supabase } from "@/lib/supabase";
import type {
    ContentItem,
    ContentAnalytics,
    BloggerEarning,
    BloggerPayoutRequest,
    MonetizationApplication,
} from "@/store/bloggerStore";

export const bloggerService = {
    // ─── Stats ──────────────────────────────────────────────────────────
    async getDashboardStats(userId: string) {
        const [postsResult, reelsResult, earningsResult, followersResult] = await Promise.allSettled([
            supabase
                .from("posts")
                .select("id, views, likes_count")
                .eq("user_id", userId),
            supabase
                .from("products")
                .select("id, views")
                .eq("seller_id", userId)
                .not("video_url", "is", null),
            supabase
                .from("blogger_earnings")
                .select("amount, views_count, created_at")
                .eq("blogger_id", userId),
            supabase
                .from("follows")
                .select("id", { count: "exact", head: true })
                .eq("following_id", userId),
        ]);

        const posts = postsResult.status === "fulfilled" ? postsResult.value.data || [] : [];
        const reels = reelsResult.status === "fulfilled" ? reelsResult.value.data || [] : [];
        const earnRows = earningsResult.status === "fulfilled" ? earningsResult.value.data || [] : [];
        const followCount = followersResult.status === "fulfilled" ? followersResult.value.count || 0 : 0;

        const totalViews = [...posts, ...reels].reduce((s, r) => s + (r.views || 0), 0);
        const totalLikes = posts.reduce((s, r) => s + ((r as any).likes_count || 0), 0);
        const totalEarnings = earnRows.reduce((s, r) => s + (r.amount || 0), 0);

        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        const monthlyEarnings = earnRows
            .filter((r: any) => r.created_at && r.created_at >= monthStart)
            .reduce((s: number, r: any) => s + (r.amount || 0), 0);

        return {
            totalViews,
            totalLikes,
            totalFollowers: followCount,
            totalEarnings,
            monthlyEarnings,
        };
    },

    // ─── Content ────────────────────────────────────────────────────────
    async getMyContent(userId: string): Promise<ContentItem[]> {
        const [postsRes, reelsRes] = await Promise.allSettled([
            supabase
                .from("posts")
                .select("id, title, thumbnail_url, views, likes_count, comment_count, created_at")
                .eq("user_id", userId)
                .order("created_at", { ascending: false }),
            supabase
                .from("products")
                .select("id, title, product_media(url, type), views, created_at")
                .eq("seller_id", userId)
                .not("video_url", "is", null)
                .order("created_at", { ascending: false }),
        ]);

        const posts: ContentItem[] = postsRes.status === "fulfilled"
            ? (postsRes.value.data || []).map((p: any) => ({
                id: p.id,
                title: p.title || "Sarlavhasiz post",
                type: "post" as const,
                thumbnail: p.thumbnail_url,
                views: p.views || 0,
                likes: p.likes_count || 0,
                comments: p.comment_count || 0,
                earnings: 0,
                created_at: p.created_at,
            }))
            : [];

        const reels: ContentItem[] = reelsRes.status === "fulfilled"
            ? (reelsRes.value.data || []).map((r: any) => ({
                id: r.id,
                title: r.title || "Sarlavhasiz reel",
                type: "reel" as const,
                thumbnail: r.product_media?.[0]?.url || null,
                views: r.views || 0,
                likes: 0,
                comments: 0,
                earnings: 0,
                created_at: r.created_at,
            }))
            : [];

        return [...posts, ...reels].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
    },

    // ─── Analytics ──────────────────────────────────────────────────────
    async getContentAnalytics(contentId: string, contentType: "post" | "reel"): Promise<ContentAnalytics | null> {
        const table = contentType === "post" ? "posts" : "products";

        const { data: content } = await supabase
            .from(table)
            .select("id, title, views")
            .eq("id", contentId)
            .single();

        if (!content) return null;

        // Ko'rishlar tarixi — ad_views orqali (post uchun)
        const { data: viewLogs } = await supabase
            .from("ad_views")
            .select("viewed_at")
            .eq("content_id", contentId)
            .order("viewed_at", { ascending: true });

        // Kunlik views guruhlash
        const viewsByDay: Record<string, number> = {};
        (viewLogs || []).forEach((v) => {
            const day = v.viewed_at.slice(0, 10);
            viewsByDay[day] = (viewsByDay[day] || 0) + 1;
        });

        const daily_views = Object.entries(viewsByDay).map(([date, views]) => ({ date, views }));

        // Earnings
        const { data: earnRows } = await supabase
            .from("blogger_earnings")
            .select("amount, views_count")
            .eq("campaign_id", contentId);

        const totalEarnings = (earnRows || []).reduce((s, r) => s + (r.amount || 0), 0);

        return {
            id: content.id,
            title: content.title,
            daily_views,
            total_views: content.views || 0,
            total_likes: 0,
            total_comments: 0,
            total_earnings: totalEarnings,
        };
    },

    // ─── Earnings ───────────────────────────────────────────────────────
    async getEarnings(userId: string): Promise<BloggerEarning[]> {
        const { data, error } = await supabase
            .from("blogger_earnings")
            .select("*")
            .eq("blogger_id", userId)
            .order("created_at", { ascending: false });

        if (error) throw error;
        return data || [];
    },

    async getPayoutRequests(userId: string): Promise<BloggerPayoutRequest[]> {
        const { data, error } = await supabase
            .from("blogger_payout_requests")
            .select("*")
            .eq("blogger_id", userId)
            .order("created_at", { ascending: false });

        if (error) throw error;
        return data || [];
    },

    async requestPayout(userId: string, amount: number, method: string, account: string) {
        const { data, error } = await supabase
            .from("blogger_payout_requests")
            .insert({
                blogger_id: userId,
                amount,
                payment_method: method,
                payment_account: account,
            })
            .select()
            .single();

        if (error) throw error;
        return data;
    },

    // ─── Monetization ───────────────────────────────────────────────────
    async getMonetizationStatus(userId: string): Promise<MonetizationApplication | null> {
        const { data } = await supabase
            .from("blogger_monetization_applications")
            .select("*")
            .eq("blogger_id", userId)
            .order("created_at", { ascending: false })
            .limit(1)
            .single();

        return data || null;
    },

    async applyForMonetization(
        userId: string,
        payload: {
            payment_method: string;
            payment_account: string;
            bank_name?: string;
            reason?: string;
        }
    ) {
        const { data, error } = await supabase
            .from("blogger_monetization_applications")
            .upsert(
                {
                    blogger_id: userId,
                    status: "pending",
                    payment_method: payload.payment_method,
                    payment_account: payload.payment_account,
                    bank_name: payload.bank_name || null,
                    reason: payload.reason || null,
                    updated_at: new Date().toISOString(),
                },
                { onConflict: "blogger_id" }
            )
            .select()
            .single();

        if (error) throw error;
        return data;
    },

    // ─── Top Posts (for dashboard) ──────────────────────────────────────
    async getTopContent(userId: string, limit = 5): Promise<ContentItem[]> {
        const { data } = await supabase
            .from("posts")
            .select("id, title, thumbnail_url, views, likes_count, comment_count, created_at")
            .eq("user_id", userId)
            .order("views", { ascending: false })
            .limit(limit);

        return (data || []).map((p: any) => ({
            id: p.id,
            title: p.title || "Sarlavhasiz",
            type: "post" as const,
            thumbnail: p.thumbnail_url,
            views: p.views || 0,
            likes: p.likes_count || 0,
            comments: p.comment_count || 0,
            earnings: 0,
            created_at: p.created_at,
        }));
    },
};
