import { supabase } from "@/lib/supabase";

export interface AffiliateCampaign {
    id: string;
    seller_id: string;
    product_id: string;
    commission_type: 'percentage' | 'fixed';
    commission_value: number;
    is_active: boolean;
    budget_limit: number | null;
    total_paid: number;
    created_at: string;
    updated_at: string;
    product?: {
        title: string;
        price: number;
        product_media: { url: string }[];
    };
}

export const affiliateService = {
    async getSellerCampaigns(): Promise<AffiliateCampaign[]> {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return [];

        const { data, error } = await supabase
            .from("seller_campaigns")
            .select(`
                *,
                product:products(id, title, price, product_media(url, type))
            `)
            .eq("seller_id", user.id)
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Error fetching seller campaigns:", error);
            throw error;
        }

        // Transform data to ensure media is clean
        return (data || []).map(campaign => {
            const product = Array.isArray(campaign.product) ? campaign.product[0] : campaign.product;
            return {
                ...campaign,
                product: product ? {
                    ...product,
                    product_media: product.product_media?.filter((m: any) => m.type === 'image') || []
                } : undefined
            };
        });
    },

    async createCampaign(data: {
        product_id: string;
        commission_type: 'percentage' | 'fixed';
        commission_value: number;
        budget_limit?: number | null;
    }): Promise<AffiliateCampaign> {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Avtorizatsiya zarur");

        const { data: newCampaign, error } = await supabase
            .from("seller_campaigns")
            .insert({
                seller_id: user.id,
                ...data
            })
            .select()
            .single();

        if (error) throw error;
        return newCampaign;
    },

    async updateCampaignStatus(id: string, is_active: boolean): Promise<void> {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Avtorizatsiya zarur");

        const { error } = await supabase
            .from("seller_campaigns")
            .update({ is_active, updated_at: new Date().toISOString() })
            .eq("id", id)
            .eq("seller_id", user.id); // Security check

        if (error) throw error;
    },

    async deleteCampaign(id: string): Promise<void> {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Avtorizatsiya zarur");

        const { error } = await supabase
            .from("seller_campaigns")
            .delete()
            .eq("id", id)
            .eq("seller_id", user.id);

        if (error) throw error;
    }
};
