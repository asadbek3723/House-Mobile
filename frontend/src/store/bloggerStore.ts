import { create } from "zustand";

export interface BloggerEarning {
    id: string;
    source_type: string;
    campaign_id: string | null;
    views_count: number;
    amount: number;
    currency: string;
    status: "pending" | "paid";
    period_start: string;
    period_end: string;
    created_at: string;
}

export interface BloggerPayoutRequest {
    id: string;
    amount: number;
    payment_method: string;
    payment_account: string;
    status: "pending" | "paid" | "rejected";
    admin_note: string | null;
    created_at: string;
    processed_at: string | null;
}

export interface MonetizationApplication {
    id: string;
    status: "pending" | "approved" | "rejected";
    payment_method: string | null;
    payment_account: string | null;
    bank_name: string | null;
    reason: string | null;
    admin_note: string | null;
    is_monetization_enabled: boolean;
    created_at: string;
}

export interface ContentItem {
    id: string;
    title: string;
    type: "post" | "reel";
    thumbnail: string | null;
    views: number;
    likes: number;
    comments: number;
    earnings: number;
    created_at: string;
}

export interface ContentAnalytics {
    id: string;
    title: string;
    daily_views: { date: string; views: number }[];
    total_views: number;
    total_likes: number;
    total_comments: number;
    total_earnings: number;
}

interface BloggerState {
    // Stats
    totalViews: number;
    totalLikes: number;
    totalFollowers: number;
    totalEarnings: number;
    monthlyEarnings: number;

    // Content
    content: ContentItem[];
    contentLoading: boolean;

    // Analytics
    analytics: ContentAnalytics | null;
    analyticsLoading: boolean;

    // Earnings
    earnings: BloggerEarning[];
    earningsLoading: boolean;
    payoutRequests: BloggerPayoutRequest[];

    // Monetization
    monetizationApp: MonetizationApplication | null;
    monetizationLoading: boolean;

    // Actions
    setStats: (stats: Partial<Pick<BloggerState, "totalViews" | "totalLikes" | "totalFollowers" | "totalEarnings" | "monthlyEarnings">>) => void;
    setContent: (content: ContentItem[]) => void;
    setContentLoading: (v: boolean) => void;
    setAnalytics: (a: ContentAnalytics | null) => void;
    setAnalyticsLoading: (v: boolean) => void;
    setEarnings: (e: BloggerEarning[]) => void;
    setEarningsLoading: (v: boolean) => void;
    setPayoutRequests: (r: BloggerPayoutRequest[]) => void;
    setMonetizationApp: (app: MonetizationApplication | null) => void;
    setMonetizationLoading: (v: boolean) => void;
}

export const useBloggerStore = create<BloggerState>((set) => ({
    totalViews: 0,
    totalLikes: 0,
    totalFollowers: 0,
    totalEarnings: 0,
    monthlyEarnings: 0,
    content: [],
    contentLoading: false,
    analytics: null,
    analyticsLoading: false,
    earnings: [],
    earningsLoading: false,
    payoutRequests: [],
    monetizationApp: null,
    monetizationLoading: false,

    setStats: (stats) => set((s) => ({ ...s, ...stats })),
    setContent: (content) => set({ content }),
    setContentLoading: (v) => set({ contentLoading: v }),
    setAnalytics: (analytics) => set({ analytics }),
    setAnalyticsLoading: (v) => set({ analyticsLoading: v }),
    setEarnings: (earnings) => set({ earnings }),
    setEarningsLoading: (v) => set({ earningsLoading: v }),
    setPayoutRequests: (payoutRequests) => set({ payoutRequests }),
    setMonetizationApp: (monetizationApp) => set({ monetizationApp }),
    setMonetizationLoading: (v) => set({ monetizationLoading: v }),
}));
