import { useState, useMemo, useEffect } from "react";
import { Product } from "@/types/product";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { socialService } from "@/services/api/social";
import { PackageSearch, ShoppingBag, User as UserIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { postService, PublicPost } from "@/services/api/posts";
import { PostCard } from "@/components/social/PostCard";
import { Button } from "@/components/ui/button";
import { Profile } from "@/types/product";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ProductCard } from "@/components/products/ProductCard";
import { StoriesSection } from "@/components/home/StoriesSection";
import { SearchSection } from "@/components/home/SearchSection";
import { CategoryBar } from "@/components/home/CategoryBar";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { supabase } from "@/lib/supabase";
import { useDebounce } from "@/hooks/useDebounce";
import { searchService } from "@/services/api/searchService";
import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/store/authStore";

export default function Home() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("posts");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("all");

  const queryClient = useQueryClient();

  // Fetch all posts (used for anon users and fallback)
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
      // Build id → score map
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
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'posts'
          },
          () => {
            // Invalidate and refetch posts when changes occur
            queryClient.invalidateQueries({ queryKey: ['public-posts'] });
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [postsLoading, queryClient]);

  const debouncedQuery = useDebounce(searchQuery, 300);

  const { data: searchUsers = [], isLoading: usersLoading } = useQuery({
    queryKey: ["search-users", debouncedQuery],
    queryFn: () => socialService.searchUsers(debouncedQuery),
    enabled: activeTab === "users" && debouncedQuery.length >= 2,
  });

  const { data: searchProductsResult, isLoading: searchProductsLoading } = useQuery({
    queryKey: ["search-products", debouncedQuery],
    queryFn: () => searchService.searchProducts(debouncedQuery),
    enabled: activeTab === "products" && debouncedQuery.length >= 2,
  });
  const searchProducts = searchProductsResult?.products || [];

  const unifiedFeed = useMemo(() => {
    if (!Array.isArray(publicPosts)) return [];

    const combined = publicPosts.map(post => ({ ...post, type: 'post' as const }));

    if (personalizedOrder && personalizedOrder.size > 0) {
      // Personalized sort for logged-in users
      return combined.sort((a, b) => {
        const scoreA = personalizedOrder.get(a.id) ?? 0;
        const scoreB = personalizedOrder.get(b.id) ?? 0;
        if (scoreB !== scoreA) return scoreB - scoreA;
        // Fallback to recency
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    }

    // Anonymous: sort by recency
    return combined.sort((a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [publicPosts, personalizedOrder]);

  const filteredFeed = useMemo(() => {
    let feed = unifiedFeed;

    // Filter by category if selected
    // TODO: Backend'da posts jadvaliga category_id ustuni qo'shilgandan keyin
    // bu client-side filtrlash o'rniga server-side filter ishlatiladi.
    // Hozircha bu vaqtinchalik yechim.
    if (selectedCategory !== "all") {
      feed = feed.filter((item: PublicPost) =>
        item.title?.toLowerCase().includes(selectedCategory) ||
        item.content?.toLowerCase().includes(selectedCategory)
      );
    }

    if (!searchQuery) return feed;
    return feed.filter((item: PublicPost) =>
      item.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.content?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [unifiedFeed, searchQuery, selectedCategory]);

  // stories are now handled in StoriesSection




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
      <div className="md:hidden">
        <StoriesSection />
      </div>

      <div className="hidden md:block">
        <CategoryBar
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />
      </div>

      <SearchSection
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        isSearchFocused={isSearchFocused}
        setIsSearchFocused={setIsSearchFocused}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      <div className="px-4 md:px-6 lg:px-10 pb-20 w-full text-foreground">
        {activeTab === "posts" && (
          <>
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
          </>
        )}

        {activeTab === "products" && (
          <>
            {searchProductsLoading ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4, 5, 6].map(i => (
                  <div key={i} className="aspect-[3/4] rounded-xl bg-muted animate-pulse" />
                ))}
              </div>
            ) : searchProducts.length > 0 ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {searchProducts.map((product: Product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <ShoppingBag className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
                <p className="text-muted-foreground">{t("no_products_found")}</p>
              </div>
            )}
          </>
        )}

        {activeTab === "users" && (
          <div className="max-w-xl mx-auto space-y-4">
            {usersLoading ? (
              [1, 2, 3].map(i => (
                <div key={i} className="flex items-center gap-4 p-4 rounded-2xl bg-muted/30 animate-pulse">
                  <div className="h-12 w-12 rounded-full bg-muted" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-32 bg-muted rounded" />
                    <div className="h-3 w-48 bg-muted rounded" />
                  </div>
                </div>
              ))
            ) : searchUsers.length > 0 ? (
              searchUsers.map((user: Profile) => (
                <div
                  key={user.id}
                  onClick={() => navigate(`/profile/${user.id}`)}
                  className="flex items-center gap-4 p-4 rounded-2xl bg-muted/30 hover:bg-muted/50 transition-colors cursor-pointer"
                >
                  <Avatar className="h-14 w-14 border-2 border-background">
                    <AvatarImage src={user.avatarUrl} />
                    <AvatarFallback>{user.username?.charAt(0)}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <div className="flex items-center gap-1">
                      <h3 className="font-bold text-lg">{user.username}</h3>
                      {(user.role === 'super_admin' || user.role === 'blogger') && (
                        <VerifiedBadge size={16} />
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{user.fullName}</p>
                  </div>
                  <Button variant="outline" size="sm" className="rounded-full px-6">{t("view")}</Button>
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <UserIcon className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
                <p className="text-muted-foreground">{t("no_items")}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
