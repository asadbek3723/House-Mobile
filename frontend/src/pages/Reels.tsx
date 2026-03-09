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

import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { BottomNav } from "@/components/layout/BottomNav";

interface VideoPreviewProps {
  src: string;
  poster: string;
}

function VideoPreview({ src, poster }: VideoPreviewProps) {
  const [isHovered, setIsHovered] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (isHovered && videoRef.current) {
      const playPromise = videoRef.current.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Auto-play was prevented
        });
      }
    } else if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  }, [isHovered]);

  return (
    <div
      className="relative aspect-video w-full h-full overflow-hidden bg-muted group/preview rounded-xl"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <img
        src={poster}
        className={cn(
          "w-full h-full object-cover transition-opacity duration-500",
          isHovered ? "opacity-0" : "opacity-100"
        )}
        loading="lazy"
      />
      <div className={cn(
        "absolute inset-0 w-full h-full transition-opacity duration-500",
        isHovered ? "opacity-100" : "opacity-0"
      )}>
        <video
          ref={videoRef}
          src={`${src}?v=1`}
          muted
          playsInline
          loop
          preload="metadata"
          className="w-full h-full object-cover"
        />
      </div>
      <div className="absolute bottom-2 right-2 bg-black/80 px-1.5 py-0.5 rounded text-[10px] text-white font-bold tracking-wider uppercase">Reel</div>
    </div>
  );
}

