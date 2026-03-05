import { supabase } from "@/lib/supabase";

export interface BlockUserParams {
    userId: string;
    durationMinutes: number | null; // null = permanent
    reason?: string;
}

export interface BlockContentParams {
    contentId: string;
    contentType: 'product' | 'story' | 'reel';
    durationMinutes: number | null; // null = permanent delete
    reason?: string;
}

export interface AuditLogEntry {
    id: string;
    supervisorId: string;
    supervisorName?: string;
    actionType: string;
    targetType: string;
    targetId: string;
    targetMeta: any;
    reason?: string;
    durationMinutes?: number;
    expiresAt?: string;
    revertedBy?: string;
    revertedAt?: string;
    revertReason?: string;
    createdAt: string;
}

export const supervisorService = {
    // ── Dashboard ────────────────────────────────────────────────────

    getDashboardStats: async () => {
        const { data, error } = await supabase.rpc('get_supervisor_dashboard_stats');
        if (error) throw error;
        return data;
    },

    // ── Users ─────────────────────────────────────────────────────────

    getUsers: async (params: {
        search?: string;
        role?: string;
        isBlocked?: boolean;
        limit?: number;
        offset?: number;
    } = {}) => {
        let query = supabase
            .from('profiles')
            .select('id, full_name, username, email, role, is_blocked, blocked_until, created_at, avatar_url')
            .order('created_at', { ascending: false });

        if (params.search) {
            query = query.or(`full_name.ilike.%${params.search}%,username.ilike.%${params.search}%,email.ilike.%${params.search}%`);
        }
        if (params.role) query = query.eq('role', params.role);
        if (params.isBlocked !== undefined) query = query.eq('is_blocked', params.isBlocked);
        if (params.limit) query = query.limit(params.limit);
        if (params.offset) query = query.range(params.offset, params.offset + (params.limit || 20) - 1);

        const { data, error } = await query;
        if (error) throw error;
        return data || [];
    },

    blockUser: async (params: BlockUserParams) => {
        const { data, error } = await supabase.rpc('block_user_by_supervisor', {
            p_user_id: params.userId,
            p_duration_minutes: params.durationMinutes,
            p_reason: params.reason || null,
        });
        if (error) throw error;

        // Audit log
        await supervisorService.logAction({
            actionType: 'block_user',
            targetType: 'user',
            targetId: params.userId,
            reason: params.reason,
            durationMinutes: params.durationMinutes ?? undefined,
            expiresAt: params.durationMinutes
                ? new Date(Date.now() + params.durationMinutes * 60000).toISOString()
                : undefined,
        });

        return data;
    },

    unblockUser: async (userId: string, reason?: string) => {
        const { data, error } = await supabase.rpc('unblock_user_by_supervisor', {
            p_user_id: userId,
            p_reason: reason || null,
        });
        if (error) throw error;

        await supervisorService.logAction({
            actionType: 'unblock_user',
            targetType: 'user',
            targetId: userId,
            reason,
        });

        return data;
    },

    getUserBlocks: async (userId: string) => {
        const { data, error } = await supabase
            .from('user_blocks')
            .select('*, blocker:blocked_by(full_name, username)')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
    },

    // ── Content ───────────────────────────────────────────────────────

    getContent: async (params: {
        type?: 'product' | 'all';
        search?: string;
        limit?: number;
        offset?: number;
    } = {}) => {
        let query = supabase
            .from('products')
            .select(`
                id, title, price, currency, in_stock, views, created_at, is_on_sale,
                seller:seller_id(full_name, username, avatar_url, role),
                media:product_media(url, type)
            `)
            .order('created_at', { ascending: false });

        if (params.search) {
            query = query.ilike('title', `%${params.search}%`);
        }
        if (params.limit) query = query.limit(params.limit);

        const { data, error } = await query;
        if (error) throw error;
        return data || [];
    },

    blockContent: async (params: BlockContentParams) => {
        const { error } = await supabase
            .from('content_blocks')
            .insert({
                content_id: params.contentId,
                content_type: params.contentType,
                blocked_by: (await supabase.auth.getUser()).data.user?.id,
                reason: params.reason,
                duration_minutes: params.durationMinutes,
                expires_at: params.durationMinutes
                    ? new Date(Date.now() + params.durationMinutes * 60000).toISOString()
                    : null,
            });
        if (error) throw error;

        // products jadvalida ham in_stock=false qilib bloklaymiz
        if (params.contentType === 'product') {
            await supabase.from('products').update({ in_stock: false }).eq('id', params.contentId);
        }

        await supervisorService.logAction({
            actionType: 'block_content',
            targetType: params.contentType,
            targetId: params.contentId,
            reason: params.reason,
            durationMinutes: params.durationMinutes ?? undefined,
        });
    },

    deleteContent: async (contentId: string, contentType: 'product' | 'story' | 'reel', reason?: string) => {
        if (contentType === 'product') {
            const { error } = await supabase.from('products').delete().eq('id', contentId);
            if (error) throw error;
        } else if (contentType === 'story') {
            const { error } = await supabase.from('stories').delete().eq('id', contentId);
            if (error) throw error;
        }

        await supervisorService.logAction({
            actionType: 'delete_content',
            targetType: contentType,
            targetId: contentId,
            reason,
        });
    },

    unblockContent: async (contentId: string) => {
        await supabase
            .from('content_blocks')
            .update({ is_active: false, reverted_by: (await supabase.auth.getUser()).data.user?.id, reverted_at: new Date().toISOString() })
            .eq('content_id', contentId).eq('is_active', true);

        await supabase.from('products').update({ in_stock: true }).eq('id', contentId);

        await supervisorService.logAction({
            actionType: 'unblock_content',
            targetType: 'product',
            targetId: contentId,
        });
    },

    // ── Orders ────────────────────────────────────────────────────────

    getOrders: async (params: { status?: string; limit?: number } = {}) => {
        let query = supabase
            .from('orders')
            .select(`
                id, status, total_amount, created_at,
                buyer:buyer_id(full_name, username),
                seller:seller_id(full_name, username),
                items:order_items(product_id, quantity, price, product:products(title))
            `)
            .order('created_at', { ascending: false });

        if (params.status) query = query.eq('status', params.status);
        if (params.limit) query = query.limit(params.limit);

        const { data, error } = await query;
        if (error) throw error;
        return data || [];
    },

    cancelOrder: async (orderId: string, reason?: string) => {
        // Status ni cancelled ga o'zgartirish — auto-refund trigger ishlaydi
        const { error } = await supabase
            .from('orders')
            .update({ status: 'cancelled', updated_at: new Date().toISOString() })
            .eq('id', orderId);
        if (error) throw error;

        await supervisorService.logAction({
            actionType: 'cancel_order',
            targetType: 'order',
            targetId: orderId,
            reason,
        });
    },

    // ── Analytics ─────────────────────────────────────────────────────

    getAnalyticsOverview: async () => {
        const { data, error } = await supabase
            .from('orders')
            .select('status, total_amount, created_at')
            .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());
        if (error) throw error;
        return data || [];
    },

    // ── Monetization ──────────────────────────────────────────────────

    getPlatformSettings: async () => {
        const { data, error } = await supabase
            .from('monetization_platform_settings')
            .select('*')
            .eq('id', 1)
            .single();
        if (error) throw error;
        return data;
    },

    updateCpvRate: async (type: 'post_ad' | 'reel_boost', rate: number) => {
        const field = type === 'post_ad' ? 'post_ad_cpv_rate' : 'reel_boost_cpv_rate';
        const { error } = await supabase
            .from('monetization_platform_settings')
            .update({ [field]: rate, updated_at: new Date().toISOString() })
            .eq('id', 1);
        if (error) throw error;

        await supervisorService.logAction({
            actionType: 'update_cpv_rate',
            targetType: 'setting',
            targetId: '00000000-0000-0000-0000-000000000001',
            targetMeta: { type, rate },
            reason: `CPV stavka yangilandi: ${type} = ${rate}`,
        });
    },

    getBloggerApplications: async (status?: 'pending' | 'approved' | 'rejected') => {
        let query = supabase
            .from('blogger_monetization_applications')
            .select('*, blogger:blogger_id(full_name, username, avatar_url)')
            .order('created_at', { ascending: false });
        if (status) query = query.eq('status', status);
        const { data, error } = await query;
        if (error) throw error;
        return data || [];
    },

    approveBloggerApplication: async (applicationId: string, bloggerId: string) => {
        const { error } = await supabase
            .from('blogger_monetization_applications')
            .update({ status: 'approved', is_monetization_enabled: true, updated_at: new Date().toISOString() })
            .eq('id', applicationId);
        if (error) throw error;

        // Blogger profilini monetizatsiya yoqish
        await supabase.from('profiles').update({ monetization_enabled: true }).eq('id', bloggerId);

        await supervisorService.logAction({
            actionType: 'approve_blogger',
            targetType: 'blogger_application',
            targetId: applicationId,
            targetMeta: { bloggerId },
        });
    },

    rejectBloggerApplication: async (applicationId: string, reason?: string) => {
        const { error } = await supabase
            .from('blogger_monetization_applications')
            .update({ status: 'rejected', updated_at: new Date().toISOString() })
            .eq('id', applicationId);
        if (error) throw error;

        await supervisorService.logAction({
            actionType: 'reject_blogger',
            targetType: 'blogger_application',
            targetId: applicationId,
            reason,
        });
    },

    // ── Audit Log ─────────────────────────────────────────────────────

    logAction: async (params: {
        actionType: string;
        targetType: string;
        targetId: string;
        targetMeta?: any;
        reason?: string;
        durationMinutes?: number;
        expiresAt?: string;
    }) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        await supabase.from('supervisor_audit_logs').insert({
            supervisor_id: user.id,
            action_type: params.actionType,
            target_type: params.targetType,
            target_id: params.targetId,
            target_meta: params.targetMeta || null,
            reason: params.reason || null,
            duration_minutes: params.durationMinutes || null,
            expires_at: params.expiresAt || null,
        });
    },

    getMyAuditLogs: async (params: { limit?: number; offset?: number } = {}) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return [];

        let query = supabase
            .from('supervisor_audit_logs')
            .select('*, supervisor:supervisor_id(full_name, username, avatar_url)')
            .eq('supervisor_id', user.id)
            .order('created_at', { ascending: false });

        if (params.limit) query = query.limit(params.limit);

        const { data, error } = await query;
        if (error) throw error;
        return data || [];
    },

    // Admin uchun — barcha supervisorlar loglari
    getAllAuditLogs: async (params: { supervisorId?: string; actionType?: string; limit?: number } = {}) => {
        let query = supabase
            .from('supervisor_audit_logs')
            .select('*, supervisor:supervisor_id(full_name, username, avatar_url)')
            .order('created_at', { ascending: false });

        if (params.supervisorId) query = query.eq('supervisor_id', params.supervisorId);
        if (params.actionType) query = query.eq('action_type', params.actionType);
        if (params.limit) query = query.limit(params.limit);

        const { data, error } = await query;
        if (error) throw error;
        return data || [];
    },

    // Admin harakatni bekor qiladi
    revertAction: async (logId: string, revertReason?: string) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { error } = await supabase
            .from('supervisor_audit_logs')
            .update({
                reverted_by: user.id,
                reverted_at: new Date().toISOString(),
                revert_reason: revertReason || null,
            })
            .eq('id', logId);
        if (error) throw error;
    },
};
