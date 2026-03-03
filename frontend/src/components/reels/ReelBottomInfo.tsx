import { useNavigate } from "react-router-dom";
import { User as UserIcon, Check, ShoppingBag, FileText, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { Button } from "@/components/ui/button";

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
    const navigate = useNavigate();

    return (
        <div className={`absolute bottom-0 left-0 ${isDesktop ? 'right-0' : 'right-[72px]'} px-4 pt-40 pb-6 bg-gradient-to-t from-black/80 via-black/20 to-transparent z-10 pointer-events-none`}>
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
                                <VerifiedBadge size={14} strokeWidth={2.5} className="drop-shadow-[0_1px_4px_rgba(0,0,0,1)]" />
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
                            {isFollowLoading ? "..." : isFollowing ? "Following" : "Follow"}
                        </button>
                    )}
                </div>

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
                        >... more</button>
                    </div>
                </div>
            </div>
        </div>
    );
};
