import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ProductCard } from "@/components/products/ProductCard";
import { PostCard } from "@/components/social/PostCard";
import { useFavoritesStore } from "@/store/favoritesStore";
import { Heart, PlaySquare, ShoppingBag, Loader2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { postService } from "@/services/api/posts";
import { useQuery } from "@tanstack/react-query";
import { EmptyState } from "@/components/shared/EmptyState";

export default function Favorites() {
  const { t } = useTranslation();
  const { favorites } = useFavoritesStore();
  const [activeTab, setActiveTab] = useState("products");

  const { data: savedPosts = [], isLoading: postsLoading } = useQuery({
    queryKey: ["saved-posts"],
    queryFn: () => postService.getSavedPosts(),
    enabled: activeTab === "posts",
  });

  return (
    <div className="w-full h-full animate-fade-in">
      <div className="max-w-[1600px] mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
          <div>
            <h1 className="text-3xl md:text-4xl font-black uppercase tracking-tighter">{t("favorites")}</h1>
            <p className="text-muted-foreground mt-2 font-medium">
              {t("favorites_desc")}
            </p>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full md:w-auto">
            <TabsList className="grid grid-cols-2 w-full md:w-[400px] h-12 p-1.5 bg-zinc-100 dark:bg-zinc-800/50 rounded-2xl border border-border/50">
              <TabsTrigger
                value="products"
                className="rounded-xl gap-2.5 font-bold text-sm data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-700 data-[state=active]:shadow-md transition-all"
              >
                <ShoppingBag className="h-4.5 w-4.5" />
                <span>{t("products")}</span>
                {favorites.length > 0 && (
                  <span className="ml-1 text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-md">
                    {favorites.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="posts"
                className="rounded-xl gap-2.5 font-bold text-sm data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-700 data-[state=active]:shadow-md transition-all"
              >
                <PlaySquare className="h-4.5 w-4.5" />
                <span>{t("news")}</span>
                {!postsLoading && savedPosts.length > 0 && (
                  <span className="ml-1 text-[10px] bg-blue-500/10 text-blue-500 px-1.5 py-0.5 rounded-md">
                    {savedPosts.length}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <main className="min-h-[400px]">
          {activeTab === "products" ? (
            favorites.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-6 gap-5 md:gap-7">
                {favorites.map((product, index) => (
                  <div key={product.id} className="animate-fade-in" style={{ animationDelay: `${index * 50}ms` }}>
                    <ProductCard product={product} />
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Heart}
                title={t("no_favorites_products")}
                description={t("no_favorites_products_desc")}
                link="/products"
                cta={t("view_products")}
              />
            )
          ) : (
            postsLoading ? (
              <div className="flex flex-col items-center justify-center py-32 space-y-4">
                <Loader2 className="h-10 w-10 animate-spin text-primary opacity-50" />
                <p className="text-sm font-bold uppercase tracking-widest text-muted-foreground animate-pulse">{t("loading")}...</p>
              </div>
            ) : savedPosts.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-3 gap-y-12 gap-x-8">
                {savedPosts.map((post, index) => (
                  <div key={post.id} className="animate-fade-in" style={{ animationDelay: `${index * 80}ms` }}>
                    <PostCard post={post} />
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={PlaySquare}
                title={t("no_saved_news")}
                description={t("no_saved_news_desc")}
                link="/"
                cta={t("view_videos")}
              />
            )
          )}
        </main>
      </div>
    </div>
  );
}

