import { supabase } from "@/lib/supabase";
import { antifraudService } from "./antifraud";

/**
 * Affiliate Marketing Service
 * Handles referral codes, balance management, commissions, and dashboard
 */

export interface AffiliateBalance {
    pending_bonus: number;
    active_bonus: number;
    commission_balance: number;
    total_earned: number;
    total_spent: number;
    available: number;
}

export interface CommissionTransaction {
    id: string;
    order_amount: number;
    commission_rate: number;
    commission_amount: number;
    product_category: string;
    is_first_order: boolean;
    status: 'pending' | 'completed' | 'reversed' | 'expired';
    created_at: string;
    referred_user_name?: string;
}

export interface AffiliateReferral {
    id: string;
    referrer_id: string;
    referred_user_id: string | null;
    referral_code: string;
    status: string;
    registration_bonus: number;
    bonus_activated: boolean;
    phone_verified: boolean;
    commission_expires_at: string | null;
    created_at: string;
    completed_at: string | null;
    referred_user?: {
        full_name: string;
        avatar_url: string;
    };
}

export interface AffiliateDashboard {
    balance: AffiliateBalance;
    referrals: {
        total_invited: number;
        pending: number;
        phone_verified: number;
        active: number;
        flagged: number;
    };
    recent_commissions: CommissionTransaction[];
}

export interface AffiliateSettings {
    id: string;
    registration_bonus: number;
    min_activation_order: number;
    commission_duration_months: number;
    max_referrals_per_day: number;
    min_balance_to_use: number;
    max_discount_percent: number;
    cookie_duration_days: number;
    is_active: boolean;
}

