import { supabase } from "@/lib/supabase";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rateLimiter";
import { SupabasePublicPostWithAuthor, SupabaseCommentWithUser } from "@/types/api";

export interface PublicPost {
    id: string;
    author_id: string;
    content: string;
    mediaUrl?: string;
    mediaType?: 'image' | 'video';
    category: string;
    views: number;
    created_at: string;
    author?: {
        id: string;
        fullName: string;
        avatarUrl?: string;
        role: string;
        telegram?: string;
        instagram?: string;
        facebook?: string;
        youtube?: string;
    };
    title?: string;
    chapters?: { title: string, time: number }[];
}

export const postService = {
    getPostById: async (id: string): Promise<PublicPost | null> => {
        const { data, error } = await supabase
            .from('public_posts')
            .select(`
                *,
                profiles!author_id(id, full_name, avatar_url, role, telegram, instagram, facebook, youtube)
            `)
            .eq('id', id)
            .single();

        if (error) return null;
        const p = data as SupabasePublicPostWithAuthor;
        return {
            id: p.id,
            author_id: p.author_id,
            content: p.content,
            title: p.title ?? undefined,
            category: p.category,
            views: p.views,
            created_at: p.created_at,
            mediaUrl: p.media_url ?? undefined,
            mediaType: p.media_type ?? undefined,
            chapters: (p as any).chapters ?? undefined,
            author: p.profiles ? {
                id: p.profiles.id,
                fullName: p.profiles.full_name ?? '',
                avatarUrl: p.profiles.avatar_url ?? undefined,
                role: p.profiles.role,
                telegram: p.profiles.telegram ?? undefined,
                instagram: p.profiles.instagram ?? undefined,
                facebook: p.profiles.facebook ?? undefined,
                youtube: p.profiles.youtube ?? undefined
            } : undefined
        };
    },

    getPosts: async (page = 1, limit = 20): Promise<PublicPost[]> => {
        const from = (page - 1) * limit;
        const to = from + limit - 1;

        const { data, error } = await supabase
            .from('public_posts')
            .select(`
        *,
        profiles!author_id(id, full_name, avatar_url, role, telegram, instagram, facebook, youtube)
      `)
            .order('created_at', { ascending: false })
            .range(from, to);

        if (error) throw error;

        return (data as SupabasePublicPostWithAuthor[]).map((p) => ({
            id: p.id,
            author_id: p.author_id,
            content: p.content,
            title: p.title ?? undefined,
            category: p.category,
            views: p.views,
            created_at: p.created_at,
            mediaUrl: p.media_url ?? undefined,
            mediaType: p.media_type ?? undefined,
            chapters: (p as any).chapters ?? undefined,
            author: p.profiles ? {
                id: p.profiles.id,
                fullName: p.profiles.full_name ?? '',
                avatarUrl: p.profiles.avatar_url ?? undefined,
                role: p.profiles.role,
                telegram: p.profiles.telegram ?? undefined,
                instagram: p.profiles.instagram ?? undefined,
                facebook: p.profiles.facebook ?? undefined,
                youtube: p.profiles.youtube ?? undefined
            } : undefined
        }));
    },

    getPostsByUserId: async (userId: string): Promise<PublicPost[]> => {
        const { data, error } = await supabase
            .from('public_posts')
            .select(`
                *,
                profiles!author_id(id, full_name, avatar_url, role, telegram, instagram, facebook, youtube)
            `)
            .eq('author_id', userId)
            .order('created_at', { ascending: false });

        if (error) throw error;

        return (data as SupabasePublicPostWithAuthor[]).map((p) => ({
            id: p.id,
            author_id: p.author_id,
            content: p.content,
            title: p.title ?? undefined,
            category: p.category,
            views: p.views,
            created_at: p.created_at,
            mediaUrl: p.media_url ?? undefined,
            mediaType: p.media_type ?? undefined,
            chapters: (p as any).chapters ?? undefined,
            author: p.profiles ? {
                id: p.profiles.id,
                fullName: p.profiles.full_name ?? '',
                avatarUrl: p.profiles.avatar_url ?? undefined,
                role: p.profiles.role,
                telegram: p.profiles.telegram ?? undefined,
                instagram: p.profiles.instagram ?? undefined,
                facebook: p.profiles.facebook ?? undefined,
                youtube: p.profiles.youtube ?? undefined
            } : undefined
        }));
    },

    createPost: async (post: {
        title?: string;
        content: string;
        mediaUrl?: string;
        mediaType?: 'image' | 'video';
        category?: string;
        chapters?: { title: string, time: number }[];
    }) => {
        const { data: userData } = await supabase.auth.getUser();
        if (!userData.user) throw new Error("Auth required");

        // Rate limiting for post creation
        checkRateLimit(`create-post:${userData.user.id}`, RATE_LIMITS.FORM_SUBMIT);

        const { data, error } = await supabase
            .from('public_posts')
            .insert([{
                author_id: userData.user.id,
                title: post.title,
                content: post.content,
                media_url: post.mediaUrl,
                media_type: post.mediaType,
                category: post.category || 'general',
                chapters: post.chapters
            }])
            .select()
            .single();

        if (error) throw error;
        return data;
    },

    incrementViews: async (postId: string) => {
        const { data: { user } } = await supabase.auth.getUser();
        await supabase.rpc('increment_post_view_unique', {
            p_post_id: postId,
            p_user_id: user?.id ?? null
        });
    },

    getSavedPosts: async (): Promise<PublicPost[]> => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return [];

        const { data, error } = await supabase
            .from('public_post_saved')
            .select(`
                post_id,
                public_posts (
                    *,
                    profiles!author_id (id, full_name, avatar_url, role)
                )
            `)
            .eq('user_id', user.id);

        if (error) {
            // Return empty array on error
            return [];
        }

        // Type for nested join result
        interface SavedPostRow {
            post_id: string;
            public_posts: SupabasePublicPostWithAuthor | null;
        }

        return ((data || []) as unknown as SavedPostRow[])
            .filter((item): item is SavedPostRow & { public_posts: SupabasePublicPostWithAuthor } =>
                item.public_posts !== null
            )
            .map(item => {
                const p = item.public_posts;
                return {
                    id: p.id,
                    author_id: p.author_id,
                    content: p.content,
                    category: p.category,
                    views: p.views,
                    created_at: p.created_at,
                    title: p.title ?? undefined,
                    mediaUrl: p.media_url ?? undefined,
                    mediaType: p.media_type ?? undefined,
                    chapters: (p as any).chapters ?? undefined,
                    author: p.profiles ? {
                        id: p.profiles.id,
                        fullName: p.profiles.full_name ?? '',
                        avatarUrl: p.profiles.avatar_url ?? undefined,
                        role: p.profiles.role
                    } : undefined
                } satisfies PublicPost;
            });
    },

    updatePost: async (postId: string, updates: Partial<PublicPost>) => {
        // Use 'posts' table directly instead of 'public_posts' view for updates
        const { data, error } = await supabase
            .from('posts')
            .update({
                title: updates.title,
                content: updates.content,
                media_url: updates.mediaUrl,
                media_type: updates.mediaType,
                category: updates.category,
                chapters: updates.chapters
            })
            .eq('id', postId)
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    deletePost: async (postId: string) => {
        // Use 'posts' table directly instead of 'public_posts' view for deletes
        const { error } = await supabase
            .from('posts')
            .delete()
            .eq('id', postId);
        if (error) throw error;
    },

    getComments: async (postId: string) => {
        // Use RPC to get comments with like status and count
        const { data, error } = await supabase
            .rpc('get_comments_with_stats', { p_post_id: postId });

        if (error) {
            // Fallback if RPC doesn't exist yet (for transition)
            console.error("RPC Error, falling back to basic fetch:", error);
            const { data: fallbackData, error: fallbackError } = await supabase
                .from('public_post_comments')
                .select(`
                    *,
                    profiles!user_id(id, full_name, avatar_url, role)
                `)
                .eq('post_id', postId)
                .order('created_at', { ascending: false });

            if (fallbackError) throw fallbackError;
            return fallbackData.map((c: SupabaseCommentWithUser) => ({
                id: c.id,
                post_id: c.post_id ?? undefined,
                content: c.content,
                created_at: c.created_at,
                parent_id: c.parent_id ?? undefined,
                likes_count: 0,
                has_liked: false,
                author: c.profiles ? {
                    id: c.profiles.id,
                    fullName: c.profiles.full_name ?? '',
                    avatarUrl: c.profiles.avatar_url ?? undefined,
                    role: c.profiles.role
                } : undefined,
                children: []
            }));
        }

        // Return formatted data structure
        interface CommentWithStats {
            id: string;
            post_id: string;
            content: string;
            created_at: string;
            parent_id: string | null;
            author_json: {
                id: string;
                full_name: string;
                avatar_url: string | null;
                role: string;
            };
            likes_count: number;
            has_liked: boolean;
        }

        return (data as CommentWithStats[]).map((c) => ({
            id: c.id,
            post_id: c.post_id,
            content: c.content,
            created_at: c.created_at,
            parent_id: c.parent_id ?? undefined,
            likes_count: c.likes_count,
            has_liked: c.has_liked,
            author: c.author_json,
            children: [] // Will be populated in UI
        }));
    },

    addComment: async (postId: string, content: string, parentId?: string) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Auth required");

        // Rate limiting for comments
        checkRateLimit(`comment:${user.id}`, RATE_LIMITS.COMMENT);

        const { data, error } = await supabase
            .from('public_post_comments')
            .insert([{
                post_id: postId,
                user_id: user.id,
                content,
                parent_id: parentId
            }])
            .select(`
                *,
                profiles!user_id(id, full_name, avatar_url, role)
            `)
            .single();

        if (error) throw error;
        const commentData = data as SupabaseCommentWithUser;
        return {
            ...commentData,
            author: commentData.profiles ? {
                id: commentData.profiles.id,
                fullName: commentData.profiles.full_name ?? '',
                avatarUrl: commentData.profiles.avatar_url ?? undefined,
                role: commentData.profiles.role
            } : undefined
        };
    },

    deleteComment: async (commentId: string) => {
        const { error } = await supabase
            .from('public_post_comments')
            .delete()
            .eq('id', commentId);
        if (error) throw error;
    },

    toggleCommentLike: async (commentId: string) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Avtorizatsiya zarur");

        // Check if already liked
        const { data: existingLike, error: fetchError } = await supabase
            .from('public_post_comment_likes')
            .select('id')
            .eq('user_id', user.id)
            .eq('comment_id', commentId)
            .maybeSingle();

        if (fetchError) throw fetchError;

        if (existingLike) {
            const { error: deleteError } = await supabase
                .from('public_post_comment_likes')
                .delete()
                .eq('id', existingLike.id);
            if (deleteError) throw deleteError;
            return false;
        } else {
            const { error: insertError } = await supabase
                .from('public_post_comment_likes')
                .insert([{
                    user_id: user.id,
                    comment_id: commentId
                }]);
            if (insertError) throw insertError;
            return true;
        }
    },

    // Post Stats & Interactions
    getPostStats: async (postId: string) => {
        const { data, error } = await supabase
            .rpc('get_post_stats', { p_post_id: postId });

        if (error) {
            // Return default stats on error
            return { likes_count: 0, has_liked: false, has_disliked: false, has_saved: false };
        }
        return data as { likes_count: number; has_liked: boolean; has_disliked: boolean; has_saved: boolean };
    },

    togglePostLike: async (postId: string) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Auth required");

        // Rate limiting for likes
        checkRateLimit(`like:${user.id}`, RATE_LIMITS.LIKE);

        // First, remove dislike if exists (YouTube behavior)
        await supabase.from('public_post_dislikes').delete().eq('user_id', user.id).eq('post_id', postId);

        const { data: existingLike } = await supabase
            .from('public_post_likes')
            .select('id')
            .eq('user_id', user.id)
            .eq('post_id', postId)
            .maybeSingle();

        if (existingLike) {
            await supabase.from('public_post_likes').delete().eq('id', existingLike.id);
            return false;
        } else {
            await supabase.from('public_post_likes').insert([{ user_id: user.id, post_id: postId }]);
            return true;
        }
    },

    togglePostDislike: async (postId: string) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Auth required");

        // Remove like if exists
        await supabase.from('public_post_likes').delete().eq('user_id', user.id).eq('post_id', postId);

        const { data: existingDislike } = await supabase
            .from('public_post_dislikes')
            .select('id')
            .eq('user_id', user.id)
            .eq('post_id', postId)
            .maybeSingle();

        if (existingDislike) {
            await supabase.from('public_post_dislikes').delete().eq('id', existingDislike.id);
            return false;
        } else {
            await supabase.from('public_post_dislikes').insert([{ user_id: user.id, post_id: postId }]);
            return true;
        }
    },

    togglePostSave: async (postId: string) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Auth required");

        const { data: existingSave } = await supabase
            .from('public_post_saved')
            .select('id')
            .eq('user_id', user.id)
            .eq('post_id', postId)
            .maybeSingle();

        if (existingSave) {
            await supabase.from('public_post_saved').delete().eq('id', existingSave.id);
            return false;
        } else {
            await supabase.from('public_post_saved').insert([{ user_id: user.id, post_id: postId }]);
            return true;
        }
    },

    getRelatedPosts: async (currentPostId: string, category: string): Promise<PublicPost[]> => {
        const mapRow = (p: SupabasePublicPostWithAuthor): PublicPost => ({
            id: p.id,
            author_id: p.author_id,
            content: p.content,
            title: p.title ?? undefined,
            category: p.category,
            views: p.views,
            created_at: p.created_at,
            mediaUrl: p.media_url ?? undefined,
            mediaType: p.media_type ?? undefined,
            chapters: (p as any).chapters ?? undefined,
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
        });

        // 1. Same category posts first
        const { data: sameCat } = await supabase
            .from('public_posts')
            .select('*, profiles!author_id(id, full_name, avatar_url, role, telegram, instagram, facebook, youtube)')
            .neq('id', currentPostId)
            .eq('category', category)
            .order('views', { ascending: false })
            .limit(15);

        if (sameCat && sameCat.length >= 5) {
            return (sameCat as SupabasePublicPostWithAuthor[]).map(mapRow);
        }

        // 2. Fallback: mix same-category + others sorted by views
        const { data: others } = await supabase
            .from('public_posts')
            .select('*, profiles!author_id(id, full_name, avatar_url, role, telegram, instagram, facebook, youtube)')
            .neq('id', currentPostId)
            .order('views', { ascending: false })
            .limit(15);

        const sameCatIds = new Set((sameCat || []).map((p: any) => p.id));
        const merged = [
            ...(sameCat || []),
            ...(others || []).filter((p: any) => !sameCatIds.has(p.id)),
        ].slice(0, 15);

        return (merged as SupabasePublicPostWithAuthor[]).map(mapRow);
    },
};
