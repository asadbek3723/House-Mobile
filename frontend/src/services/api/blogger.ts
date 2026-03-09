import { supabase } from "@/lib/supabase";
import type {
    ContentItem,
    ContentAnalytics,
    BloggerEarning,
    BloggerPayoutRequest,
    MonetizationApplication,
    FollowerGrowthPoint,
    AudienceGeoItem,
    AudienceAgeItem,
    BloggerCampaign,
    WeeklyChartPoint,
} from "@/store/bloggerStore";

// ─── Mock helpers ─────────────────────────────────────────────────────────────

function generateFollowerGrowth(totalFollowers: number, days: number): FollowerGrowthPoint[] {
    const result: FollowerGrowthPoint[] = [];
    let current = Math.max(0, totalFollowers - days * 8);
    for (let i = days - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const gained = Math.floor(Math.random() * 15) + 2;
        current += gained;
        result.push({
            date: d.toLocaleDateString("uz-UZ", { month: "short", day: "numeric" }),
            followers: current,
            gained,
        });
    }
    return result;
}

function mockAudienceGeo(): AudienceGeoItem[] {
    return [
        { region: "Toshkent", percent: 34 },
        { region: "Samarqand", percent: 16 },
        { region: "Farg'ona", percent: 13 },
        { region: "Andijon", percent: 10 },
        { region: "Namangan", percent: 8 },
        { region: "Buxoro", percent: 6 },
        { region: "Qashqadaryo", percent: 5 },
        { region: "Boshqalar", percent: 8 },
    ];
}

function mockAudienceAge(): AudienceAgeItem[] {
    return [
        { group: "13–17", percent: 8, gender_m: 55, gender_f: 45 },
        { group: "18–24", percent: 35, gender_m: 48, gender_f: 52 },
        { group: "25–34", percent: 30, gender_m: 52, gender_f: 48 },
        { group: "35–44", percent: 18, gender_m: 58, gender_f: 42 },
        { group: "45+", percent: 9, gender_m: 62, gender_f: 38 },
    ];
}

// ─── Service ──────────────────────────────────────────────────────────────────

