import { supabase } from "@/lib/supabase";
import { handleError } from "@/lib/errorHandler";

// ─── Interfaces ───────────────────────────────────────────────────────────────

export interface DashboardStats {
    today_gmv: number;
    today_revenue: number;
    today_orders: number;
    urgent_alerts: number;
    system_status: string;
}

export interface DashboardResponse {
    data: DashboardStats | null;
    fromCache: boolean;
    error?: string;
}

export interface AlertCenterData {
    pending_applications: number;
    pending_support: number;
    pending_moderation: number;
    pending_orders: number;
}

export interface AuditLogEntry {
    id: string;
    action: string;
    entity_type: string;
    entity_id: string;
    created_at: string;
    supervisor_id: string;
    profiles?: { full_name: string; role: string };
}

export interface TopSeller {
    id: string;
    full_name: string;
    avatar_url?: string;
    orders_today: number;
    gmv_today: number;
}

// ─── Cache helpers (Upstash Redis REST) ──────────────────────────────────────

const UPSTASH_URL = import.meta.env.VITE_UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = import.meta.env.VITE_UPSTASH_REDIS_REST_TOKEN;
const CACHE_KEY = "dashboard_stats_cache";

async function getRedisCache(): Promise<DashboardStats | null> {
    if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
    try {
        const res = await fetch(`${UPSTASH_URL}/get/${CACHE_KEY}`, {
            headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
        });
        if (!res.ok) return null;
        const json = await res.json();
        if (json.result) return JSON.parse(json.result) as DashboardStats;
    } catch (err) {
        console.error("Redis Cache O'qishda xatolik:", err);
    }
    return null;
}

async function setRedisCache(data: DashboardStats): Promise<void> {
    if (!UPSTASH_URL || !UPSTASH_TOKEN) return;
    try {
        await fetch(`${UPSTASH_URL}/set/${CACHE_KEY}?EX=300`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${UPSTASH_TOKEN}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
        });
    } catch (err) {
        console.error("Redis Cache Yozishda xatolik:", err);
    }
}

// ─── Service ──────────────────────────────────────────────────────────────────