export default function Reels() {
  const { t } = useTranslation();
  const { data: reels = [], isLoading } = useQuery({
    queryKey: ["reels"],
    queryFn: productService.getReels,
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const [activeIndex, setActiveIndex] = useState(0);
  const isInitialLoad = useRef(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  const [currentReels, setCurrentReels] = useState<any[]>([]);

  useEffect(() => {
    if (reels.length > 0 && currentReels.length === 0) {
      let list = [...reels];
      // Shuffle slightly for variety
      list.sort(() => Math.random() - 0.5);
      // Sort to prioritize unseen
      list.sort((a, b) => (a.isViewed ? 1 : 0) - (b.isViewed ? 1 : 0));

      const initialUrlId = searchParams.get("id") || searchParams.get("productId");
      if (initialUrlId) {
        const targetIndex = list.findIndex(r => r.product.id === initialUrlId || r.id === initialUrlId);
        if (targetIndex > 0) {
          const [target] = list.splice(targetIndex, 1);
          list.unshift(target);
        }
      }
      setCurrentReels(list);
    }
  }, [reels, currentReels.length]);

  const currentReel = currentReels[activeIndex];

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

  // Disable the old deep linking approach since we now move the requested reel to index 0.
  // We only need to sync the URL when activeIndex changes.

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const scrollTop = container.scrollTop;
      const itemHeight = container.clientHeight;
      if (itemHeight === 0) return;

      // Calculate active index with 50% threshold
      const newIndex = Math.round(scrollTop / itemHeight);

      if (newIndex !== activeIndex && newIndex >= 0 && newIndex < currentReels.length) {
        setActiveIndex(newIndex);

        // Infinite scroll: append more reels when near the end
        if (newIndex >= currentReels.length - 3 && reels.length > 0) {
          const randomReels = [...reels].sort(() => Math.random() - 0.5);
          const moreReels = randomReels.map(r => ({ ...r, id: r.id + '-' + Math.random() }));
          setCurrentReels(prev => [...prev, ...moreReels]);
        }
      }
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [activeIndex, currentReels.length, reels.length]);

  // Increment views for the active reel with a delay (Debounce)
  useEffect(() => {
    const activeReelId = currentReels[activeIndex]?.id;
    if (activeReelId) {
      const timer = setTimeout(() => {
        productService.incrementViews(activeReelId).catch(() => {
          // Silently ignore view increment errors
        });
      }, 2500); // Only count view if user watches for 2.5 seconds
      return () => clearTimeout(timer);
    }
  }, [activeIndex, currentReels]);

  // Update URL search params when active video changes (Sync activeIndex -> URL)
  useEffect(() => {
    if (currentReels.length > 0 && !isLoading) {
      const current = currentReels[activeIndex];
      if (current) {
        const urlId = searchParams.get("id") || searchParams.get("productId");
        const targetId = current.product.id;

        if (urlId !== targetId) {
          setSearchParams(prev => {
            const params = new URLSearchParams(prev);
            params.set("id", targetId);
            return params;
          }, { replace: true });
        }
      }
    }
  }, [activeIndex, currentReels.length, isLoading]);



  if (isLoading) {
    return (
      <div className={cn(
        "bg-background flex flex-col items-center justify-center gap-4 transition-colors duration-300",
        isMobile ? "fixed inset-0 z-50" : "relative h-[calc(100vh-64px)] w-full"
      )}>
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-muted-foreground font-medium animate-pulse">{t("loading")}</p>
      </div>
    );
  }

  if (currentReels.length === 0 && !isLoading) {
    return (
      <div className={cn(
        "bg-background flex flex-col items-center justify-center text-center px-6 transition-colors duration-300",
        isMobile ? "fixed inset-0 z-50" : "relative h-[calc(100vh-64px)] w-full"
      )}>
        <div className="bg-muted p-8 rounded-full mb-6">
          <Clapperboard className="h-16 w-16 text-muted-foreground/40" />
        </div>
        <h3 className="text-2xl font-bold text-foreground mb-2">{t("no_items")}</h3>
        <p className="text-muted-foreground max-w-xs mb-8">{t("no_results_description")}</p>
      </div>
    );
  }

  const reelId = searchParams.get("id") || searchParams.get("productId");
  const searchQuery = searchParams.get("search") || "";

  // Show search results ONLY if there is a query AND no specific reel is selected
  if (searchQuery && !reelId) {
    const filteredReels = currentReels.filter((reel) =>
      reel.product.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reel.product.description?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
      <div className={cn(
        "bg-background min-h-screen p-4 pb-20 md:pb-8 transition-colors duration-300",
        isMobile ? "" : "w-full overflow-y-auto hover-scrollbar"
      )}>
        <div className="max-w-6xl mx-auto">
          <h2 className="text-xl md:text-2xl font-black mb-6 flex items-center gap-3">
            <span className="text-muted-foreground">{t("search_results_for")}</span>
            <span className="text-primary">"{searchQuery}"</span>
            <span className="text-xs bg-muted px-2 py-1 rounded-full text-muted-foreground font-bold ml-auto">{filteredReels.length} ta natija</span>
          </h2>

          {filteredReels.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-muted-foreground bg-muted/20 rounded-3xl border-2 border-dashed border-border">
              <Clapperboard className="h-16 w-16 mb-4 opacity-20" />
              <p className="font-bold text-lg">{t("no_videos_found")}</p>
              <Button variant="link" onClick={() => setSearchParams({})}>{t("clear_search")}</Button>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {filteredReels.map((reel) => (
                <div
                  key={reel.id}
                  onClick={() => {
                    const newParams = new URLSearchParams();
                    newParams.set('productId', reel.product.id);
                    setSearchParams(newParams);
                  }}
                  className="group flex flex-col md:flex-row gap-4 md:gap-6 cursor-pointer hover:bg-muted/30 p-3 md:p-4 rounded-3xl transition-all duration-300 active:scale-[0.98]"
                >
                  <div className="relative md:w-[480px] shrink-0 overflow-hidden shadow-lg group-hover:shadow-xl transition-shadow duration-300">
                    <VideoPreview src={reel.videoUrl} poster={reel.thumbnailUrl} />
                  </div>

                  <div className="flex flex-col py-2 gap-2 flex-1 min-w-0">
                    <h3 className="text-lg md:text-2xl font-black line-clamp-2 leading-tight group-hover:text-primary transition-colors tracking-tight">
                      {reel.product.title}
                    </h3>

                    <div className="flex items-center gap-2 text-xs md:text-sm text-muted-foreground font-medium">
                      <span className="bg-primary/5 text-primary px-2 py-0.5 rounded-md">{reel.product.views || 0} ko'rishlar</span>
                      <span className="opacity-30">•</span>
                      <span>{new Date(reel.product.createdAt || "").toLocaleDateString("uz-UZ", { month: "long", day: "numeric" })}</span>
                    </div>

                    <div className="flex items-center gap-3 my-2 md:my-3">
                      <div className="relative">
                        {reel.product.author?.avatarUrl ? (
                          <img src={reel.product.author.avatarUrl} className="h-8 w-8 md:h-10 md:w-10 rounded-full object-cover border-2 border-background shadow-sm" />
                        ) : (
                          <div className="h-8 w-8 md:h-10 md:w-10 rounded-full bg-muted flex items-center justify-center text-xs font-black">
                            {reel.product.author?.fullName?.charAt(0)}
                          </div>
                        )}
                        {(reel.product.author?.role === 'super_admin' || reel.product.author?.role === 'blogger' || reel.product.author?.role === 'seller') && (
                          <div className="absolute -bottom-1 -right-1">
                            <VerifiedBadge size={14} />
                          </div>
                        )}
                      </div>
                      <span className="text-sm md:text-base font-bold text-muted-foreground hover:text-foreground transition-colors truncate">
                        {reel.product.author?.fullName || "House Mobile"}
                      </span>
                    </div>

                    <p className="text-sm md:text-base text-muted-foreground line-clamp-2 md:line-clamp-3 leading-relaxed opacity-80 mt-1">
                      {reel.product.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }


  return (
    <div className={cn(
      "bg-background overflow-hidden select-none relative transition-colors duration-300",
      isMobile ? "" : "w-full flex items-center justify-center h-full"
    )}
      style={{ height: '100%', overscrollBehaviorX: 'none' }}
    >
      {currentReel && (
        <Helmet>
          <title>{`${currentReel.product.title} | ${t("app_name")} Reels`}</title>
          <meta name="description" content={currentReel.product.description?.substring(0, 160) || `${t("app_name")}: ${currentReel.product.title}`} />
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
        {currentReels.map((reel, index) => {
          // Windowed rendering: faqat aktiv ± 2 ta reel render qilinadi
          const isInWindow = Math.abs(index - activeIndex) <= 2;
          return (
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
              {isInWindow ? (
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
              ) : (
                // Placeholder: scroll snap position saqlanadi, lekin DOM yengil
                <div className={cn(
                  "h-full bg-black",
                  isMobile ? "w-full" : "rounded-[8px] aspect-[9/16]"
                )} />
              )}
            </div>
          );
        })}
      </div>
      {isMobile && <BottomNav isReelsPage={true} />}
    </div>
  );
}
