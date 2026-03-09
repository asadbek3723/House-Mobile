import { supabase } from "@/lib/supabase";
import { handleError } from "@/lib/errorHandler";

// Interfaces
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

const UPSTASH_URL = import.meta.env.VITE_UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = import.meta.env.VITE_UPSTASH_REDIS_REST_TOKEN;
const CACHE_KEY = "dashboard_stats_cache";

/**
 * Helper to fetch from Upstash Redis REST API
 */
async function getRedisCache(): Promise<DashboardStats | null> {
    if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
    try {
        const res = await fetch(`${UPSTASH_URL}/get/${CACHE_KEY}`, {
            headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
        });
        if (!res.ok) return null;
        const json = await res.json();
        if (json.result) {
            return JSON.parse(json.result) as DashboardStats;
        }
    } catch (err) {
        console.error("Redis Cache O'qishda xatolik:", err);
    }
    return null;
}

/**
 * Helper to set to Upstash Redis REST API (Cache for 5 mins / 300s)
 */
async function setRedisCache(data: DashboardStats): Promise<void> {
    if (!UPSTASH_URL || !UPSTASH_TOKEN) return;
    try {
        const val = JSON.stringify(data);
        await fetch(`${UPSTASH_URL}/set/${CACHE_KEY}?EX=300`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${UPSTASH_TOKEN}`,
                "Content-Type": "application/json"
            },
            body: val,
        });
    } catch (err) {
        console.error("Redis Cache Yozishda xatolik:", err);
    }
}

export const dashboardService = {
    /**
     * Get Super-App Dashboard Stats with Fallback Cache Mechanism
     */
    getStats: async (): Promise<DashboardResponse> => {
        try {
            // 1. Odatda faqatgina backendga so'rov tashlaymiz
            const { data, error } = await supabase.rpc('get_superapp_dashboard_stats');

            if (error) {
                throw error;
            }

            const stats = data as DashboardStats;
            // Keshni yozib qo'yamiz (orqa fonda)
            setRedisCache(stats);

            return { data: stats, fromCache: false };

        } catch (err: any) {
            console.error("Dashboard API Error, checking cache:", err);
            // Backend ishlamasa yoki xato bersa keshdan qidiramiz
            const cachedData = await getRedisCache();

            if (cachedData) {
                return {
                    data: cachedData,
                    fromCache: true,
                    error: "Jonli ma'lumot olish markazida xatolik yuz berdi. Eskirgan ma'lumotlar ko'rsatilmoqda."
                };
            }

            // Hech qanaqa ma'lumot topilmasa xatoni yuqoriga uzatamiz
            handleError(err, 'dashboardService.getStats');
            return { data: null, fromCache: false, error: err.message || "Tizim xatoligi" };
        }
    }
};
