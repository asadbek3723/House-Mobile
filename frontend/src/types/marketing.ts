export interface TelegramUser {
    id: string;
    user_id: string;
    telegram_chat_id: number;
    telegram_username?: string;
    first_name?: string;
    last_name?: string;
    photo_url?: string;
    is_blocked: boolean;
    notification_settings: {
        orders: boolean;
        marketing: boolean;
        security: boolean;
    };
    created_at: string;
    updated_at: string;
}

// ============================================
// AFFILIATE MARKETING TYPES
// ============================================

export interface Referral {
    id: string;
    referrer_id: string;
    referred_user_id: string | null;
    referral_code: string;
    status: 'pending' | 'registered' | 'phone_verified' | 'active' | 'expired' | 'flagged';
    registration_bonus: number;
    bonus_activated: boolean;
    phone_verified: boolean;
    device_fingerprint?: string;
    ip_address?: string;
    commission_expires_at?: string;
    first_order_id?: string;
    created_at: string;
    completed_at?: string;
    referrer?: {
        full_name: string;
        avatar_url: string;
    };
    referred_user?: {
        full_name: string;
        avatar_url: string;
    };
}

export interface ReferralSettings {
    id: string;
    registration_bonus: number;
    min_activation_order: number;
    commission_duration_months: number;
    max_referrals_per_day: number;
    min_balance_to_use: number;
    max_discount_percent: number;
    cookie_duration_days: number;
    is_active: boolean;
    updated_at: string;
    updated_by?: string;
}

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
    referral_id: string;
    order_id: string;
    referrer_id: string;
    referred_user_id: string;
    order_amount: number;
    product_category: string;
    commission_rate: number;
    commission_amount: number;
    is_first_order: boolean;
    status: 'pending' | 'completed' | 'reversed' | 'expired';
    created_at: string;
    completed_at?: string;
    reversed_at?: string;
    reversal_reason?: string;
    referred_user_name?: string;
}

export interface CommissionRate {
    id: string;
    category: string;
    first_order_rate: number;
    recurring_rate: number;
    is_active: boolean;
}

export interface FraudLog {
    id: string;
    user_id: string;
    event_type: 'self_referral' | 'duplicate_device' | 'rate_limit_exceeded' | 'duplicate_card' | 'suspicious_order' | 'manual_flag' | 'bonus_abuse';
    severity: 'low' | 'medium' | 'high' | 'critical';
    details: Record<string, unknown>;
    ip_address?: string;
    device_fingerprint?: string;
    is_resolved: boolean;
    resolved_by?: string;
    resolved_at?: string;
    resolution_notes?: string;
    created_at: string;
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

// ============================================
// EXISTING TYPES (unchanged)
// ============================================

export interface Badge {
    id: string;
    name: string;
    name_uz?: string;
    description?: string;
    description_uz?: string;
    icon_url?: string;
    color: string;
    criteria?: BadgeCriteria;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface BadgeCriteria {
    type: 'order_count' | 'review_count' | 'account_age_days' | 'sales_count' | 'manual';
    value: number | null;
}

export interface UserBadge {
    id: string;
    user_id: string;
    badge_id: string;
    awarded_at: string;
    awarded_by?: string;
    badge?: Badge;
}

export interface Story {
    id: string;
    user_id: string;
    media_url: string;
    media_type: 'image' | 'video';
    thumbnail_url?: string;
    caption?: string;
    link_url?: string;
    link_product_id?: string;
    view_count: number;
    is_active: boolean;
    is_featured: boolean;
    expires_at: string;
    created_at: string;
    user?: {
        full_name: string;
        avatar_url: string;
        is_verified?: boolean;
        role?: string;
    };
    is_viewed?: boolean;
}

export interface StoryView {
    id: string;
    story_id: string;
    viewer_id: string;
    viewed_at: string;
}

// Feature Flags
export interface FeatureFlag {
    id: string;
    key: string;
    name: string;
    name_uz?: string;
    description?: string;
    is_enabled: boolean;
    config: Record<string, unknown>;
    updated_at: string;
    updated_by?: string;
}

export type FeatureFlagKey =
    | 'stories'
    | 'referrals'
    | 'telegram_bot'
    | 'push_notifications'
    | 'voice_search'
    | 'one_click_checkout'
    | 'gamification'
    | 'smart_search';

// Push Notifications
export interface PushSubscription {
    id: string;
    user_id: string;
    fcm_token: string;
    device_type: 'web' | 'android' | 'ios';
    device_info?: Record<string, unknown>;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface PushCampaign {
    id: string;
    title: string;
    body: string;
    image_url?: string;
    link_url?: string;
    target_audience: 'all' | 'active' | 'inactive' | 'buyers' | 'sellers';
    target_filter?: {
        inactive_days?: number;
        min_orders?: number;
        has_cart?: boolean;
    };
    status: 'draft' | 'scheduled' | 'sent' | 'cancelled';
    scheduled_at?: string;
    sent_at?: string;
    sent_count: number;
    open_count: number;
    click_count: number;
    created_by?: string;
    created_at: string;
}

// Content Moderation
export type ContentType = 'story' | 'reel' | 'review' | 'product' | 'comment' | 'user';
export type ReportReason = 'spam' | 'inappropriate' | 'harassment' | 'fake' | 'copyright' | 'other';
export type ReportStatus = 'pending' | 'reviewed' | 'resolved' | 'dismissed';

export interface ContentReport {
    id: string;
    reporter_id: string;
    content_type: ContentType;
    content_id: string;
    reason: ReportReason;
    details?: string;
    status: ReportStatus;
    resolution_notes?: string;
    resolved_by?: string;
    resolved_at?: string;
    created_at: string;
    reporter?: {
        full_name: string;
        avatar_url: string;
    };
}

// Marketing Stats
export interface MarketingStats {
    totalReferrals: number;
    totalBotUsers: number;
    activeStories: number;
    totalOrders: number;
    completedReferrals?: number;
    pendingReferrals?: number;
    totalRewardsGiven?: number;
    pushSubscriptions?: number;
    pendingReports?: number;
}

// Price History
export interface ProductPriceHistory {
    id: string;
    product_id: string;
    old_price: number;
    new_price: number;
    changed_at: string;
}
