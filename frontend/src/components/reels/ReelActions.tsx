import { Heart, MessageCircle, MoreVertical, Share2, Bookmark, Clock, Download, Flag, UserX, ShoppingBag, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/use-mobile";

interface ReelActionsProps {
    reel: any;
    isLiked: boolean;
    likesCount: number;
    isProductFavorite: boolean;
    isSheetOpen: boolean;
    onLike: () => void;
    onCommentsOpen: () => void;
    onSheetOpen: (open: boolean) => void;
    onShare: () => void;
    onFavorite: () => void;
    onWatchLater: () => void;
    onDownload: () => void;
    onReport: () => void;
    onBlock: () => void;
    onNavigateToProduct: () => void;
    onAddToCart: () => void;
    isProductInCart: boolean;
    formatPrice: (price: number, currency: string) => string;
    formatCount: (count: number) => string;
    CommentCountComponent: React.ComponentType<{ productId: string }>;
}

export function ReelActions({
    reel,
    isLiked,
    likesCount,
    isProductFavorite,
    isSheetOpen,
    onLike,
    onCommentsOpen,
    onSheetOpen,
    onShare,
    onFavorite,
    onWatchLater,
    onDownload,
    onReport,
    onBlock,
    onNavigateToProduct,
    onAddToCart,
    isProductInCart,
    formatPrice,
    formatCount,
    CommentCountComponent: CommentCount,
}: ReelActionsProps) {
    const isMobile = useIsMobile();
    if (!isMobile) return null; // Desktop uses ReelCard's inline action panel

    return (
        <div className="absolute right-0 bottom-6 flex flex-col items-center gap-7 z-20 px-4">
            {/* Interaction Section */}
            <div className="flex flex-col items-center gap-5">
                {/* Like */}
                <div className="flex flex-col items-center">
                    <button
                        onClick={(e) => { e.stopPropagation(); onLike(); }}
                        className="group/btn flex flex-col items-center transition-transform active:scale-125 focus:outline-none"
                    >
                        <Heart
                            className={cn("h-7 w-7 transition-all drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]", isLiked ? "text-[#FF3040] fill-[#FF3040]" : "text-white fill-none")}
                            strokeWidth={2}
                        />
                    </button>
                    <span className="text-[12px] font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)] mt-1.5">{formatCount(likesCount)}</span>
                </div>

                {/* Cart (In Message/Comment Position) */}
                <button
                    onClick={(e) => { e.stopPropagation(); onAddToCart(); }}
                    className={cn(
                        "group/cart flex flex-col items-center transition-all active:scale-125 focus:outline-none",
                        isProductInCart ? "text-green-500" : "text-white"
                    )}
                >
                    {isProductInCart ? (
                        <>
                            <div className="p-0.5"><Check className="h-7 w-7" strokeWidth={3} /></div>
                            <span className="text-[10px] font-bold drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)] mt-1 tracking-tighter uppercase whitespace-nowrap">
                                Savatda
                            </span>
                        </>
                    ) : (
                        <>
                            <ShoppingBag className="h-7 w-7 drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]" strokeWidth={2} />
                            <span className="text-[10px] font-bold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)] mt-1 tracking-tighter uppercase whitespace-nowrap">
                                {formatPrice(reel.product.price, reel.product.currency || "UZS")}
                            </span>
                        </>
                    )}
                </button>

                {/* Share (Instagram Style Plane) */}
                <button
                    onClick={(e) => { e.stopPropagation(); onShare(); }}
                    className="flex flex-col items-center transition-transform active:scale-125 text-white focus:outline-none"
                >
                    <Share2 className="h-7 w-7 drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)] transform rotate-[-15deg]" strokeWidth={2} />
                </button>

                {/* Bookmark (Save) */}
                <button
                    onClick={(e) => { e.stopPropagation(); onFavorite(); }}
                    className={cn(
                        "flex flex-col items-center transition-transform active:scale-125 focus:outline-none",
                        isProductFavorite ? "text-white" : "text-white"
                    )}
                >
                    <Bookmark className={cn("h-7 w-7 drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]", isProductFavorite ? "fill-white" : "fill-none")} strokeWidth={2} />
                </button>

                {/* More / Sheet */}
                <Sheet open={isSheetOpen} onOpenChange={onSheetOpen}>
                    <SheetTrigger asChild>
                        <button
                            onClick={(e) => { e.stopPropagation(); onSheetOpen(true); }}
                            className="flex flex-col items-center transition-transform active:scale-125 text-white focus:outline-none"
                        >
                            <MoreVertical className="h-7 w-7 drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]" strokeWidth={2} />
                        </button>
                    </SheetTrigger>
                    <SheetContent side="bottom" className="rounded-t-[32px] px-6 pb-12 border-none bg-background/80 dark:bg-black/60 backdrop-blur-3xl shadow-2xl text-foreground dark:text-white">
                        <div className="w-12 h-1.5 bg-muted-foreground/20 rounded-full mx-auto mb-8 mt-2" />
                        <SheetHeader className="sr-only">
                            <SheetTitle>Reels amallari</SheetTitle>
                            <SheetDescription>Ushbu Reels uchun mavjud harakatlar ro'yxati</SheetDescription>
                        </SheetHeader>

                        <div className="grid grid-cols-2 gap-4">
                            <Button
                                variant="ghost"
                                className="flex flex-col items-center justify-center gap-2 h-28 rounded-2xl bg-muted/50 hover:bg-muted border border-border transition-all text-foreground dark:text-white active:scale-95"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onSheetOpen(false);
                                    onShare();
                                }}
                            >
                                <div className="p-3 rounded-xl bg-blue-500/20 text-blue-400">
                                    <Share2 className="h-7 w-7" />
                                </div>
                                <span className="text-xs font-bold">Ulashish</span>
                            </Button>

                            <Button
                                variant="ghost"
                                className="flex flex-col items-center justify-center gap-2 h-28 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all text-white active:scale-95"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onSheetOpen(false);
                                    onFavorite();
                                }}
                            >
                                <div className={cn("p-3 rounded-xl bg-pink-500/20", isProductFavorite ? "text-pink-500" : "text-pink-400")}>
                                    <Bookmark className={cn("h-7 w-7", isProductFavorite && "fill-current")} />
                                </div>
                                <span className="text-xs font-bold">{isProductFavorite ? "Saqlandi" : "Saqlash"}</span>
                            </Button>

                            <Button
                                variant="ghost"
                                className="flex flex-col items-center justify-center gap-2 h-28 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all text-white active:scale-95"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onSheetOpen(false);
                                    onWatchLater();
                                }}
                            >
                                <div className="p-3 rounded-xl bg-amber-500/20 text-amber-400">
                                    <Clock className="h-7 w-7" />
                                </div>
                                <span className="text-xs font-bold">Keyinroq</span>
                            </Button>

                            <Button
                                variant="ghost"
                                className="flex flex-col items-center justify-center gap-2 h-28 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all text-white active:scale-95"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onSheetOpen(false);
                                    onDownload();
                                }}
                            >
                                <div className="p-3 rounded-xl bg-emerald-500/20 text-emerald-400">
                                    <Download className="h-7 w-7" />
                                </div>
                                <span className="text-xs font-bold">Yuklab olish</span>
                            </Button>

                            <Button
                                variant="ghost"
                                className="flex flex-col items-center justify-center gap-2 h-24 rounded-2xl bg-muted/50 hover:bg-muted border border-border transition-all text-foreground dark:text-white active:scale-95 col-span-2"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onSheetOpen(false);
                                    onReport();
                                }}
                            >
                                <div className="flex items-center gap-3">
                                    <Flag className="h-5 w-5 text-zinc-400" />
                                    <span className="text-sm font-bold">Shikoyat qilish</span>
                                </div>
                            </Button>

                            <Button
                                variant="ghost"
                                className="flex items-center justify-between px-6 h-16 rounded-2xl bg-red-500/10 hover:bg-red-500/20 text-red-500 transition-all active:scale-[0.98] shadow-sm col-span-2 mt-2 border border-red-500/10"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onSheetOpen(false);
                                    onBlock();
                                }}
                            >
                                <div className="flex items-center gap-4">
                                    <div className="p-2.5 rounded-xl bg-red-500/10">
                                        <UserX className="h-5 w-5" />
                                    </div>
                                    <span className="text-[15px] font-black">Bloklash</span>
                                </div>
                            </Button>
                        </div>
                    </SheetContent>
                </Sheet>

                <button
                    onClick={(e) => { e.stopPropagation(); onNavigateToProduct(); }}
                    className="h-10 w-10 rounded-full border-[2px] border-white/90 overflow-hidden shadow-xl mt-2 transition-transform hover:scale-110 active:scale-90 bg-zinc-800 flex items-center justify-center p-0"
                >
                    {reel.product.images[0] || reel.thumbnailUrl || reel.product.author?.avatarUrl ? (
                        <img
                            src={reel.product.images[0] || reel.thumbnailUrl || reel.product.author?.avatarUrl}
                            alt=""
                            className="h-full w-full object-cover"
                        />
                    ) : (
                        <ShoppingBag className="h-4 w-4 text-white/50" />
                    )}
                </button>
            </div>
        </div>
    );
}