export const affiliateService = {
    // ========================================
    // REFERRAL CODE MANAGEMENT
    // ========================================

    /**
     * Get current user's referral code (creates one if doesn't exist)
     */
    async getMyReferralCode(): Promise<string> {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Not authenticated");

        const { data, error } = await supabase.rpc("get_or_create_referral_code", {
            p_user_id: user.id
        });

        if (error) {
            console.error("Error getting referral code:", error);
            throw error;
        }

        return data as string;
    },

    /**
     * Generate referral link
     */
    async getReferralLink(): Promise<string> {
        const code = await this.getMyReferralCode();
        return `${window.location.origin}/auth?ref=${code}`;
    },

    // ========================================
    // REFERRAL REGISTRATION (with Anti-Fraud)
    // ========================================

    /**
     * Register a referred user with fraud detection
     */
    async registerReferral(referralCode: string, newUserId: string): Promise<{
        success: boolean;
        error?: string;
    }> {
        try {
            // Collect fraud prevention data
            const fraudData = await antifraudService.collectFraudData();

            // Call the master registration function
            const { data, error } = await supabase.rpc("register_affiliate_referral", {
                p_referral_code: referralCode,
                p_new_user_id: newUserId,
                p_device_fp: fraudData.deviceFingerprint,
                p_ip: fraudData.ipAddress,
                p_user_agent: fraudData.userAgent
            });

            if (error) {
                console.error("Error registering referral:", error);
                return { success: false, error: error.message };
            }

            const result = data as { success: boolean; error?: string };

            // Clear saved referral code on success
            if (result.success) {
                sessionStorage.removeItem("pending_referral_code");
            }

            return result;
        } catch (err) {
            console.error("Referral registration failed:", err);
            return { success: false, error: "Registration failed" };
        }
    },

    // ========================================
    // DASHBOARD & STATS
    // ========================================

    /**
     * Get full affiliate dashboard data
     */
    async getDashboard(): Promise<AffiliateDashboard> {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            return {
                balance: { pending_bonus: 0, active_bonus: 0, commission_balance: 0, total_earned: 0, total_spent: 0, available: 0 },
                referrals: { total_invited: 0, pending: 0, phone_verified: 0, active: 0, flagged: 0 },
                recent_commissions: []
            };
        }

        const { data, error } = await supabase.rpc("get_affiliate_dashboard", {
            p_user_id: user.id
        });

        if (error) {
            console.error("Error fetching dashboard:", error);
            return {
                balance: { pending_bonus: 0, active_bonus: 0, commission_balance: 0, total_earned: 0, total_spent: 0, available: 0 },
                referrals: { total_invited: 0, pending: 0, phone_verified: 0, active: 0, flagged: 0 },
                recent_commissions: []
            };
        }

        return data as AffiliateDashboard;
    },

    /**
     * Get user's affiliate balance only
     */
    async getMyBalance(): Promise<AffiliateBalance> {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return { pending_bonus: 0, active_bonus: 0, commission_balance: 0, total_earned: 0, total_spent: 0, available: 0 };

        const { data, error } = await supabase
            .from("affiliate_balances")
            .select("*")
            .eq("user_id", user.id)
            .single();

        if (error) {
            return { pending_bonus: 0, active_bonus: 0, commission_balance: 0, total_earned: 0, total_spent: 0, available: 0 };
        }

        return {
            pending_bonus: Number(data.pending_bonus) || 0,
            active_bonus: Number(data.active_bonus) || 0,
            commission_balance: Number(data.commission_balance) || 0,
            total_earned: Number(data.total_earned) || 0,
            total_spent: Number(data.total_spent) || 0,
            available: (Number(data.active_bonus) || 0) + (Number(data.commission_balance) || 0)
        };
    },

    /**
     * Get my referred users list
     */
    async getMyReferrals(): Promise<AffiliateReferral[]> {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return [];

        const { data, error } = await supabase
            .from("referrals")
            .select(`
                *,
                referred_user:referred_user_id(full_name, avatar_url)
            `)
            .eq("referrer_id", user.id)
            .not("referred_user_id", "is", null)
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Error fetching referrals:", error);
            return [];
        }

        return data as AffiliateReferral[];
    },

    /**
     * Get commission history
     */
    async getCommissionHistory(limit: number = 50): Promise<CommissionTransaction[]> {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return [];

        const { data, error } = await supabase
            .from("commission_transactions")
            .select(`
                *,
                referred_user:referred_user_id(full_name)
            `)
            .eq("referrer_id", user.id)
            .order("created_at", { ascending: false })
            .limit(limit);

        if (error) {
            console.error("Error fetching commissions:", error);
            return [];
        }

        return (data || []).map(tx => ({
            ...tx,
            referred_user_name: tx.referred_user?.full_name
        }));
    },

    // ========================================
    // BALANCE USAGE (Checkout)
    // ========================================

    /**
     * Apply affiliate balance as discount to order
     */
    async applyBalanceToOrder(
        orderAmount: number,
        bonusAmount: number = 0,
        commissionAmount: number = 0
    ): Promise<{ success: boolean; error?: string; total_discount?: number }> {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return { success: false, error: "Not authenticated" };

        const { data, error } = await supabase.rpc("apply_affiliate_balance_to_order", {
            p_user_id: user.id,
            p_order_amount: orderAmount,
            p_bonus_amount: bonusAmount,
            p_commission_amount: commissionAmount
        });

        if (error) {
            console.error("Error applying balance:", error);
            return { success: false, error: error.message };
        }

        const result = data as { success: boolean; error?: string; total_discount?: number };
        return result;
    },

    // ========================================
    // SETTINGS
    // ========================================

    /**
     * Get affiliate program settings
     */
    async getSettings(): Promise<AffiliateSettings | null> {
        const { data, error } = await supabase
            .from("referral_settings")
            .select("*")
            .eq("is_active", true)
            .single();

        if (error) {
            console.error("Error fetching settings:", error);
            return null;
        }

        return data as AffiliateSettings;
    },

    /**
     * Update settings (admin only)
     */
    async updateSettings(settings: Partial<AffiliateSettings>): Promise<void> {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Not authenticated");

        const { error } = await supabase
            .from("referral_settings")
            .update({
                ...settings,
                updated_at: new Date().toISOString(),
                updated_by: user.id
            })
            .eq("is_active", true);

        if (error) throw error;
    }
};
