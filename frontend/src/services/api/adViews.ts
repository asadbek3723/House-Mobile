import { supabase } from "@/lib/supabase";
import type { AdCampaign } from "./ads";

export interface ActiveAd {
    campaign_id: string;
    product_id: string | null;
    product_title: string;
    product_price: number;
    product_currency: string;
    product_image: string | null;
    cpv_rate: number;
}

export const adViewsService = {
    /**
     * Post uchun aktiv reklama kampaniyasini olish.
     * Supabase RPC get_active_ad_for_post() dan foydalanadi.
     */
    async getActiveAdForPost(postId: string, viewerId?: string): Promise<ActiveAd | null> {
        const { data, error } = await supabase
            .rpc("get_active_ad_for_post", {
                p_content_id: postId,
                p_viewer_id: viewerId || null,
            })
            .single();

        if (error || !data) return null;

        // Product ma'lumotlarini olish
        if (!data.product_id) {
            return {
                campaign_id: data.campaign_id,
                product_id: null,
                product_title: data.title,
                product_price: 0,
                product_currency: "UZS",
                product_image: null,
                cpv_rate: data.cpv_rate,
            };
        }

        const { data: product } = await supabase
            .from("products")
            .select("title, price, currency, product_media(url, type)")
            .eq("id", data.product_id)
            .single();

        const image = product?.product_media?.find((m: any) => m.type === "image")?.url || null;

        return {
            campaign_id: data.campaign_id,
            product_id: data.product_id,
            product_title: product?.title || data.title,
            product_price: product?.price || 0,
            product_currency: product?.currency || "UZS",
            product_image: image,
            cpv_rate: data.cpv_rate,
        };
    },

    /**
     * Ko'rishni loglash — viewer 2+ soniya reklamani ko'rganda chaqiriladi.
     */
    async trackAdView(params: {
        campaignId: string;
        contentId: string;
        contentType: "post" | "reel";
        bloggerId?: string;
        viewerId?: string;
    }): Promise<void> {
        const viewerIp = null; // IP faqat backend da olinadi

        const { error } = await supabase.from("ad_views").insert({
            campaign_id: params.campaignId,
            content_type: params.contentType,
            content_id: params.contentId,
            blogger_id: params.bloggerId || null,
            viewer_id: params.viewerId || null,
            viewer_ip: viewerIp,
        });

        // UNIQUE constraint xatosi bo'lsa (allaqachon ko'rilgan) — e'tibor bermaslik
        if (error && !error.message.includes("unique")) {
            console.warn("Ad view tracking error:", error.message);
        }
    },

    /**
     * Reel Boost uchun targetlangan reellarni olish.
     * Supabase RPC get_boosted_reels() dan foydalanadi.
     */
    async getBoostedReels(params?: {
        viewerAge?: number;
        viewerGender?: string;
        categories?: string[];
        limit?: number;
    }): Promise<string[]> {
        const { data } = await supabase.rpc("get_boosted_reels", {
            p_viewer_age: params?.viewerAge || null,
            p_viewer_gender: params?.viewerGender || null,
            p_categories: params?.categories || null,
            p_limit: params?.limit || 5,
        });

        return (data || []).map((r: any) => r.product_id);
    },
};
