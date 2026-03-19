import { supabase } from "@/lib/supabase";

export interface PlatformSettings {
    post_ad_cpv_rate: number;
    post_ad_platform_fee_pct: number;
    post_ad_min_views: number;
    post_ad_is_active: boolean;
    reel_boost_cpv_rate: number;
    reel_boost_platform_fee_pct: number;
    reel_boost_min_views: number;
    reel_boost_is_active: boolean;
}

export interface AdCampaign {
    id: string;
    seller_id: string;
    product_id: string | null;
    campaign_type: "post_ad" | "reel_boost";
    title: string;
    description: string | null;
    target_age_min: number | null;
    target_age_max: number | null;
    target_gender: "all" | "male" | "female";
    target_categories: string[] | null;
    total_views: number;
    remaining_views: number;
    cpv_rate: number;
    base_cost: number;
    platform_fee: number;
    total_cost: number;
    currency: string;
    status: "draft" | "pending_payment" | "active" | "paused" | "completed" | "rejected";
    admin_note: string | null;
    payment_id: string | null;
    created_at: string;
    updated_at: string;
}

export interface CreatePostAdData {
    product_id: string;
    title: string;
    description?: string;
    total_views: number;
}

export interface CreateReelBoostData {
    product_id: string;         // reel ID (product)
    title: string;
    total_views: number;
    target_age_min?: number;
    target_age_max?: number;
    target_gender?: "all" | "male" | "female";
    target_categories?: string[];
}

export const adsService = {
    // ─── Platform Settings ────────────────────────────────────────────────
    async getPlatformSettings(): Promise<PlatformSettings | null> {
        const { data } = await supabase
            .from("monetization_platform_settings")
            .select("*")
            .eq("id", 1)
            .single();
        return data;
    },

    // ─── Calculate Cost ──────────────────────────────────────────────────
    calculateCost(
        views: number,
        cpvRate: number,
        feePct: number
    ): { base: number; fee: number; total: number } {
        const base = views * cpvRate;
        const fee = Math.round(base * (feePct / 100));
        return { base, fee, total: base + fee };
    },

    // ─── Create Campaigns ────────────────────────────────────────────────
    async createPostAd(sellerId: string, data: CreatePostAdData): Promise<AdCampaign> {
        const settings = await adsService.getPlatformSettings();
        if (!settings || !settings.post_ad_is_active) {
            throw new Error("Post reklama hozir mavjud emas");
        }
        if (data.total_views < settings.post_ad_min_views) {
            throw new Error(`Minimal ko'rish soni: ${settings.post_ad_min_views}`);
        }

        const { base, fee, total } = adsService.calculateCost(
            data.total_views,
            settings.post_ad_cpv_rate,
            settings.post_ad_platform_fee_pct
        );

        const { data: campaign, error } = await supabase
            .from("ad_campaigns")
            .insert({
                seller_id: sellerId,
                product_id: data.product_id,
                campaign_type: "post_ad",
                title: data.title,
                description: data.description || null,
                total_views: data.total_views,
                remaining_views: data.total_views,
                cpv_rate: settings.post_ad_cpv_rate,
                base_cost: base,
                platform_fee: fee,
                total_cost: total,
                currency: "UZS",
                status: "pending_payment",
            })
            .select()
            .single();

        if (error) throw error;
        return campaign;
    },

    async createReelBoost(sellerId: string, data: CreateReelBoostData): Promise<AdCampaign> {
        const settings = await adsService.getPlatformSettings();
        if (!settings || !settings.reel_boost_is_active) {
            throw new Error("Reel Boost hozir mavjud emas");
        }
        if (data.total_views < settings.reel_boost_min_views) {
            throw new Error(`Minimal ko'rish soni: ${settings.reel_boost_min_views}`);
        }

        const { base, fee, total } = adsService.calculateCost(
            data.total_views,
            settings.reel_boost_cpv_rate,
            settings.reel_boost_platform_fee_pct
        );

        const { data: campaign, error } = await supabase
            .from("ad_campaigns")
            .insert({
                seller_id: sellerId,
                product_id: data.product_id,
                campaign_type: "reel_boost",
                title: data.title,
                total_views: data.total_views,
                remaining_views: data.total_views,
                target_age_min: data.target_age_min || null,
                target_age_max: data.target_age_max || null,
                target_gender: data.target_gender || "all",
                target_categories: data.target_categories || null,
                cpv_rate: settings.reel_boost_cpv_rate,
                base_cost: base,
                platform_fee: fee,
                total_cost: total,
                currency: "UZS",
                status: "pending_payment",
            })
            .select()
            .single();

        if (error) throw error;
        return campaign;
    },

    // ─── Get My Campaigns ────────────────────────────────────────────────
    async getMyCampaigns(sellerId: string): Promise<AdCampaign[]> {
        const { data, error } = await supabase
            .from("ad_campaigns")
            .select("*, products(title, product_media(url, type))")
            .eq("seller_id", sellerId)
            .order("created_at", { ascending: false });

        if (error) throw error;
        return data || [];
    },

    async getCampaignStats(campaignId: string) {
        const [campaignRes, viewsRes] = await Promise.all([
            supabase.from("ad_campaigns").select("*").eq("id", campaignId).single(),
            supabase.from("ad_views").select("id, viewed_at").eq("campaign_id", campaignId),
        ]);

        return {
            campaign: campaignRes.data,
            totalViews: viewsRes.data?.length || 0,
            viewsByDay: groupByDay(viewsRes.data || []),
        };
    },

    // ─── Campaign Actions ────────────────────────────────────────────────
    async pauseCampaign(campaignId: string) {
        const { error } = await supabase
            .from("ad_campaigns")
            .update({ status: "paused", updated_at: new Date().toISOString() })
            .eq("id", campaignId);
        if (error) throw error;
    },

    async resumeCampaign(campaignId: string) {
        const { error } = await supabase
            .from("ad_campaigns")
            .update({ status: "active", updated_at: new Date().toISOString() })
            .eq("id", campaignId);
        if (error) throw error;
    },

    async deleteCampaign(campaignId: string) {
        // Faqat draft yoki pending_payment kampaniyalarni o'chirsa bo'ladi
        const { error } = await supabase
            .from("ad_campaigns")
            .delete()
            .eq("id", campaignId)
            .in("status", ["draft", "pending_payment"]);
        if (error) throw error;
    },
};

function groupByDay(rows: { viewed_at: string }[]) {
    const map: Record<string, number> = {};
    rows.forEach((r) => {
        const day = r.viewed_at.slice(0, 10);
        map[day] = (map[day] || 0) + 1;
    });
    return Object.entries(map).map(([date, views]) => ({ date, views }));
}
