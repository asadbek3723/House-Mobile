import { useNavigate } from "react-router-dom";
import { User as UserIcon, Check, ShoppingBag, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { useTranslation } from "react-i18next";

interface ReelBottomInfoProps {
    reel: any;
    user: any;
    isFollowing: boolean;
    isFollowLoading: boolean;
    isProductInCart: boolean;
    handleFollow: (e: React.MouseEvent) => void;
    onDescriptionOpen: () => void;
    onAddToCart: () => void;
    onAiTahlil: () => void;
    formatPrice: (price: number, currency: string) => string;
    isDesktop?: boolean;
}

export function ReelBottomInfo({
    reel,
    user,
    isFollowing,
    isFollowLoading,
    isProductInCart,
    handleFollow,
    onDescriptionOpen,
    onAddToCart,
    onAiTahlil,
    formatPrice,
    isDesktop = false,
}: ReelBottomInfoProps) {
    const { t } = useTranslation();
    const navigate = useNavigate();

    return (
        <div className={cn(
            "absolute bottom-0 left-0 right-0 px-4 pt-40 bg-gradient-to-t from-black/90 via-black/40 to-transparent z-10 pointer-events-none transition-all duration-300",
            isDesktop ? "pb-6" : "pb-[100px] pr-[72px]"
        )}>
            <div className="flex flex-col gap-2.5 pointer-events-auto max-w-full">
                {/* Profile Header */}
                <div className="flex items-center gap-3">
                    <div
                        className="flex items-center gap-3 cursor-pointer transition-opacity hover:opacity-80"
                        onClick={(e) => { e.stopPropagation(); navigate(`/profile/${reel.author?.id || reel.product.sellerId}`); }}
                    >
                        <Avatar className="h-[32px] w-[32px] border border-white/30 shadow-xl">
                            <AvatarImage src={reel.author?.avatarUrl} />
                            <AvatarFallback>
                                <UserIcon className="h-4 w-4 text-white/50" />
                            </AvatarFallback>
                        </Avatar>
                        <div className="flex items-center flex-nowrap gap-1">
                            <span className="text-white font-bold text-[14px] tracking-tight drop-shadow-[0_1px_4px_rgba(0,0,0,1)]">
                                {reel.author?.username || "house_mobile"}
                            </span>
                            {(reel.author?.role === 'super_admin' || reel.author?.role === 'blogger' || reel.author?.role === 'seller') && (
                                <VerifiedBadge size={14} className="drop-shadow-[0_1px_4px_rgba(0,0,0,1)]" />
                            )}
                        </div>
                    </div>

                    {user?.id !== (reel.author?.id || reel.product.sellerId) && (
                        <button
                            disabled={isFollowLoading}
                            onClick={handleFollow}
                            className={cn(
                                "h-[26px] px-3.5 text-[12px] font-bold border border-white/50 rounded-[6px] text-white transition-all active:scale-95 drop-shadow-lg",
                                isFollowing ? "bg-transparent opacity-80" : "bg-transparent"
                            )}
                        >
                            {isFollowLoading ? "..." : isFollowing ? t("following") : t("follow")}
                        </button>
                    )}
                </div>

                {/* Action Buttons Layer (AI + Add to Cart with Price) - ONLY MOBILE */}
                {!isDesktop && (
                    <div className="flex items-center gap-2 mt-1">
                        {/* AI Tahlil Button */}
                        <button
                            onClick={(e) => { e.stopPropagation(); onAiTahlil(); }}
                            className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-zinc-900/40 border border-white/10 text-white backdrop-blur-md active:scale-95 transition-all"
                        >
                            <Sparkles className="h-4 w-4 text-primary" strokeWidth={2.5} />
                            <span className="text-[12px] font-bold">{t("ai_analysis")}</span>
                        </button>

                        {/* Add to Cart with Price Button */}
                        <div className="flex flex-col gap-1.5 flex-1">
                            <button
                                onClick={(e) => { e.stopPropagation(); onAddToCart(); }}
                                className={cn(
                                    "flex items-center gap-2 h-9 px-4 rounded-xl border backdrop-blur-md active:scale-95 transition-all w-full justify-center",
                                    isProductInCart
                                        ? "bg-green-500/80 border-green-400 text-white"
                                        : "bg-primary border-primary/50 text-primary-foreground"
                                )}
                            >
                                {isProductInCart ? (
                                    <>
                                        <Check className="h-4 w-4" strokeWidth={3} />
                                        <span className="text-[12px] font-bold">{t("in_cart")}</span>
                                    </>
                                ) : (
                                    <>
                                        <ShoppingBag className="h-4 w-4" strokeWidth={2.5} />
                                        <span className="text-[12px] font-bold whitespace-nowrap">
                                            {formatPrice(reel.product.price, reel.product.currency || "UZS")}
                                        </span>
                                    </>
                                )}
                            </button>

                            {/* Stock Badge */}
                            {reel.product.stockCount !== null && reel.product.stockCount !== undefined && (
                                <div className={cn(
                                    "flex items-center justify-center gap-1.5 px-2 py-0.5 rounded-lg border text-[10px] font-black uppercase tracking-wider backdrop-blur-sm",
                                    reel.product.stockCount === 0
                                        ? "bg-zinc-900/60 border-zinc-700 text-zinc-400"
                                        : reel.product.stockCount < 5
                                            ? "bg-amber-500/60 border-amber-400 text-white animate-pulse"
                                            : "bg-emerald-500/60 border-emerald-400 text-white"
                                )}>
                                    {reel.product.stockCount === 0 ? "Sotilgan" : `${reel.product.stockCount} ta qoldi`}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Desktop Stock Info */}
                {isDesktop && reel.product.stockCount !== null && reel.product.stockCount !== undefined && (
                    <div className={cn(
                        "mt-1 px-3 py-1 rounded-lg border text-[11px] font-black uppercase tracking-wider inline-flex w-fit backdrop-blur-sm",
                        reel.product.stockCount === 0
                            ? "bg-zinc-900/60 border-zinc-700 text-zinc-400"
                            : reel.product.stockCount < 5
                                ? "bg-amber-500/60 border-amber-400 text-white"
                                : "bg-emerald-500/60 border-emerald-400 text-white"
                    )}>
                        {reel.product.stockCount === 0 ? "Sotilgan" : `${reel.product.stockCount} ta qoldi`}
                    </div>
                )}

                {/* Content Section */}
                <div className="mt-1">
                    <div className="flex items-baseline gap-1.5 max-w-[95%]">
                        <button
                            onClick={(e) => { e.stopPropagation(); onDescriptionOpen(); }}
                            className="text-white/95 text-[13px] leading-relaxed drop-shadow-[0_1px_4px_rgba(0,0,0,1)] text-left line-clamp-2"
                        >
                            <span className="font-bold">{reel.product.title} </span>
                            {reel.product.description || ""}
                        </button>
                        <button
                            onClick={(e) => { e.stopPropagation(); onDescriptionOpen(); }}
                            className="text-white/70 text-[12px] font-bold shrink-0 drop-shadow-lg hover:text-white transition-colors"
                        >{t("more")}</button>
                    </div>
                </div>
            </div>
        </div>
    );
};
