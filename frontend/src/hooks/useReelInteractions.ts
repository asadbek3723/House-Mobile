import { useState, useRef, useEffect } from "react";
import { toast } from "sonner";
import { socialService } from "@/services/api/social";
import { historyService } from "@/services/api/history";
import { useWatchLaterStore } from "@/store/watchLaterStore";
import { useAuthStore } from "@/store/authStore";
import { useNavigate } from "react-router-dom";
import { useUiStore } from "@/store/uiStore";
import { useFavoritesStore } from "@/store/favoritesStore";
import { useCartStore } from "@/store/cartStore";

export function useReelInteractions(reel: any, isActive: boolean, onLike: (id: string) => void) {
    const navigate = useNavigate();
    const { isAuthenticated, user } = useAuthStore();
    const { toggleFavorite, isFavorite } = useFavoritesStore();
    const { addToCart, isInCart } = useCartStore();
    const { addItem: addToWatchLater } = useWatchLaterStore();
    const { isMuted, toggleMuted } = useUiStore();

    const [isLiked, setIsLiked] = useState(reel.isLiked);
    const [likesCount, setLikesCount] = useState(reel.likes);
    const [showHeart, setShowHeart] = useState(false);
    const [isFollowing, setIsFollowing] = useState(false);
    const [isFollowLoading, setIsFollowLoading] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const [isLongPressing, setIsLongPressing] = useState(false);
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [isCommentsOpen, setIsCommentsOpen] = useState(false);
    const [isDescriptionOpen, setIsDescriptionOpen] = useState(false);
    const [isShareDrawerOpen, setIsShareDrawerOpen] = useState(false);

    const [downloadProgress, setDownloadProgress] = useState({
        progress: 0,
        speed: "0 MB/s",
        eta: "0s",
        isActive: false,
        isComplete: false
    });

    const videoRef = useRef<HTMLVideoElement>(null);
    const lastTapRef = useRef<number>(0);
    const clickTimerRef = useRef<NodeJS.Timeout | null>(null);
    const longPressTimer = useRef<NodeJS.Timeout | null>(null);

    // Follow status check
    useEffect(() => {
        const checkFollow = async () => {
            if (isAuthenticated && reel.author?.id) {
                try {
                    const status = await socialService.isFollowing(reel.author.id);
                    setIsFollowing(status);
                } catch (error) { }
            }
        };
        checkFollow();
    }, [reel.author?.id, isAuthenticated]);

    // History tracking
    useEffect(() => {
        if (isActive && isAuthenticated) {
            const timer = setTimeout(() => {
                historyService.addToHistory('reel', reel.product.id);
            }, 2000);
            return () => clearTimeout(timer);
        }
    }, [isActive, isAuthenticated, reel.product.id]);

    const handleLike = async () => {
        if (!isAuthenticated) {
            toast.error("Iltimos, avval tizimga kiring");
            navigate("/auth");
            return;
        }
        try {
            const newLikedState = !isLiked;
            setIsLiked(newLikedState);
            setLikesCount(prev => newLikedState ? prev + 1 : Math.max(0, prev - 1));
            await socialService.toggleLike(reel.product.id);
            onLike(reel.id);
        } catch (error) {
            setIsLiked(!isLiked);
            setLikesCount(prev => (!isLiked ? prev - 1 : prev + 1));
            toast.error("Xatolik yuz berdi");
        }
    };

    const handleTap = (e: any, isMobile: boolean) => {
        if (isMobile && e.type === 'touchstart') return;

        const now = Date.now();
        const DOUBLE_TAP_DELAY = 300;

        if (now - lastTapRef.current < DOUBLE_TAP_DELAY) {
            if (clickTimerRef.current) {
                clearTimeout(clickTimerRef.current);
                clickTimerRef.current = null;
            }
            if (!isLiked) handleLike();
            setShowHeart(true);
            setTimeout(() => setShowHeart(false), 1000);
            lastTapRef.current = 0;
        } else {
            lastTapRef.current = now;
            clickTimerRef.current = setTimeout(() => {
                toggleMuted();
                clickTimerRef.current = null;
            }, DOUBLE_TAP_DELAY);
        }
    };

    const handleFollow = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!isAuthenticated) {
            toast.error("Iltimos, avval tizimga kiring");
            navigate("/auth");
            return;
        }
        setIsFollowLoading(true);
        try {
            const authorId = reel.author?.id || reel.product.sellerId;
            if (isFollowing) {
                await socialService.unfollow(authorId);
                setIsFollowing(false);
                toast.success("Obuna bekor qilindi");
            } else {
                await socialService.follow(authorId);
                setIsFollowing(true);
                toast.success("Obuna bo'lindi");
            }
        } catch (error) {
            toast.error("Xatolik yuz berdi");
        } finally {
            setIsFollowLoading(false);
        }
    };

    const handleDownload = async () => {
        if (downloadProgress.isActive) return;
        try {
            setDownloadProgress(prev => ({ ...prev, isActive: true, progress: 0, isComplete: false }));
            const xhr = new XMLHttpRequest();
            xhr.open("GET", reel.videoUrl, true);
            xhr.responseType = "blob";
            let startTime = Date.now();

            xhr.onprogress = (event) => {
                if (event.lengthComputable) {
                    const progress = Math.round((event.loaded / event.total) * 100);
                    const elapsedTime = (Date.now() - startTime) / 1000;
                    const speedBps = event.loaded / elapsedTime;
                    const speedMbps = (speedBps / (1024 * 1024)).toFixed(1);
                    const remainingBytes = event.total - event.loaded;
                    const remainingSeconds = Math.round(remainingBytes / speedBps);
                    const eta = remainingSeconds > 60
                        ? `${Math.floor(remainingSeconds / 60)}m ${remainingSeconds % 60}s`
                        : `${remainingSeconds}s`;

                    setDownloadProgress(prev => ({
                        ...prev,
                        progress,
                        speed: `${speedMbps} MB/s`,
                        eta: progress === 100 ? "Tayyorlanmoqda..." : eta
                    }));
                }
            };

            xhr.onload = () => {
                if (xhr.status === 200) {
                    const url = window.URL.createObjectURL(xhr.response);
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = `${reel.product.title.replace(/\s+/g, '_')}.mp4`;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    window.URL.revokeObjectURL(url);
                    setDownloadProgress(prev => ({ ...prev, isComplete: true, progress: 100 }));
                    toast.success("Video muvaffaqiyatli yuklab olindi");
                    setTimeout(() => setDownloadProgress(prev => ({ ...prev, isActive: false })), 2000);
                }
            };
            xhr.onerror = () => {
                setDownloadProgress(prev => ({ ...prev, isActive: false }));
                toast.error("Yuklab olishda xatolik yuz berdi");
            };
            xhr.send();
            await addToWatchLater(reel.product);
        } catch (err) {
            setDownloadProgress(prev => ({ ...prev, isActive: false }));
        }
    };

    const getShareUrl = () => `${window.location.origin}/reels?id=${reel.product.id}`;

    const handleShare = async () => {
        const url = getShareUrl();
        const shareText = `🔥 Ko'ring! ${reel.product.title}\n\nHouse Mobile — Sifatli qurilmalar va qulay narxlar markazi! 📱✨\n\n${url}\n\n#HouseMobile #Reels #Gadgets #Uzbekistan`;

        try {
            if (navigator.share) {
                await navigator.share({
                    title: reel.product.title,
                    text: shareText,
                    url: url
                });
            } else {
                // Desktop: open share drawer with real links
                setIsShareDrawerOpen(true);
            }
        } catch (err) {
            // User cancelled native share — open drawer as fallback
            setIsShareDrawerOpen(true);
        }
    };

    const handleReport = () => {
        const reports = JSON.parse(localStorage.getItem('reel_reports') || '[]');
        if (reports.some((r: any) => r.productId === reel.product.id)) {
            toast.info("Bu kontent uchun allaqachon shikoyat yuborgansiz");
            return;
        }
        reports.push({ productId: reel.product.id, reason: 'inappropriate', created_at: new Date().toISOString() });
        localStorage.setItem('reel_reports', JSON.stringify(reports));
        toast.success("Shikoyat yuborildi");
    };

    const handleBlock = () => {
        const authorId = reel.author?.id || reel.product.sellerId;
        if (!authorId) return;
        const blocked = JSON.parse(localStorage.getItem('blocked_users') || '[]');
        if (!blocked.includes(authorId)) {
            blocked.push(authorId);
            localStorage.setItem('blocked_users', JSON.stringify(blocked));
            toast.success("Foydalanuvchi bloklandi");
        }
    };

    return {
        isLiked, likesCount, showHeart, isFollowing, isFollowLoading,
        isPaused, setIsPaused, isLongPressing, setIsLongPressing,
        isSheetOpen, setIsSheetOpen, isCommentsOpen, setIsCommentsOpen,
        isDescriptionOpen, setIsDescriptionOpen,
        isShareDrawerOpen, setIsShareDrawerOpen,
        downloadProgress,
        videoRef, longPressTimer,
        handleLike, handleTap, handleFollow, handleDownload, handleShare, handleReport, handleBlock,
        getShareUrl,
        isProductFavorite: isFavorite(reel.product.id),
        isProductInCart: isInCart(reel.product.id),
        toggleFavorite: () => toggleFavorite(reel.product),
        handleAddToCart: () => {
            if (!isAuthenticated) { navigate("/auth"); return; }
            addToCart(reel.product);
            toast.success("Savatchaga qo'shildi");
        },
        isMuted, toggleMuted,
        user, isAuthenticated
    };
}
