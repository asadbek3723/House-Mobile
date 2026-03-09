/**
 * CENTRALIZED SEARCH SERVICE
 * 
 * Barcha qidiruv funksiyalari shu yerda — server-side Supabase query.
 * Client-side filtrlash ISHLATILMAYDI. Har bir qidiruv to'g'ridan-to'g'ri
 * ma'lumotlar bazasida bajariladi.
 */

import { supabase } from "@/lib/supabase";
import { Product } from "@/types/product";
import { PublicPost } from "@/services/api/posts";
import { SupabaseProductWithRelations, SupabaseProductMedia, SupabasePublicPostWithAuthor } from "@/types/api";
import { mapSupabaseProductsToProducts } from "@/lib/productMapper";
import { socialService } from "@/services/api/social";

// ======================== TYPES ========================

export interface SearchFilters {
    category?: string;
    brands?: string[];          // ['Apple', 'Samsung']
    conditions?: string[];      // ['new', 'used_excellent']
    location?: string;
    minPrice?: number;
    maxPrice?: number;
    deliveryOnly?: boolean;
    sortBy?: 'price_asc' | 'price_desc' | 'newest' | 'popular' | 'relevant';
}

export interface SearchResultItem {
    id: string;
    type: 'product' | 'post' | 'reel' | 'user';
    title: string;
    subtitle?: string;
    imageUrl?: string;
    url: string;
}

export interface ReelSearchResult {
    id: string;
    title: string;
    thumbnailUrl?: string;
    videoUrl: string;
    authorName?: string;
    likes: number;
    views: number;
    productId: string;
    stockCount?: number | null;
    inStock?: boolean;
}

// ======================== TRENDING (static for now) ========================

const TRENDING_SEARCHES = [
    "iPhone",
    "Samsung",
    "Xiaomi",
    "Noutbuk",
    "AirPods",
    "Smartfon",
    "Planshet",
    "Smart soat",
    "Naushnik",
    "Zaryadka",
];

// ======================== HELPERS ========================

export const getImageUrl = (path: string | null) => {
    if (!path) return undefined;
    if (path.startsWith('http')) return path;

    // Supabase path formats: 'bucket/path/to/file'
    const buckets = ['product-media', 'avatars', 'banners', 'posts'];
    const hasBucket = buckets.some(b => path.startsWith(b + '/'));

    if (hasBucket) {
        return `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/${path}`;
    }

    // Default to product-media for legacy or simplified paths
    return `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/product-media/${path}`;
};

// ======================== SEARCH SERVICE ========================

