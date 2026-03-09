/**
 * House Mobile — Expenses & Cost Tracking Service
 * Admin-only: AI usage logs, service config, referral expenses
 */

import { supabase } from "@/lib/supabase";

// ── Types ────────────────────────────────────────────────────

export interface AiUsageMonthly {
    month: string;            // 'YYYY-MM'
    total_tokens: number;
    total_cost_usd: number;
    request_count: number;
}

export interface TopAiUser {
    user_id: string;
    full_name: string | null;
    avatar_url: string | null;
    total_tokens: number;
    total_cost_usd: number;
    request_count: number;
}

export interface AiUsageByIntent {
    intent: string;
    total_tokens: number;
    total_cost_usd: number;
    request_count: number;
}

export interface AiUsageToday {
    total_tokens: number;
    total_cost_usd: number;
    request_count: number;
}

export interface ServiceConfig {
    id: string;
    service_name: string;
    service_type: 'ai' | 'hosting' | 'database' | 'search' | 'other';
    monthly_cost_usd: number | null;
    last_paid_at: string | null;
    last_paid_amount_usd: number | null;
    balance_remaining: number | null;
    balance_currency: string;
    expiry_date: string | null;
    notes: string | null;
    is_active: boolean;
    updated_at: string;
}

export interface ReferralExpenseSummary {
    total_earned: number;
    total_spent: number;
    total_pending: number;
    total_paid: number;
    total_referrals: number;
    active_referrals: number;
    pending_payouts: number;
    paid_payouts: number;
}

export interface TopReferrer {
    user_id: string;
    total_earned: number;
    total_spent: number;
    pending_bonus: number;
    profiles: {
        full_name: string | null;
        avatar_url: string | null;
        username: string | null;
    } | null;
}

export interface ReferralMonthly {
    month: string;
    total_commission: number;
    request_count: number;
}

// ── Helper ───────────────────────────────────────────────────

function getTodayStart(): string {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
}

function getMonthStart(): string {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
}

// ── Service ──────────────────────────────────────────────────

export const expensesService = {

    // ── AI Usage ─────────────────────────────────────────────

    getAiUsageMonthly: async (months = 6): Promise<AiUsageMonthly[]> => {
        const { data, error } = await supabase.rpc('get_ai_usage_monthly', { p_months: months });
        if (error) throw error;
        return (data || []) as AiUsageMonthly[];
    },

    getTopAiUsers: async (limit = 10, days = 30): Promise<TopAiUser[]> => {
        const { data, error } = await supabase.rpc('get_top_ai_users', {
            p_limit: limit,
            p_days: days,
        });
        if (error) throw error;
        return (data || []) as TopAiUser[];
    },

    getAiUsageByIntent: async (days = 30): Promise<AiUsageByIntent[]> => {
        const { data, error } = await supabase.rpc('get_ai_usage_by_intent', { p_days: days });
        if (error) throw error;
        return (data || []) as AiUsageByIntent[];
    },

    getAiUsageToday: async (): Promise<AiUsageToday> => {
        const { data, error } = await supabase
            .from('ai_usage_logs')
            .select('total_tokens, cost_usd')
            .gte('created_at', getTodayStart());
        if (error) throw error;
        const rows = data || [];
        return {
            total_tokens: rows.reduce((s, r) => s + (r.total_tokens || 0), 0),
            total_cost_usd: rows.reduce((s, r) => s + (parseFloat(r.cost_usd) || 0), 0),
            request_count: rows.length,
        };
    },

    getAiUsageThisMonth: async (): Promise<AiUsageToday> => {
        const { data, error } = await supabase
            .from('ai_usage_logs')
            .select('total_tokens, cost_usd')
            .gte('created_at', getMonthStart());
        if (error) throw error;
        const rows = data || [];
        return {
            total_tokens: rows.reduce((s, r) => s + (r.total_tokens || 0), 0),
            total_cost_usd: rows.reduce((s, r) => s + (parseFloat(r.cost_usd) || 0), 0),
            request_count: rows.length,
        };
    },

    // ── Service Config ───────────────────────────────────────

    getServiceConfigs: async (): Promise<ServiceConfig[]> => {
        const { data, error } = await supabase
            .from('platform_expense_config')
            .select('*')
            .order('service_name');
        if (error) throw error;
        return (data || []) as ServiceConfig[];
    },

    updateServiceConfig: async (id: string, updates: Partial<ServiceConfig>): Promise<void> => {
        const { data: { user } } = await supabase.auth.getUser();
        const { error } = await supabase
            .from('platform_expense_config')
            .update({ ...updates, updated_at: new Date().toISOString(), updated_by: user?.id })
            .eq('id', id);
        if (error) throw error;
    },

    addServiceConfig: async (data: Omit<ServiceConfig, 'id' | 'updated_at'>): Promise<void> => {
        const { data: { user } } = await supabase.auth.getUser();
        const { error } = await supabase
            .from('platform_expense_config')
            .insert({ ...data, updated_by: user?.id });
        if (error) throw error;
    },

    deleteServiceConfig: async (id: string): Promise<void> => {
        const { error } = await supabase
            .from('platform_expense_config')
            .delete()
            .eq('id', id);
        if (error) throw error;
    },

    // ── Referral Expenses ────────────────────────────────────

    getReferralExpenseSummary: async (): Promise<ReferralExpenseSummary> => {
        const { data, error } = await supabase.rpc('get_referral_expense_summary');
        if (error) throw error;
        return (data || {
            total_earned: 0, total_spent: 0, total_pending: 0, total_paid: 0,
            total_referrals: 0, active_referrals: 0, pending_payouts: 0, paid_payouts: 0,
        }) as ReferralExpenseSummary;
    },

    getTopReferrers: async (limit = 10): Promise<TopReferrer[]> => {
        const { data, error } = await supabase
            .from('affiliate_balances')
            .select('user_id, total_earned, total_spent, pending_bonus, profiles(full_name, avatar_url, username)')
            .order('total_earned', { ascending: false })
            .limit(limit);
        if (error) throw error;
        return (data || []) as unknown as TopReferrer[];
    },

    getReferralMonthly: async (months = 6): Promise<ReferralMonthly[]> => {
        const { data, error } = await supabase.rpc('get_referral_commissions_monthly', { p_months: months });
        if (error) throw error;
        return (data || []) as ReferralMonthly[];
    },

    // ── Overview helpers ─────────────────────────────────────

    getTotalMonthlyServiceCost: async (): Promise<number> => {
        const { data, error } = await supabase
            .from('platform_expense_config')
            .select('monthly_cost_usd')
            .eq('is_active', true);
        if (error) return 0;
        return (data || []).reduce((s, r) => s + (r.monthly_cost_usd || 0), 0);
    },
};