export const dashboardService = {
    /** Core KPI stats with Redis fallback cache */
    getStats: async (): Promise<DashboardResponse> => {
        try {
            const { data, error } = await supabase.rpc('get_superapp_dashboard_stats');
            if (error) throw error;
            const stats = data as DashboardStats;
            setRedisCache(stats);
            return { data: stats, fromCache: false };
        } catch (err: any) {
            console.error("Dashboard API Error, checking cache:", err);
            const cachedData = await getRedisCache();
            if (cachedData) {
                return {
                    data: cachedData,
                    fromCache: true,
                    error: "Jonli ma'lumot olishda xatolik. Eskirgan ma'lumotlar ko'rsatilmoqda.",
                };
            }
            handleError(err, 'dashboardService.getStats');
            return { data: null, fromCache: false, error: err.message || "Tizim xatoligi" };
        }
    },

    /** Alert center: pending counts from multiple tables */
    getAlertCenterData: async (): Promise<AlertCenterData> => {
        const today = new Date().toISOString().split('T')[0];

        const [applicationsRes, supportRes, moderationRes, ordersRes] = await Promise.allSettled([
            supabase
                .from('applications')
                .select('id', { count: 'exact', head: true })
                .eq('status', 'pending'),
            supabase
                .from('support_tickets')
                .select('id', { count: 'exact', head: true })
                .eq('status', 'open'),
            supabase
                .from('products')
                .select('id', { count: 'exact', head: true })
                .eq('status', 'pending'),
            supabase
                .from('orders')
                .select('id', { count: 'exact', head: true })
                .eq('status', 'pending')
                .gte('created_at', today),
        ]);

        return {
            pending_applications: applicationsRes.status === 'fulfilled' ? (applicationsRes.value.count ?? 0) : 0,
            pending_support: supportRes.status === 'fulfilled' ? (supportRes.value.count ?? 0) : 0,
            pending_moderation: moderationRes.status === 'fulfilled' ? (moderationRes.value.count ?? 0) : 0,
            pending_orders: ordersRes.status === 'fulfilled' ? (ordersRes.value.count ?? 0) : 0,
        };
    },

    /** Recent audit log entries (last 6) */
    getRecentAuditLogs: async (): Promise<AuditLogEntry[]> => {
        try {
            const { data, error } = await supabase
                .from('supervisor_audit_logs')
                .select('id, action, entity_type, entity_id, created_at, supervisor_id, profiles!supervisor_id(full_name, role)')
                .order('created_at', { ascending: false })
                .limit(6);
            if (error || !data) return [];
            return data as AuditLogEntry[];
        } catch {
            return [];
        }
    },

    /** Weekly revenue from real orders (last 7 days) */
    getWeeklyRevenue: async (): Promise<{ day: string; gmv: number; revenue: number }[]> => {
        try {
            const WEEK_DAYS_UZ = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];
            const result: { day: string; gmv: number; revenue: number }[] = [];
            const now = new Date();

            for (let i = 6; i >= 0; i--) {
                const date = new Date(now);
                date.setDate(date.getDate() - i);
                const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).toISOString();
                const dayEnd = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).toISOString();

                const { data } = await supabase
                    .from('orders')
                    .select('total_price')
                    .gte('created_at', dayStart)
                    .lt('created_at', dayEnd)
                    .not('status', 'eq', 'cancelled');

                const gmv = (data || []).reduce((sum, o) => sum + (o.total_price || 0), 0);
                result.push({
                    day: WEEK_DAYS_UZ[date.getDay()],
                    gmv,
                    revenue: Math.round(gmv * 0.1), // 10% platform commission
                });
            }
            return result;
        } catch {
            return [];
        }
    },

    /** Funnel data from real counts */
    getFunnelData: async (): Promise<{ name: string; value: number; color: string }[]> => {
        try {
            const [viewsRes, cartRes, ordersRes] = await Promise.allSettled([
                supabase.from('products').select('views'),
                supabase.from('cart_items').select('id', { count: 'exact', head: true }),
                supabase.from('orders').select('id', { count: 'exact', head: true }),
            ]);

            const totalViews = viewsRes.status === 'fulfilled'
                ? (viewsRes.value.data || []).reduce((s, p) => s + (p.views || 0), 0)
                : 0;
            const cartCount = cartRes.status === 'fulfilled' ? (cartRes.value.count ?? 0) : 0;
            const ordersCount = ordersRes.status === 'fulfilled' ? (ordersRes.value.count ?? 0) : 0;
            const detailViews = Math.round(totalViews * 0.5); // estimate ~50% of views go to detail

            return [
                { name: "Ko'rdi", value: totalViews, color: "#3B82F6" },
                { name: "Mahsulotga kirdi", value: detailViews, color: "#6366F1" },
                { name: "Savatga qo'shdi", value: cartCount, color: "#8B5CF6" },
                { name: "Xarid qildi", value: ordersCount, color: "#10B981" },
            ];
        } catch {
            return [];
        }
    },

    /** Hourly order activity for today */
    getHourlyActivity: async (): Promise<{ hour: string; users: number }[]> => {
        try {
            const today = new Date().toISOString().split('T')[0];
            const { data } = await supabase
                .from('orders')
                .select('created_at')
                .gte('created_at', today);

            const hourMap: Record<number, number> = {};
            for (let h = 0; h < 24; h++) hourMap[h] = 0;
            for (const order of data || []) {
                const hour = new Date(order.created_at).getHours();
                hourMap[hour]++;
            }

            return Object.entries(hourMap).map(([h, count]) => ({
                hour: `${h.padStart(2, '0')}:00`,
                users: count,
            }));
        } catch {
            return [];
        }
    },

    /** Top sellers by orders today (mock if view not available) */
    getTopSellers: async (): Promise<TopSeller[]> => {
        try {
            const today = new Date().toISOString().split('T')[0];
            const { data, error } = await supabase
                .from('orders')
                .select('seller_id, total_price, profiles!seller_id(full_name, avatar_url)')
                .gte('created_at', today)
                .eq('status', 'completed');

            if (error || !data) throw new Error();

            // Aggregate by seller
            const map: Record<string, TopSeller> = {};
            for (const row of data as any[]) {
                const sid = row.seller_id;
                if (!map[sid]) {
                    map[sid] = {
                        id: sid,
                        full_name: row.profiles?.full_name ?? 'Seller',
                        avatar_url: row.profiles?.avatar_url,
                        orders_today: 0,
                        gmv_today: 0,
                    };
                }
                map[sid].orders_today++;
                map[sid].gmv_today += row.total_price ?? 0;
            }

            return Object.values(map)
                .sort((a, b) => b.gmv_today - a.gmv_today)
                .slice(0, 5);
        } catch {
            return [];
        }
    },
};