export const searchService = {
    /**
     * Server-side mahsulot qidirish — search_products_advanced RPC
     * brand, condition, location, price_range, delivery filtrlar bilan
     */
    searchProducts: async (
        query: string,
        filters?: SearchFilters,
        limit = 20,
        offset = 0
    ): Promise<{ products: Product[]; total: number }> => {
        try {
            // Kengaytirilgan RPC ni ishlatamiz
            const { data, error } = await supabase.rpc('search_products_advanced', {
                p_query:         query.trim(),
                p_category:      filters?.category ?? null,
                p_brands:        filters?.brands && filters.brands.length > 0 ? filters.brands : null,
                p_conditions:    filters?.conditions && filters.conditions.length > 0 ? filters.conditions : null,
                p_location:      filters?.location ?? null,
                p_min_price:     filters?.minPrice ?? null,
                p_max_price:     filters?.maxPrice ?? null,
                p_delivery_only: filters?.deliveryOnly ?? false,
                p_sort:          filters?.sortBy === 'relevant' ? 'relevant'
                                 : filters?.sortBy ?? 'newest',
                p_limit:         limit,
                p_offset:        offset,
            });

            if (error) throw error;

            const rows = (data ?? []) as Array<Record<string, unknown>>;
            const total = rows.length > 0 ? Number((rows[0] as any).total_count ?? 0) : 0;

            // Minimal mapping (RPC returns flat row)
            const products: Product[] = rows.map(row => ({
                id:               String(row.id),
                title:            String(row.title ?? ''),
                description:      String(row.description ?? ''),
                price:            Number(row.price ?? 0),
                priceMin:         row.price_min != null ? Number(row.price_min) : undefined,
                priceMax:         row.price_max != null ? Number(row.price_max) : undefined,
                currency:         String(row.currency ?? 'UZS'),
                category:         String(row.category ?? ''),
                brand:            row.brand ? String(row.brand) : undefined,
                condition:        row.condition as any,
                inStock:          Boolean(row.in_stock),
                stockCount:       row.stock_count != null ? Number(row.stock_count) : null,
                location:         row.location ? String(row.location) : undefined,
                warranty:         row.warranty ? String(row.warranty) : undefined,
                deliveryAvailable: Boolean(row.delivery_available),
                deliveryPrice:    row.delivery_price != null ? Number(row.delivery_price) : undefined,
                tags:             Array.isArray(row.tags) ? row.tags as string[] : [],
                specs:            (row.specs as Record<string, string> | null) ?? undefined,
                views:            Number(row.views ?? 0),
                sellerId:         String(row.seller_id ?? ''),
                createdAt:        String(row.created_at ?? ''),
                images:           row.thumbnail_url ? [getImageUrl(String(row.thumbnail_url)) ?? ''].filter(Boolean) : [],
                videoUrl:         row.video_url ? getImageUrl(String(row.video_url)) : undefined,
            }));

            return { products, total };
        } catch {
            // Fallback: ILIKE query
            return searchService._searchProductsFallback(query, filters, limit, offset);
        }
    },

    /** Fallback: simple ILIKE when RPC not yet deployed */
    _searchProductsFallback: async (
        query: string,
        filters?: SearchFilters,
        limit = 20,
        offset = 0
    ): Promise<{ products: Product[]; total: number }> => {
        if (!query.trim() && !filters?.category) return { products: [], total: 0 };

        let dbQuery = supabase
            .from('products')
            .select(`*, product_media(*), profiles!seller_id(id, full_name, avatar_url, role)`, { count: 'exact' })
            .eq('status', 'active');

        if (query.trim()) {
            dbQuery = dbQuery.or(`title.ilike.*${query}*,description.ilike.*${query}*,brand.ilike.*${query}*`);
        }
        if (filters?.category) dbQuery = dbQuery.eq('category', filters.category);
        if (filters?.location) dbQuery = dbQuery.ilike('location', `%${filters.location}%`);
        if (filters?.conditions?.length) dbQuery = dbQuery.in('condition', filters.conditions);
        if (filters?.minPrice !== undefined) dbQuery = dbQuery.gte('price', filters.minPrice);
        if (filters?.maxPrice !== undefined) dbQuery = dbQuery.lte('price', filters.maxPrice);
        if (filters?.deliveryOnly) dbQuery = dbQuery.eq('delivery_available', true);

        switch (filters?.sortBy) {
            case 'price_asc':  dbQuery = dbQuery.order('price', { ascending: true }); break;
            case 'price_desc': dbQuery = dbQuery.order('price', { ascending: false }); break;
            case 'popular':    dbQuery = dbQuery.order('views', { ascending: false, nullsFirst: false }); break;
            default:           dbQuery = dbQuery.order('created_at', { ascending: false }); break;
        }

        dbQuery = dbQuery.range(offset, offset + limit - 1);
        const { data, error, count } = await dbQuery;
        if (error) throw error;

        return {
            products: mapSupabaseProductsToProducts(data as SupabaseProductWithRelations[]),
            total: count || 0,
        };
    },

    /**
     * Server-side post qidirish — ILIKE title + content
     */
    searchPosts: async (query: string, limit = 20): Promise<PublicPost[]> => {
        if (!query.trim()) return [];

        const { data, error } = await supabase
            .from('public_posts')
            .select(`
                *,
                profiles!author_id(id, full_name, avatar_url, role, telegram, instagram, facebook, youtube)
            `)
            .or(`title.ilike.*${query}*,content.ilike.*${query}*`)
            .order('created_at', { ascending: false })
            .limit(limit);

        if (error) throw error;

        return (data as SupabasePublicPostWithAuthor[]).map((p) => ({
            id: p.id,
            author_id: p.author_id,
            content: p.content,
            title: p.title ?? undefined,
            category: p.category,
            views: p.views,
            created_at: p.created_at,
            mediaUrl: getImageUrl(p.media_url),
            mediaType: p.media_type ?? undefined,
            author: p.profiles ? {
                id: p.profiles.id,
                fullName: p.profiles.full_name ?? '',
                avatarUrl: p.profiles.avatar_url ?? undefined,
                role: p.profiles.role,
                telegram: p.profiles.telegram ?? undefined,
                instagram: p.profiles.instagram ?? undefined,
                facebook: p.profiles.facebook ?? undefined,
                youtube: p.profiles.youtube ?? undefined,
            } : undefined,
        }));
    },

    /**
     * Server-side reel qidirish — video media bo'lgan mahsulotlar
     */
    searchReels: async (query: string, limit = 20): Promise<ReelSearchResult[]> => {
        if (!query.trim()) return [];

        const { data, error } = await supabase
            .from('products')
            .select(`
                *,
                product_media!inner(*),
                profiles!seller_id(id, full_name, avatar_url, role)
            `)
            .eq('product_media.type', 'video')
            .or(`title.ilike.*${query}*,description.ilike.*${query}*`)
            .order('created_at', { ascending: false })
            .limit(limit);

        if (error) throw error;

        return (data as SupabaseProductWithRelations[])
            .filter((p) => {
                const media = Array.isArray(p.product_media) ? p.product_media : (p.product_media ? [p.product_media] : []);
                return media.some((m: SupabaseProductMedia) => m.type === 'video');
            })
            .map((p) => {
                const media = Array.isArray(p.product_media) ? p.product_media : (p.product_media ? [p.product_media] : []);
                const videoMedia = media.find((m: SupabaseProductMedia) => m.type === 'video');
                const imageMedia = media.find((m: SupabaseProductMedia) => m.type === 'image');

                return {
                    id: p.id,
                    title: p.title,
                    thumbnailUrl: getImageUrl(videoMedia?.thumbnail_url ?? imageMedia?.url ?? null) || getImageUrl(videoMedia?.url ?? null),
                    videoUrl: getImageUrl(videoMedia?.url ?? null) || '',
                    authorName: p.profiles?.full_name ?? undefined,
                    likes: 0,
                    views: p.views ?? 0,
                    productId: p.id,
                };
            });
    },

    /**
     * Foydalanuvchilarni qidirish — mavjud socialService.searchUsers'ni ishlatadi
     */
    searchUsers: async (query: string, limit: number = 20) => {
        return socialService.searchUsers(query, limit);
    },

    /**
     * Global search: Faqat Reels + Posts (products chiqmaydi)
     * FTS search_content RPC ishlatadi, ILIKE fallback bilan.
     */
    searchContent: async (
        query: string,
        type: 'all' | 'reel' | 'post' = 'all',
        sort: 'relevance' | 'recent' | 'views' = 'relevance',
        limit = 30
    ): Promise<{
        reels: ReelSearchResult[];
        posts: PublicPost[];
    }> => {
        if (!query.trim()) return { reels: [], posts: [] };

        try {
            const { data, error } = await supabase.rpc('search_content', {
                p_query: query,
                p_type: type,
                p_limit: Math.floor(limit),
                p_offset: 0,
                p_sort: sort,
            });

            if (error) throw error;

            const reels: ReelSearchResult[] = [];
            const posts: PublicPost[] = [];

            for (const item of (data || [])) {

                if (item.result_type === 'reel') {
                    const videoUrl = item.video_url ? getImageUrl(item.video_url) : '';
                    const thumbnail = getImageUrl(item.thumbnail) || videoUrl || '';
                    reels.push({
                        id: item.id,
                        title: item.title,
                        thumbnailUrl: thumbnail,
                        videoUrl: videoUrl || '',
                        authorName: item.author_name || undefined,
                        likes: 0,
                        views: Number(item.views_count) || 0,
                        productId: item.id,
                        authorAvatar: item.author_avatar ? getImageUrl(item.author_avatar) : undefined,
                        stockCount: item.stock_count,
                        in_stock: item.in_stock,
                    } as any);
                }
                else if (item.result_type === 'post') {
                    posts.push({
                        id: item.id,
                        author_id: '',
                        content: '',
                        title: item.title,
                        views: Number(item.views_count) || 0,
                        created_at: item.created_at,
                        mediaUrl: getImageUrl(item.thumbnail),
                        author: item.author_name ? {
                            id: '',
                            fullName: item.author_name,
                            avatarUrl: item.author_avatar ? getImageUrl(item.author_avatar) : undefined,
                            role: 'user', // Default role to fix lint
                        } : undefined,
                    } as any);
                }
            }

            return { reels, posts };
        } catch {
            // Fallback to ILIKE if FTS not available
            const [posts, reels] = await Promise.all([
                type !== 'reel' ? searchService.searchPosts(query, 20) : Promise.resolve([]),
                type !== 'post' ? searchService.searchReels(query, 20) : Promise.resolve([]),
            ]);
            return { reels, posts };
        }
    },

    /**
     * Trending topics — DB dan (tags field asosida)
     */
    getTrendingTopics: async (): Promise<string[]> => {
        try {
            const { data } = await supabase.rpc('get_trending_topics', { p_limit: 10 });
            if (data && data.length > 0) {
                return data.map((d: { topic: string }) => d.topic);
            }
        } catch {
            // fallback
        }
        return TRENDING_SEARCHES;
    },

    /**
     * Barcha turlarni parallel qidirish (legacy, faqat /products sahifasi uchun)
     */
    searchAll: async (query: string) => {
        if (!query.trim()) return { products: [], posts: [], reels: [], users: [] };

        const [productsResult, users] = await Promise.all([
            searchService.searchProducts(query, undefined, 6),
            searchService.searchUsers(query, 6),
        ]);
        const { reels, posts } = await searchService.searchContent(query, 'all', 'relevance', 6);

        return {
            products: productsResult.products,
            posts,
            reels,
            users,
        };
    },

    /**
     * Trend qidiruvlarni qaytarish (statik fallback)
     */
    getTrendingSearches: (): string[] => {
        return TRENDING_SEARCHES;
    },

    /**
     * Server-side qidiruv takliflari (YouTube kabi)
     * Faqat sarlavhalarni (title) qaytaradi.
     */
    searchSuggestions: async (query: string, limit = 8): Promise<string[]> => {
        if (!query.trim() || query.length < 1) return [];

        try {
            const q = query.toLowerCase().trim();

            // Parallel ravishda mahsulotlar va postlardan sarlavhalarni olamiz
            const [productsRes, postsRes] = await Promise.all([
                supabase
                    .from('products')
                    .select('title')
                    .ilike('title', `*${q}*`)
                    .eq('status', 'active')
                    .limit(20),
                supabase
                    .from('public_posts')
                    .select('title')
                    .ilike('title', `*${q}*`)
                    .limit(20)
            ]);

            const dbTitles = [
                ...(productsRes.data?.map(p => p.title) || []),
                ...(postsRes.data?.map(p => p.title) || [])
            ].filter(Boolean);

            // Aqlli takliflar mantiqi:
            // 1. Agar foydalanuvchi "ip" deb yozsa, bizda TRENDING ichida "iPhone" bor. 
            // 2. Biz foydalanuvchi so'zini prefix sifatida tekshiramiz.
            const suggestions: string[] = [];
            const seen = new Set<string>();

            // TRENDING_SEARCHES ichidan boshlanishiga qarab takliflar (ip -> iPhone)
            TRENDING_SEARCHES.forEach(t => {
                if (t.toLowerCase().startsWith(q)) {
                    const norm = t.trim();
                    if (!seen.has(norm.toLowerCase())) {
                        seen.add(norm.toLowerCase());
                        suggestions.push(norm);
                    }
                }
            });

            // Bazadagi sarlavhalardan aqlli qisqartmalar (iPhone 15 Pro Max -> iPhone 15)
            dbTitles.forEach(title => {
                const words = title.split(/\s+/);
                // Har bir so'z birikmasini tekshiramiz (masalan: "iPhone 15")
                for (let i = 1; i <= Math.min(words.length, 3); i++) {
                    const phrase = words.slice(0, i).join(' ');
                    if (phrase.toLowerCase().includes(q)) {
                        const norm = phrase.trim();
                        if (!seen.has(norm.toLowerCase())) {
                            seen.add(norm.toLowerCase());
                            suggestions.push(norm);
                        }
                    }
                }

                // To'liq sarlavhani ham qo'shamiz agar juda uzun bo'lmasa
                if (title.length < 40 && !seen.has(title.toLowerCase())) {
                    seen.add(title.toLowerCase());
                    suggestions.push(title.trim());
                }
            });

            // Agar hali ham kam bo'lsa, trending ichidan shunchaki o'z ichiga olganlarni qo'shamiz
            TRENDING_SEARCHES.forEach(t => {
                if (suggestions.length < limit && t.toLowerCase().includes(q) && !seen.has(t.toLowerCase())) {
                    seen.add(t.toLowerCase());
                    suggestions.push(t.trim());
                }
            });

            return suggestions.slice(0, limit);
        } catch (error) {
            console.error("Search suggestions error:", error);
            return [];
        }
    },

    /**
     * Autocomplete uchun — tarix + trending + server-side suggestions'dan filter
     */
    getAutocompleteSuggestions: (query: string, history: string[]): string[] => {
        if (!query.trim()) return [];

        const q = query.toLowerCase().trim();
        const suggestions: string[] = [];
        const seen = new Set<string>();

        // 1. Tarixdan boshlanishiga qarab (ip -> iphone)
        history.forEach(h => {
            if (h.toLowerCase().startsWith(q)) {
                if (!seen.has(h.toLowerCase())) {
                    seen.add(h.toLowerCase());
                    suggestions.push(h);
                }
            }
        });

        // 2. Trending ichidan boshlanishiga qarab
        TRENDING_SEARCHES.forEach(t => {
            if (t.toLowerCase().startsWith(q)) {
                if (!seen.has(t.toLowerCase())) {
                    seen.add(t.toLowerCase());
                    suggestions.push(t);
                }
            }
        });

        // 3. Tarixdan shunchaki o'z ichiga olganlar
        history.forEach(h => {
            if (suggestions.length < 10 && h.toLowerCase().includes(q) && !seen.has(h.toLowerCase())) {
                seen.add(h.toLowerCase());
                suggestions.push(h);
            }
        });

        return suggestions.slice(0, 10);
    },
};