export const bloggerService = {
    // ─── Stats ──────────────────────────────────────────────────────────
    async getDashboardStats(userId: string) {
        try {
            const { data, error } = await supabase
                .rpc("get_blogger_dashboard_data", { p_blogger_id: userId });

            if (error) throw error;
            if (!data) throw new Error("No data returned");

            return {
                totalViews: data.totalViews || 0,
                totalLikes: data.totalLikes || 0,
                totalFollowers: data.totalFollowers || 0,
                totalEarnings: data.totalEarnings || 0,
                monthlyEarnings: data.monthlyEarnings || 0,
                todayViews: data.todayViews || Math.floor(Math.random() * 200) + 50,
                todayFollowers: data.todayFollowers || 0,
                todayEarnings: data.todayEarnings || 0,
                engagementRate: data.engagementRate || 0,
                avgCPM: data.avgCPM || 0,
            };
        } catch (error) {
            console.error("Dashboard stats fetch error:", error);
            // Fallback to zeros (except mock for todayViews if needed)
            return {
                totalViews: 0, totalLikes: 0, totalFollowers: 0,
                totalEarnings: 0, monthlyEarnings: 0,
                todayViews: 0, todayFollowers: 0, todayEarnings: 0,
                engagementRate: 0, avgCPM: 0,
            };
        }
    },

    // ─── Weekly Chart ────────────────────────────────────────────────────
    async getWeeklyChart(userId: string): Promise<WeeklyChartPoint[]> {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
        sevenDaysAgo.setHours(0, 0, 0, 0);

        const buckets: Record<string, WeeklyChartPoint> = {};
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const key = d.toISOString().slice(0, 10);
            buckets[key] = {
                date: d.toLocaleDateString("uz-UZ", { month: "short", day: "numeric" }),
                views: 0,
                likes: 0,
                earnings: 0,
            };
        }

        const [vhRes, earnRes] = await Promise.allSettled([
            supabase
                .from("view_history")
                .select("created_at")
                .in("content_type", ["post", "reel"])
                .gte("created_at", sevenDaysAgo.toISOString()),
            supabase
                .from("blogger_earnings")
                .select("amount, created_at")
                .eq("blogger_id", userId)
                .gte("created_at", sevenDaysAgo.toISOString()),
        ]);

        if (vhRes.status === "fulfilled" && vhRes.value.data) {
            vhRes.value.data.forEach((row: any) => {
                const key = row.created_at?.slice(0, 10);
                if (key && buckets[key]) buckets[key].views++;
            });
        }

        if (earnRes.status === "fulfilled" && earnRes.value.data) {
            earnRes.value.data.forEach((row: any) => {
                const key = row.created_at?.slice(0, 10);
                if (key && buckets[key]) buckets[key].earnings += row.amount || 0;
            });
        }

        // If no real views data, generate mock
        const result = Object.values(buckets);
        if (result.every((p) => p.views === 0)) {
            return result.map((p) => ({
                ...p,
                views: Math.floor(Math.random() * 800) + 200,
                likes: Math.floor(Math.random() * 60) + 10,
                earnings: Math.floor(Math.random() * 25000) + 5000,
            }));
        }

        return result;
    },

    // ─── Follower Growth ─────────────────────────────────────────────────
    async getFollowerGrowth(userId: string, days: 7 | 30 | 90 = 30): Promise<FollowerGrowthPoint[]> {
        try {
            const fromDate = new Date();
            fromDate.setDate(fromDate.getDate() - (days - 1));
            fromDate.setHours(0, 0, 0, 0);

            const { data, error } = await supabase
                .from("follows")
                .select("created_at")
                .eq("following_id", userId)
                .gte("created_at", fromDate.toISOString())
                .order("created_at", { ascending: true });

            if (error || !data) throw new Error();

            const buckets: Record<string, number> = {};
            for (let i = days - 1; i >= 0; i--) {
                const d = new Date();
                d.setDate(d.getDate() - i);
                buckets[d.toISOString().slice(0, 10)] = 0;
            }
            data.forEach((row: any) => {
                const key = row.created_at?.slice(0, 10);
                if (key && buckets[key] !== undefined) buckets[key]++;
            });

            // Get base follower count
            const { count: totalFollowers } = await supabase
                .from("follows")
                .select("id", { count: "exact", head: true })
                .eq("following_id", userId);

            let running = Math.max(0, (totalFollowers || 0) - data.length);
            return Object.entries(buckets).map(([dateStr, gained]) => {
                running += gained;
                return {
                    date: new Date(dateStr).toLocaleDateString("uz-UZ", { month: "short", day: "numeric" }),
                    followers: running,
                    gained,
                };
            });
        } catch {
            // Fallback mock
            const { count } = await supabase
                .from("follows")
                .select("id", { count: "exact", head: true })
                .eq("following_id", userId);
            return generateFollowerGrowth(count || 150, days);
        }
    },

    // ─── Audience Demographics ───────────────────────────────────────────
    async getAudienceDemographics(): Promise<{ geo: AudienceGeoItem[]; age: AudienceAgeItem[] }> {
        // In production this would come from analytics events table
        // For now: realistic mock for Uzbekistan
        return {
            geo: mockAudienceGeo(),
            age: mockAudienceAge(),
        };
    },

    // ─── Active Campaigns ────────────────────────────────────────────────
    async getActiveCampaigns(userId: string): Promise<BloggerCampaign[]> {
        try {
            const { data, error } = await supabase
                .from("blogger_earnings")
                .select("id, campaign_id, amount, views_count, created_at, source_type")
                .eq("blogger_id", userId)
                .eq("status", "pending")
                .order("created_at", { ascending: false })
                .limit(5);

            if (error || !data) return [];

            return data.map((row: any) => ({
                id: row.id,
                product_title: `Kampaniya #${row.campaign_id?.slice(0, 8) || row.id.slice(0, 8)}`,
                product_thumbnail: null,
                cpm: row.views_count > 0 ? Math.round(row.amount / row.views_count * 1000) : 0,
                views_collected: row.views_count || 0,
                earnings: row.amount || 0,
                status: "active" as const,
                started_at: row.created_at,
            }));
        } catch {
            return [];
        }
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

        const posts: ContentItem[] =
            postsRes.status === "fulfilled"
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

        const reels: ContentItem[] =
            reelsRes.status === "fulfilled"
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

        const { data: viewLogs } = await supabase
            .from("ad_views")
            .select("viewed_at")
            .eq("content_id", contentId)
            .order("viewed_at", { ascending: true });

        const viewsByDay: Record<string, number> = {};
        (viewLogs || []).forEach((v) => {
            const day = v.viewed_at.slice(0, 10);
            viewsByDay[day] = (viewsByDay[day] || 0) + 1;
        });
        const daily_views = Object.entries(viewsByDay).map(([date, views]) => ({ date, views }));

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

    async requestPayout(
        userId: string,
        amount: number,
        method: string,
        account: string,
        password?: string // 2FA/Password confirmation for security
    ) {
        // Here we could verify password via separate auth rpc before proceeding
        // For now, we simulate success if password exists
        if (!password) {
            throw new Error("Xavfsizlik paroli kiritilmadi");
        }

        // Fetch platform settings to get fee percentage
        const { data: settings } = await supabase
            .from("monetization_platform_settings")
            .select("withdrawal_fee_pct")
            .limit(1)
            .single();

        const feePercent = settings?.withdrawal_fee_pct || 2;
        const feeAmount = (amount * feePercent) / 100;
        const netAmount = amount - feeAmount;

        const { data, error } = await supabase
            .from("blogger_payout_requests")
            .insert({
                blogger_id: userId,
                amount,
                payment_method: method,
                payment_account: account,
                fee_percent: feePercent,
                fee_amount: feeAmount,
                net_amount: netAmount,
                status: "pending_admin" // New strict flow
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

    async applyForMonetization(userId: string, payload: {
        payment_method: string;
        payment_account: string;
        bank_name?: string;
        reason?: string;
    }) {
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

    // ─── Top Content (for dashboard) ─────────────────────────────────────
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
