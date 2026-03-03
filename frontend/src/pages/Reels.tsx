import { useState, useRef, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { ReelCard } from "@/components/reels/ReelCard";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { productService } from "@/services/api/products";
import { Loader2, Clapperboard, ChevronUp, ChevronDown } from "lucide-react";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { Helmet } from "react-helmet-async";
import { useCurrency } from "@/hooks/useCurrency";
import { Button } from "@/components/ui/button";
import { BottomNav } from "@/components/layout/BottomNav";

export default function Reels() {
  const { data: reels = [], isLoading } = useQuery({
    queryKey: ["reels"],
    queryFn: productService.getReels,
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const [activeIndex, setActiveIndex] = useState(0);
  const isInitialLoad = useRef(true);
  const reelId = searchParams.get("id") || searchParams.get("productId");
  const containerRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const { formatPrice } = useCurrency();
  const currentReel = reels[activeIndex];

  const scrollToIndex = (index: number) => {
    if (containerRef.current) {
      const itemHeight = containerRef.current.clientHeight;
      containerRef.current.scrollTo({
        top: index * itemHeight,
        behavior: "smooth"
      });
      setActiveIndex(index);
    }
  };

  const scrollNext = () => {
    if (activeIndex < reels.length - 1) {
      scrollToIndex(activeIndex + 1);
    }
  };

  const scrollPrev = () => {
    if (activeIndex > 0) {
      scrollToIndex(activeIndex - 1);
    }
  };

  // Handle deep linking and initial load
  useEffect(() => {
    if (!isLoading && reels.length > 0 && containerRef.current) {
      const urlId = searchParams.get("id") || searchParams.get("productId");

      if (urlId) {
        const index = reels.findIndex(r => r.product.id === urlId || r.id === urlId);
        if (index !== -1 && (index !== activeIndex || isInitialLoad.current)) {
          isInitialLoad.current = false;
          setActiveIndex(index);
          const itemHeight = containerRef.current.clientHeight;
          if (itemHeight > 0) {
            containerRef.current.scrollTo({
              top: index * itemHeight,
              behavior: "instant"
            });
          }
        }
      } else if (isInitialLoad.current) {
        isInitialLoad.current = false;
        // If no ID in URL, default to first reel
        setActiveIndex(0);
      }
    }
  }, [isLoading, reels.length, searchParams]); // Watch searchParams instead of specific reelId

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const scrollTop = container.scrollTop;
      const itemHeight = container.clientHeight;
      if (itemHeight === 0) return;

      // Calculate active index with 50% threshold
      const newIndex = Math.round(scrollTop / itemHeight);

      if (newIndex !== activeIndex && newIndex >= 0 && newIndex < reels.length) {
        setActiveIndex(newIndex);
      }
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [activeIndex, reels.length]);

  // Increment views for the active reel with a delay (Debounce)
  useEffect(() => {
    const activeReelId = reels[activeIndex]?.id;
    if (activeReelId) {
      const timer = setTimeout(() => {
        productService.incrementViews(activeReelId).catch(() => {
          // Silently ignore view increment errors
        });
      }, 2500); // Only count view if user watches for 2.5 seconds
      return () => clearTimeout(timer);
    }
  }, [activeIndex, reels]);

  // Update URL search params when active video changes (Sync activeIndex -> URL)
  useEffect(() => {
    if (reels.length > 0 && !isLoading && !isInitialLoad.current) {
      const currentReel = reels[activeIndex];
      if (currentReel) {
        const urlId = searchParams.get("id") || searchParams.get("productId");
        const targetId = currentReel.product.id;

        if (urlId !== targetId) {
          setSearchParams(prev => {
            const params = new URLSearchParams(prev);
            params.set("id", targetId);
            return params;
          }, { replace: true });
        }
      }
    }
  }, [activeIndex, reels.length, isLoading]);



  if (isLoading) {
    return (
      <div className={cn(
        "bg-reels flex flex-col items-center justify-center gap-4 transition-colors duration-300",
        isMobile ? "fixed inset-0 z-50" : "relative h-[calc(100vh-64px)] w-full"
      )}>
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-reels-foreground/60 font-medium animate-pulse">Reels yuklanmoqda...</p>
      </div>
    );
  }

  if (reels.length === 0) {
    return (
      <div className={cn(
        "bg-reels flex flex-col items-center justify-center text-center px-6 transition-colors duration-300",
        isMobile ? "fixed inset-0 z-50" : "relative h-[calc(100vh-64px)] w-full"
      )}>
        <div className="bg-reels-foreground/5 p-8 rounded-full mb-6">
          <Clapperboard className="h-16 w-16 text-reels-foreground/20" />
        </div>
        <h3 className="text-2xl font-bold text-reels-foreground mb-2">Hali videolar yo'q</h3>
        <p className="text-reels-foreground/50 max-w-xs mb-8">Ma'lumotlar topilmadi. Birinchilardan bo'lib video yuklang!</p>
      </div>
    );
  }

  const searchQuery = searchParams.get("search") || "";

  // Show search results ONLY if there is a query AND no specific reel is selected
  if (searchQuery && !reelId) {
    const filteredReels = reels.filter(reel =>
      reel.product.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reel.product.description?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
      <div className={cn(
        "bg-background min-h-screen p-4 pb-20 md:pb-4 transition-colors duration-300",
        isMobile ? "" : "w-full"
      )}>
        <h2 className="text-xl font-bold mb-4">Qidiruv natijalari: "{searchQuery}"</h2>
        {filteredReels.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Clapperboard className="h-12 w-12 mb-4 opacity-50" />
            <p>Videolar topilmadi</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4 max-w-5xl mx-auto">
            {filteredReels.map((reel) => (
              <div
                key={reel.id}
                onClick={() => {
                  const newParams = new URLSearchParams();
                  newParams.set('productId', reel.product.id);
                  setSearchParams(newParams);
                }}
                className="group flex flex-col md:flex-row gap-4 cursor-pointer hover:bg-muted/50 p-2 rounded-xl transition-colors"
              >
                <div className="relative aspect-video md:w-[360px] shrink-0 rounded-xl overflow-hidden bg-muted">
                  <img
                    src={reel.thumbnailUrl}
                    alt={reel.product.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="absolute bottom-1 right-1 bg-black/80 px-1.5 py-0.5 rounded textxs text-white font-medium">Reels</div>
                </div>
                <div className="flex flex-col py-1 gap-1 flex-1 min-w-0">
                  <h3 className="text-base md:text-lg font-semibold line-clamp-2 leading-tight group-hover:text-primary transition-colors">{reel.product.title}</h3>
                  <div className="flex items-center gap-1 text-xs md:text-sm text-muted-foreground">
                    <span>{reel.product.views || 0} views</span>
                    <span>•</span>
                    <span>{reel.likes} likes</span>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    {reel.product.author?.avatarUrl ? (
                      <img src={reel.product.author.avatarUrl} className="h-6 w-6 rounded-full" />
                    ) : (
                      <div className="h-6 w-6 rounded-full bg-muted flex items-center justify-center text-[10px]">
                        {reel.product.author?.fullName?.charAt(0)}
                      </div>
                    )}
                    <div className="flex items-center flex-nowrap gap-1">
                      <span className="text-xs md:text-sm text-muted-foreground hover:text-foreground transition-colors truncate">
                        {reel.product.author?.fullName || "House Mobile"}
                      </span>
                      {(reel.product.author?.role === 'super_admin' || reel.product.author?.role === 'blogger' || reel.product.author?.role === 'seller') && (
                        <VerifiedBadge size={12} className="shrink-0" />
                      )}
                    </div>
                  </div>
                  <p className="text-xs md:text-sm text-muted-foreground line-clamp-1 mt-2 hidden md:block">{reel.product.description}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }


  return (
    <div className={cn(
      "bg-[#000] overflow-hidden select-none relative transition-colors duration-300",
      isMobile ? "" : "w-full flex items-center justify-center h-full"
    )}
      style={{ height: '100%', overscrollBehaviorX: 'none' }}
    >
      {currentReel && (
        <Helmet>
          <title>{`${currentReel.product.title} | House Mobile Reels`}</title>
          <meta name="description" content={currentReel.product.description?.substring(0, 160) || `House Mobile: ${currentReel.product.title}`} />
          <link rel="canonical" href={`${window.location.origin}/reels?id=${currentReel.product.id}`} />

          {/* Open Graph / Facebook / Telegram */}
          <meta property="og:type" content="video.other" />
          <meta property="og:site_name" content="House Mobile" />
          <meta property="og:url" content={`${window.location.origin}/reels?id=${currentReel.product.id}`} />
          <meta property="og:title" content={`${currentReel.product.title} | House Mobile`} />
          <meta property="og:description" content={`${currentReel.product.description?.substring(0, 150) || currentReel.product.title} — House Mobile Reels`} />
          <meta property="og:image" content={currentReel.thumbnailUrl} />
          <meta property="og:image:secure_url" content={currentReel.thumbnailUrl} />
          <meta property="og:image:type" content="image/jpeg" />
          <meta property="og:image:width" content="720" />
          <meta property="og:image:height" content="1280" />
          <meta property="og:video" content={currentReel.videoUrl} />
          <meta property="og:video:secure_url" content={currentReel.videoUrl} />
          <meta property="og:video:type" content="video/mp4" />
          <meta property="og:video:width" content="720" />
          <meta property="og:video:height" content="1280" />

          {/* Twitter */}
          <meta name="twitter:card" content="player" />
          <meta name="twitter:site" content="@housemobileuz" />
          <meta name="twitter:title" content={`${currentReel.product.title} | House Mobile`} />
          <meta name="twitter:description" content={currentReel.product.description?.substring(0, 150) || currentReel.product.title} />
          <meta name="twitter:image" content={currentReel.thumbnailUrl} />
          <meta name="twitter:player" content={`${window.location.origin}/reels?id=${currentReel.product.id}`} />
          <meta name="twitter:player:stream" content={currentReel.videoUrl} />
          <meta name="twitter:player:stream:content_type" content="video/mp4" />
          <meta name="twitter:player:width" content="720" />
          <meta name="twitter:player:height" content="1280" />

          {/* VideoObject Structured Data */}
          <script type="application/ld+json">{JSON.stringify({
            "@context": "https://schema.org",
            "@type": "VideoObject",
            "name": currentReel.product.title,
            "description": currentReel.product.description || currentReel.product.title,
            "thumbnailUrl": currentReel.thumbnailUrl,
            "contentUrl": currentReel.videoUrl,
            "embedUrl": `${window.location.origin}/reels?id=${currentReel.product.id}`,
            "uploadDate": currentReel.product.createdAt || new Date().toISOString(),
            "duration": "PT1M",
            "publisher": {
              "@type": "Organization",
              "name": "House Mobile",
              "url": "https://house-mobile.uz",
              "logo": {
                "@type": "ImageObject",
                "url": "https://house-mobile.uz/logo-black.png"
              }
            },
            "interactionStatistic": {
              "@type": "InteractionCounter",
              "interactionType": "https://schema.org/WatchAction",
              "userInteractionCount": currentReel.product.views || 0
            }
          })}</script>
        </Helmet>
      )}

      {/* Desktop Navigation Arrows (Right side) - Instagram Style */}
      {!isMobile && (
        <div className="absolute right-10 top-1/2 -translate-y-1/2 flex flex-col gap-4 z-50">
          <button
            onClick={scrollPrev}
            disabled={activeIndex === 0}
            className="p-2 rounded-full bg-zinc-900/40 hover:bg-zinc-800 text-white/50 hover:text-white transition-all active:scale-90 shadow-[0_4px_12px_rgba(0,0,0,0.5)] disabled:opacity-0"
          >
            <ChevronUp className="h-6 w-6" strokeWidth={2.5} />
          </button>
          <button
            onClick={scrollNext}
            disabled={activeIndex === reels.length - 1}
            className="p-2 rounded-full bg-zinc-900/40 hover:bg-zinc-800 text-white/50 hover:text-white transition-all active:scale-90 shadow-[0_4px_12px_rgba(0,0,0,0.5)] disabled:opacity-0"
          >
            <ChevronDown className="h-6 w-6" strokeWidth={2.5} />
          </button>
        </div>
      )}

      <div
        ref={containerRef}
        className={cn(
          "h-full w-full overflow-y-scroll snap-y snap-mandatory scrollbar-none",
          isMobile ? "flex flex-col items-center" : "h-full mx-auto"
        )}
        style={{
          scrollSnapType: 'y mandatory',
          scrollBehavior: 'smooth',
          overscrollBehavior: 'contain',
          ...((!isMobile) && { width: 'fit-content' })
        }}
      >
        {reels.map((reel, index) => (
          <div
            key={reel.id}
            className={cn(
              "w-full snap-start snap-always shrink-0 relative flex items-center justify-center",
            )}
            style={{
              height: '100%',
              minHeight: '100%',
              scrollSnapAlign: 'start',
              scrollSnapStop: 'always'
            }}
          >
            <div className={cn(
              "h-full relative bg-black shadow-[0_0_100px_rgba(0,0,0,0.9)] transition-all duration-500",
              isMobile
                ? "w-full overflow-hidden"
                : "rounded-[8px] flex flex-row"
            )}>
              <ReelCard
                reel={reel}
                isActive={index === activeIndex}
                onLike={() => {
                  if (reel.product.id) {
                    productService.incrementViews(reel.product.id).catch(() => { });
                  }
                }}
              />
            </div>
          </div>
        ))}
      </div>
      {isMobile && <BottomNav isReelsPage={true} />}
    </div>
  );
}
