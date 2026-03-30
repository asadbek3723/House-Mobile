import { useNavigate } from "react-router-dom";
import { ReelItem } from "@/types/product";
import {
  Heart,
  ShoppingBag,
  Share2,
  Check,
  MessageCircle,
  MoreVertical,
  Bookmark,
  Clock,
  Download,
  Flag,
  UserX,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/hooks/useCurrency";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CommentsDrawer } from "./CommentsDrawer";
import { DescriptionDrawer } from "./DescriptionDrawer";
import { useIsMobile } from "@/hooks/use-mobile";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAiChatStore } from "@/store/aiChatStore";
import { useEffect } from "react";

// Sub-components
import { ReelVideoPlayer } from "./ReelVideoPlayer";
import { ReelActions } from "./ReelActions";
import { ReelBottomInfo } from "./ReelBottomInfo";
import { ShareDrawer } from "./ShareDrawer";
import { useReelInteractions } from "@/hooks/useReelInteractions";
import { useTranslation } from "react-i18next";

// Real-time comment count component
function CommentCount({ productId }: { productId: string }) {
  const queryClient = useQueryClient();
  const { data: count = 0 } = useQuery({
    queryKey: ["comment-count", productId],
    queryFn: async () => {
      const { count: c, error } = await supabase
        .from('product_comments')
        .select('*', { count: 'exact', head: true })
        .eq('product_id', productId)
        .is('parent_comment_id', null);
      if (error) return 0;
      return c || 0;
    },
    refetchOnWindowFocus: false,
    staleTime: 30000,
    enabled: !!productId,
  });

  useEffect(() => {
    if (!productId) return;
    const channel = supabase
      .channel(`comment-count:${productId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'product_comments', filter: `product_id=eq.${productId}` },
        () => queryClient.invalidateQueries({ queryKey: ["comment-count", productId] })
      ).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [productId, queryClient]);

  const formatCount = (c: number) => {
    if (c >= 1000000) return `${(c / 1000000).toFixed(1)}M`;
    if (c >= 1000) return `${(c / 1000).toFixed(1)}K`;
    return c.toString();
  };
  return <span className="text-[11px] font-bold text-foreground dark:text-white !drop-shadow-none">{formatCount(count)}</span>;
}

interface ReelCardProps {
  reel: ReelItem;
  isActive: boolean;
  onLike: (id: string) => void;
}

export function ReelCard({ reel, isActive, onLike }: ReelCardProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { formatPrice } = useCurrency();
  const interactions = useReelInteractions(reel, isActive, onLike);

  const formatCount = (count: number) => {
    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  };

  const handleAiTahlil = () => {
    const { startNewChat, sendMessage, openChat } = useAiChatStore.getState();
    startNewChat();
    openChat();
    const prompt = `"${reel.product.title}" qurilmasi haqida batafsil ma'lumot ber. Texnik xarakteristikalari, afzalliklari, kamchiliklari, narxi va kimga mos ekanligi haqida professional obzor yoz. Qurilma narxi: ${formatPrice(reel.product.price, reel.product.currency || "UZS")}. Qo'shimcha ma'lumot: ${reel.product.description}`;
    sendMessage(prompt);
  };

  // Shared video player props
  const videoPlayerProps = {
    videoUrl: reel.videoUrl,
    thumbnailUrl: reel.thumbnailUrl,
    productId: reel.product.id,
    isActive,
    isPaused: interactions.isPaused,
    isMuted: interactions.isMuted,
    isLongPressing: interactions.isLongPressing,
    showHeart: interactions.showHeart,
    isMobile,
    onTap: (e: React.MouseEvent | React.TouchEvent) => interactions.handleTap(e, isMobile),
    onTouchStart: (e: React.TouchEvent) => {
      if (!isMobile) return;
      e.stopPropagation();
      interactions.longPressTimer.current = setTimeout(() => {
        interactions.setIsPaused(true);
        interactions.setIsLongPressing(true);
        interactions.videoRef.current?.pause();
      }, 500);
    },
    onTouchEnd: (e: React.TouchEvent) => {
      if (!isMobile) return;
      e.stopPropagation();
      if (interactions.longPressTimer.current) clearTimeout(interactions.longPressTimer.current);
      if (interactions.isLongPressing) {
        interactions.setIsPaused(false);
        interactions.setIsLongPressing(false);
        interactions.videoRef.current?.play().catch(() => { });
      }
    },
    onTouchMove: () => { if (interactions.longPressTimer.current) clearTimeout(interactions.longPressTimer.current); },
    onMuteToggle: interactions.toggleMuted,
    onPauseToggle: interactions.setIsPaused,
    videoRef: interactions.videoRef,
  };

  return (
    <div className={cn("h-full w-full bg-reels relative", isMobile ? "flex items-center justify-center" : "flex flex-row")}>

      {/* Download Progress Overlay */}
      {interactions.downloadProgress.isActive && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center p-6 pointer-events-auto bg-black/40 backdrop-blur-md">
          <div className="w-full max-w-xs bg-zinc-900/90 border border-white/20 rounded-[32px] p-8 shadow-2xl animate-in zoom-in-95 duration-200 text-center">
            <div className="flex flex-col items-center gap-6">
              <div className="relative h-24 w-24 flex items-center justify-center">
                <svg className="h-full w-full transform -rotate-90">
                  <circle cx="48" cy="48" r="44" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-white/10" />
                  <circle cx="48" cy="48" r="44" stroke="currentColor" strokeWidth="8" fill="transparent" strokeDasharray={2 * Math.PI * 44} strokeDashoffset={2 * Math.PI * 44 * (1 - interactions.downloadProgress.progress / 100)} className="text-primary transition-all duration-300 ease-out" strokeLinecap="round" />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  {interactions.downloadProgress.isComplete
                    ? <div className="bg-primary rounded-full p-3"><Check className="h-8 w-8 text-black" /></div>
                    : <span className="text-xl font-black text-white">{interactions.downloadProgress.progress}%</span>}
                </div>
              </div>
              <h4 className="text-white font-bold">{interactions.downloadProgress.isComplete ? t("downloaded") : t("download_loading")}</h4>
              {!interactions.downloadProgress.isComplete && (
                <div className="flex items-center justify-center gap-3 text-white/50 text-[10px] font-bold uppercase tracking-widest">
                  <span>{interactions.downloadProgress.eta}</span>
                  <span className="h-1 w-1 rounded-full bg-white/20" />
                  <span>{interactions.downloadProgress.speed}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======== MOBILE LAYOUT (unchanged) ======== */}
      {isMobile ? (
        <>
          <ReelVideoPlayer {...videoPlayerProps} />
          <ReelActions
            reel={reel}
            isLiked={interactions.isLiked}
            likesCount={interactions.likesCount}
            isProductFavorite={interactions.isProductFavorite}
            isSheetOpen={interactions.isSheetOpen}
            onLike={interactions.handleLike}
            onCommentsOpen={() => interactions.setIsCommentsOpen(true)}
            onSheetOpen={interactions.setIsSheetOpen}
            onShare={interactions.handleShare}
            onFavorite={interactions.toggleFavorite}
            onWatchLater={interactions.handleDownload}
            onDownload={interactions.handleDownload}
            onReport={interactions.handleReport}
            onBlock={interactions.handleBlock}
            onNavigateToProduct={() => navigate(`/product/${reel.product.id}`)}
            formatCount={formatCount}
            CommentCountComponent={CommentCount}
          />
          <ReelBottomInfo
            reel={reel}
            user={interactions.user}
            isFollowing={interactions.isFollowing}
            isFollowLoading={interactions.isFollowLoading}
            isProductInCart={interactions.isProductInCart}
            handleFollow={interactions.handleFollow}
            onDescriptionOpen={() => interactions.setIsDescriptionOpen(true)}
            onAddToCart={interactions.handleAddToCart}
            onAiTahlil={handleAiTahlil}
            formatPrice={formatPrice}
          />
        </>
      ) : (
        /* ======== DESKTOP LAYOUT — YouTube Style ======== */
        <>
          {/* Left: Clean video (no overlaid action buttons) */}
          <div className="relative h-full overflow-hidden" style={{ aspectRatio: '9/16' }}>
            <ReelVideoPlayer {...videoPlayerProps} />
            <ReelBottomInfo
              reel={reel}
              user={interactions.user}
              isFollowing={interactions.isFollowing}
              isFollowLoading={interactions.isFollowLoading}
              isProductInCart={interactions.isProductInCart}
              handleFollow={interactions.handleFollow}
              onDescriptionOpen={() => interactions.setIsDescriptionOpen(true)}
              onAddToCart={interactions.handleAddToCart}
              onAiTahlil={handleAiTahlil}
              formatPrice={formatPrice}
              isDesktop
            />
          </div>

          {/* Right: Desktop Action Panel */}
          <div className="flex flex-col items-center justify-end gap-5 py-8 px-1 w-[72px] flex-none">
            <div className="flex flex-col items-center gap-5">

              {/* Like */}
              <button
                onClick={interactions.handleLike}
                className="flex flex-col items-center gap-1 group/btn focus:outline-none"
              >
                <div className="h-12 w-12 rounded-full bg-zinc-100 dark:bg-zinc-800/60 flex items-center justify-center transition-all hover:bg-zinc-200 dark:hover:bg-zinc-700 active:scale-90 shadow-sm">
                  <Heart
                    className={cn("h-6 w-6 transition-colors",
                      interactions.isLiked ? "text-[#FF3040] fill-[#FF3040]" : "text-foreground dark:text-white fill-none"
                    )}
                    strokeWidth={2.5}
                  />
                </div>
                <span className="text-[11px] font-bold text-foreground dark:text-white/90">{formatCount(interactions.likesCount)}</span>
              </button>

              {/* Comment */}
              <button
                onClick={() => interactions.setIsCommentsOpen(true)}
                className="flex flex-col items-center gap-1 group/btn focus:outline-none"
              >
                <div className="h-12 w-12 rounded-full bg-zinc-100 dark:bg-zinc-800/60 flex items-center justify-center transition-all hover:bg-zinc-200 dark:hover:bg-zinc-700 active:scale-90 shadow-sm">
                  <MessageCircle className="h-6 w-6 text-foreground dark:text-white" strokeWidth={2.5} />
                </div>
                <CommentCount productId={reel.product.id} />
              </button>

              {/* Share */}
              <button
                onClick={interactions.handleShare}
                className="focus:outline-none"
              >
                <div className="h-12 w-12 rounded-full bg-zinc-100 dark:bg-zinc-800/60 flex items-center justify-center transition-all hover:bg-zinc-200 dark:hover:bg-zinc-700 active:scale-90 shadow-sm">
                  <Share2 className="h-6 w-6 text-foreground dark:text-white" strokeWidth={2.5} />
                </div>
              </button>

              {/* Save */}
              <button
                onClick={interactions.toggleFavorite}
                className="focus:outline-none"
              >
                <div className="h-12 w-12 rounded-full bg-zinc-100 dark:bg-zinc-800/60 flex items-center justify-center transition-all hover:bg-zinc-200 dark:hover:bg-zinc-700 active:scale-90 shadow-sm">
                  <Bookmark
                    className={cn("h-6 w-6 transition-colors",
                      interactions.isProductFavorite ? "text-primary fill-primary" : "text-foreground dark:text-white fill-none"
                    )}
                    strokeWidth={2.5}
                  />
                </div>
              </button>

              {/* More — Desktop DropdownMenu */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="focus:outline-none">
                    <div className="h-12 w-12 rounded-full bg-zinc-100 dark:bg-zinc-800/60 items-center justify-center hidden md:flex transition-all hover:bg-zinc-200 dark:hover:bg-zinc-700 active:scale-90 shadow-sm">
                      <MoreVertical className="h-6 w-6 text-foreground dark:text-white font-bold" strokeWidth={2.5} />
                    </div>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="left" align="center" className="w-52 rounded-2xl shadow-2xl border-border/40">
                  <DropdownMenuItem onClick={interactions.handleDownload} className="gap-2 h-10 font-bold">
                    <Download className="h-4 w-4" /> {t("download")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={interactions.handleDownload} className="gap-2 h-10 font-bold">
                    <Clock className="h-4 w-4" /> {t("watch_later")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={interactions.handleReport} className="gap-2 h-10 font-bold">
                    <Flag className="h-4 w-4 text-zinc-400" /> {t("report")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={interactions.handleBlock}
                    className="gap-2 text-red-500 focus:text-red-500 h-10 font-bold"
                  >
                    <UserX className="h-4 w-4" /> {t("block")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

            </div>

            {/* Bottom: Product disc */}
            <button
              aria-label={reel.product?.title ? `${reel.product.title} mahsulotini ko'rish` : "Mahsulotni ko'rish"}
              onClick={() => navigate(`/product/${reel.product.id}`)}
              className="h-10 w-10 rounded-full border-[2px] border-white/80 overflow-hidden shadow-xl transition-transform hover:scale-110 active:scale-90 bg-zinc-800 flex items-center justify-center p-0"
            >
              {reel.product.images?.[0] || reel.thumbnailUrl ? (
                <img
                  src={reel.product.images?.[0] || reel.thumbnailUrl}
                  alt={reel.product?.title || ""}
                  className="h-full w-full object-cover"
                />
              ) : (
                <ShoppingBag className="h-4 w-4 text-white/50" />
              )}
            </button>
          </div>

          {/* AI + Cart floating buttons next to AI chat bubble */}
          {isActive && (
            <div className="fixed bottom-6 right-[88px] flex flex-col items-end gap-2 z-[97]">
              {/* AI Tahlil */}
              <button
                onClick={handleAiTahlil}
                className="flex items-center gap-2 h-12 px-5 rounded-2xl bg-zinc-900/95 border border-white/15 text-white shadow-xl active:scale-95 transition-all focus:outline-none backdrop-blur-sm"
              >
                <Sparkles className="h-5 w-5 shrink-0" strokeWidth={2} />
                <span className="text-[13px] font-bold">{t("ai_analysis")}</span>
              </button>

              {/* Cart */}
              <button
                onClick={interactions.handleAddToCart}
                className={cn(
                  "flex items-center gap-2 h-12 px-5 rounded-2xl shadow-xl active:scale-95 transition-all focus:outline-none backdrop-blur-sm border",
                  interactions.isProductInCart
                    ? "bg-green-500 border-green-400 text-white"
                    : "bg-zinc-900/95 border-white/15 text-white"
                )}
              >
                {interactions.isProductInCart ? (
                  <>
                    <Check className="h-5 w-5 shrink-0" strokeWidth={3} />
                    <span className="text-[13px] font-bold">{t("in_cart")}</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-5 w-5 shrink-0" strokeWidth={2} />
                    <span className="text-[13px] font-bold">
                      {t("add_to_cart_btn")} — {formatPrice(reel.product.price, reel.product.currency || "UZS")}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </>
      )}

      <CommentsDrawer
        isOpen={interactions.isCommentsOpen}
        onOpenChange={interactions.setIsCommentsOpen}
        productId={reel.product.id}
      />
      <DescriptionDrawer
        isOpen={interactions.isDescriptionOpen}
        onOpenChange={interactions.setIsDescriptionOpen}
        title={reel.product.title}
        description={reel.product.description || ""}
        price={formatPrice(reel.product.price, reel.product.currency || "UZS")}
        sellerName={reel.author?.username || reel.product.author?.username}
        sellerAvatar={reel.author?.avatarUrl || reel.product.author?.avatarUrl}
      />
      <ShareDrawer
        isOpen={interactions.isShareDrawerOpen}
        onOpenChange={interactions.setIsShareDrawerOpen}
        productTitle={reel.product.title}
        url={interactions.getShareUrl()}
        thumbnailUrl={reel.thumbnailUrl}
      />
    </div>
  );
}
