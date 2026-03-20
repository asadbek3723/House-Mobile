import { useState, useMemo, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PackageSearch } from "lucide-react";
import { postService, PublicPost } from "@/services/api/posts";
import { PostCard } from "@/components/social/PostCard";
import { Button } from "@/components/ui/button";
import { StoriesSection } from "@/components/home/StoriesSection";
import { CategoryBar } from "@/components/home/CategoryBar";
import { supabase } from "@/lib/supabase";
import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/store/authStore";

export default function Home() {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const [selectedCategory, setSelectedCategory] = useState("all");

  const queryClient = useQueryClient();

  // Fetch all posts
  const { data: publicPosts = [], isLoading: postsLoading, error: postsError } = useQuery({
    queryKey: ["public-posts"],
    queryFn: () => postService.getPosts(1, 40),
    staleTime: 1000 * 60 * 1,
  });

  // Personalized post ordering for logged-in users
  const { data: personalizedOrder } = useQuery({
    queryKey: ["personalized-posts-order", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data } = await supabase.rpc('get_personalized_posts', {
        p_user_id: user.id,
        p_limit: 40,
        p_offset: 0,
      });
      if (!data || data.length === 0) return null;
      const scoreMap = new Map<string, number>();
      (data as { id: string; relevance_score: number }[]).forEach(r => {
        scoreMap.set(r.id, r.relevance_score);
      });
      return scoreMap;
    },
    enabled: !!user?.id,
    staleTime: 1000 * 60 * 2,
  });

  // Real-time subscription for posts
  useEffect(() => {
    if (!postsLoading) {
      const channel = supabase
        .channel('posts-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => {
          queryClient.invalidateQueries({ queryKey: ['public-posts'] });
        })
        .subscribe();
      return () => { supabase.removeChannel(channel); };
    }
  }, [postsLoading, queryClient]);

  const unifiedFeed = useMemo(() => {
    if (!Array.isArray(publicPosts)) return [];
    const combined = publicPosts.map(post => ({ ...post, type: 'post' as const }));
    if (personalizedOrder && personalizedOrder.size > 0) {
      return combined.sort((a, b) => {
        const scoreA = personalizedOrder.get(a.id) ?? 0;
        const scoreB = personalizedOrder.get(b.id) ?? 0;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    }
    return combined.sort((a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [publicPosts, personalizedOrder]);

  const filteredFeed = useMemo(() => {
    if (selectedCategory === "all") return unifiedFeed;
    return unifiedFeed.filter((item: PublicPost) =>
      item.title?.toLowerCase().includes(selectedCategory) ||
      item.content?.toLowerCase().includes(selectedCategory)
    );
  }, [unifiedFeed, selectedCategory]);

  return (
    <>
      <Helmet>
        <title>{t("app_seo_title", "House Mobile - Smartfonlar, Noutbuklar va Smart Watchlar")}</title>
        <meta name="description" content={t("app_seo_desc", "House Mobile - O'zbekistondagi eng zamonaviy smartfonlar, noutbuklar va smart watchlar do'koni.")} />
        <meta property="og:title" content={t("app_seo_title")} />
        <meta property="og:description" content={t("app_seo_desc")} />
        <meta property="og:image" content={`${window.location.origin}/og-image.png`} />
        <meta name="twitter:card" content="summary_large_image" />
      </Helmet>

      {/* Stories — mobile only */}
      <div className="md:hidden">
        <StoriesSection />
      </div>

      {/* Category bar — sticky */}
      <CategoryBar
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />

      {/* Feed */}
      <div className="px-4 md:px-6 lg:px-10 pb-20 w-full text-foreground">
        {postsError ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-destructive font-medium mb-2">{t("load_posts_error")}</p>
            <Button variant="outline" size="sm" onClick={() => queryClient.invalidateQueries({ queryKey: ['public-posts'] })}>
              {t("retry")}
            </Button>
          </div>
        ) : postsLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 3xl:grid-cols-5 gap-y-8 gap-x-4 md:gap-x-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
              <div key={i} className="flex flex-col gap-3">
                <div className="aspect-video w-full rounded-xl bg-muted animate-pulse" />
                <div className="flex gap-3 px-1">
                  <div className="h-9 w-9 rounded-full bg-muted animate-pulse" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-full bg-muted animate-pulse rounded" />
                    <div className="h-3 w-24 bg-muted animate-pulse rounded" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredFeed.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 3xl:grid-cols-5 gap-y-10 gap-x-4 md:gap-x-6">
            {filteredFeed.map((item: PublicPost) => (
              <PostCard key={item.id} post={item} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-center bg-zinc-50 dark:bg-zinc-900/40 rounded-3xl border-2 border-dashed border-zinc-200 dark:border-zinc-800">
            <div className="h-20 w-20 rounded-full bg-primary/5 flex items-center justify-center mb-6">
              <PackageSearch className="h-10 w-10 text-primary" />
            </div>
            <h2 className="text-2xl font-black mb-3 uppercase tracking-tighter">{t("no_items")}</h2>
            <p className="text-muted-foreground max-w-md mx-auto px-6">
              {t("no_results_description")}
            </p>
          </div>
        )}
      </div>
    </>
  );
}
