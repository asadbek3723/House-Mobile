import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "react-i18next";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Play, Share2, Loader2, ThumbsUp, ThumbsDown, Bookmark, Download, MoreHorizontal, Flag, Link2, EyeOff, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/store/authStore";
import { postService, PublicPost } from "@/services/api/posts";
import { productService } from "@/services/api/products";
import { ReelItem } from "@/types/product";
import { socialService } from "@/services/api/social";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { PostComments } from "@/components/posts/PostComments";
import { historyService } from "@/services/api/history";
import {
    Drawer,
    DrawerContent,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from "@/components/ui/drawer";
import { BottomNav } from "@/components/layout/BottomNav";
import { Helmet } from "react-helmet-async";
import { useSidebarStore } from "@/store/sidebarStore";
import { YoutubeVideoPlayer, NextVideoItem } from "@/components/posts/YoutubeVideoPlayer";

const RecommendedVideoItem = ({ p, isSidebar, t }: { p: PublicPost, isSidebar: boolean, t: any }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [videoDuration, setVideoDuration] = useState<string | null>(null);

    useEffect(() => {
        if (p.mediaType !== 'video' || !p.mediaUrl) return;
        const vid = document.createElement('video');
        vid.preload = 'metadata';
        vid.src = p.mediaUrl;
        vid.onloadedmetadata = () => {
            const d = vid.duration;
            if (isFinite(d) && d > 0) {
                const h = Math.floor(d / 3600);
                const m = Math.floor((d % 3600) / 60);
                const s = Math.floor(d % 60);
                setVideoDuration(
                    h > 0
                        ? `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`
                        : `${m}:${s < 10 ? '0' : ''}${s}`
                );
            }
            vid.src = '';
        };
    }, [p.mediaUrl, p.mediaType]);

    const handleMouseEnter = () => {
        if (videoRef.current) {
            videoRef.current.play().catch(() => { });
        }
    };

    const handleMouseLeave = () => {
        if (videoRef.current) {
            videoRef.current.pause();
            videoRef.current.currentTime = 0;
        }
    };

    return (
        <Link
            key={p.id}
            to={`/post/${p.id}`}
            className={cn(
                "flex gap-3 group cursor-pointer",
                isSidebar ? "flex-col" : "flex-col md:flex-row"
            )}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            role="article"
            aria-label={t("view_item", { item: p.content || "Post" })}
        >
            {/* Thumbnail */}
            <div className={cn(
                "relative aspect-video bg-zinc-100 dark:bg-zinc-900 rounded-xl overflow-hidden shrink-0",
                isSidebar ? "w-full" : "w-full md:w-[168px]"
            )}>
                {p.mediaUrl ? (
                    p.mediaType === 'video' ? (
                        <video
                            ref={videoRef}
                            src={p.mediaUrl}
                            className="w-full h-full object-cover"
                            preload="metadata"
                            muted
                            playsInline
                            aria-hidden="true"
                        />
                    ) : (
                        <img
                            src={p.mediaUrl}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            alt={p.content || "Post media"}
                            loading="lazy"
                            decoding="async"
                        />
                    )
                ) : (
                    <div className="w-full h-full flex items-center justify-center" aria-hidden="true">
                        <Play className="h-6 w-6 text-zinc-300" />
                    </div>
                )}
                {p.mediaType === 'video' && videoDuration && (
                    <div className="absolute bottom-1.5 right-1.5 bg-black/80 text-[10px] text-white px-1.5 py-0.5 rounded font-bold">
                        {videoDuration}
                    </div>
                )}
            </div>
            {/* Content */}
            <div className="flex-1 flex flex-col gap-0.5 min-w-0 px-1 md:px-0 pt-1 md:pt-0.5">
                <h4 className="text-[14px] font-semibold leading-snug line-clamp-2 text-foreground">
                    {p.content}
                </h4>
                <div className="flex flex-col text-[12px] text-muted-foreground mt-1">
                    <span className="flex items-center gap-1 font-medium">
                        {p.author?.fullName}
                        <VerifiedBadge size={10} />
                    </span>
                    <div className="flex items-center gap-1 font-medium">
                        <span>{p.views.toLocaleString()} {t("views_count")}</span>
                        <span className="text-[8px] opacity-50" aria-hidden="true">•</span>
                        <span>{new Date(p.created_at).toLocaleDateString()}</span>
                    </div>
                </div>
            </div>
        </Link>
    );
};

/* ── Sidebar Reel Card (portrait, compact — ReelItem type) ── */
const SidebarReelCard = ({ reel }: { reel: ReelItem }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    if (!reel?.product?.id) return null;
    return (
        <Link
            to={`/reels?id=${reel.product.id}`}
            className="group flex flex-col gap-1.5"
            aria-label={reel.product.name || "Reel"}
            onMouseEnter={() => videoRef.current?.play().catch(() => {})}
            onMouseLeave={() => {
                if (videoRef.current) {
                    videoRef.current.pause();
                    videoRef.current.currentTime = 0;
                }
            }}
        >
            <div className="relative aspect-[9/16] bg-zinc-900 rounded-xl overflow-hidden">
                {reel.thumbnailUrl && (
                    <img
                        src={reel.thumbnailUrl}
                        className="w-full h-full object-cover transition-opacity duration-300 group-hover:opacity-0"
                        alt={reel.product.name}
                        loading="lazy"
                    />
                )}
                {reel.videoUrl && (
                    <video
                        ref={videoRef}
                        src={reel.videoUrl}
                        className="absolute inset-0 w-full h-full object-cover"
                        muted
                        playsInline
                        preload="metadata"
                    />
                )}
                {/* Gradient + title overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent pointer-events-none" />
                <p className="absolute bottom-1.5 left-1.5 right-1.5 text-white text-[10px] font-semibold line-clamp-2 leading-tight drop-shadow pointer-events-none">
                    {reel.product.name}
                </p>
            </div>
            <div className="flex flex-col gap-0.5 px-0.5">
                <span className="text-[11px] font-semibold text-foreground truncate leading-tight">
                    {reel.product.title || reel.product.name}
                </span>
                {reel.product.description && (
                    <p className="text-[10px] text-muted-foreground line-clamp-1 leading-snug">
                        {reel.product.description}
                    </p>
                )}
                <span className="text-[10px] text-muted-foreground/70 truncate">
                    {reel.author?.fullName}
                </span>
            </div>
        </Link>
    );
};

/* ── Reels Carousel (3 per page, < > navigation, ReelItem type) ── */
const ReelsCarousel = ({ reels, t }: { reels: ReelItem[]; t: any }) => {
    const [page, setPage] = useState(0);
    const [direction, setDirection] = useState<1 | -1>(1);
    const perPage = 3;
    const totalPages = Math.ceil(reels.length / perPage);
    const current = reels.slice(page * perPage, (page + 1) * perPage);

    const goNext = () => {
        if (page < totalPages - 1) { setDirection(1); setPage(p => p + 1); }
    };
    const goPrev = () => {
        if (page > 0) { setDirection(-1); setPage(p => p - 1); }
    };

    if (reels.length === 0) return null;

    return (
        <div className="space-y-2">
            {/* Header */}
            <span className="text-[12px] font-black uppercase tracking-widest text-muted-foreground px-0.5">
                Reels
            </span>

            {/* Carousel grid with absolute nav buttons */}
            {/* group: hover bo'lganda tugmalar ko'rinadi; overflow-visible: tugmalar yarmi tashqariga chiqadi */}
            <div className="relative group">
                {/* < Prev — chap video chap tomonidan yarmi chiqib turadi */}
                {page > 0 && (
                    <button
                        onClick={goPrev}
                        className="absolute left-[-14px] top-[40%] -translate-y-1/2 z-10 h-9 w-9 rounded-full bg-background/80 backdrop-blur-md shadow-lg border border-border/50 flex items-center justify-center hover:bg-background transition-all opacity-0 group-hover:opacity-100"
                        aria-label="Oldingi"
                    >
                        <ChevronLeft className="h-5 w-5" />
                    </button>
                )}

                {/* > Next — o'ng video o'ng tomonidan yarmi chiqib turadi */}
                {page < totalPages - 1 && (
                    <button
                        onClick={goNext}
                        className="absolute right-[-14px] top-[40%] -translate-y-1/2 z-10 h-9 w-9 rounded-full bg-background/80 backdrop-blur-md shadow-lg border border-border/50 flex items-center justify-center hover:bg-background transition-all opacity-0 group-hover:opacity-100"
                        aria-label="Keyingi"
                    >
                        <ChevronRight className="h-5 w-5" />
                    </button>
                )}

                {/* overflow-hidden faqat animatsiya uchun ichki div da */}
                <div className="overflow-hidden">
                    <AnimatePresence mode="wait" custom={direction}>
                        <motion.div
                            key={page}
                            custom={direction}
                            initial={{ x: direction * 60, opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: -direction * 60, opacity: 0 }}
                            transition={{ type: "spring", stiffness: 350, damping: 32 }}
                            className="grid grid-cols-3 gap-2"
                        >
                            {current.map((reel) => (
                                <SidebarReelCard key={reel.id} reel={reel} />
                            ))}
                        </motion.div>
                    </AnimatePresence>
                </div>
            </div>

            {/* Page dots */}
            {totalPages > 1 && (
                <div className="flex justify-center gap-1 pt-0.5">
                    {Array.from({ length: totalPages }).map((_, i) => (
                        <button
                            key={i}
                            onClick={() => { setDirection(i > page ? 1 : -1); setPage(i); }}
                            className={cn(
                                "rounded-full transition-all duration-200",
                                i === page
                                    ? "w-4 h-1.5 bg-foreground"
                                    : "w-1.5 h-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/60"
                            )}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

/* ── Reels Mobile Grid (2 per row, no carousel) ── */
const ReelsMobileGrid = ({ reels }: { reels: ReelItem[] }) => {
    if (reels.length === 0) return null;
    return (
        <div className="grid grid-cols-2 gap-2">
            {reels.map((reel) => (
                <SidebarReelCard key={reel.id} reel={reel} />
            ))}
        </div>
    );
};

/* ── Recommended Posts (reels carousel at top + posts list below) ── */
const RecommendedPosts = ({
    otherPosts,
    reels = [],
    isSidebar = false,
}: {
    otherPosts: PublicPost[];
    reels?: ReelItem[];
    isSidebar?: boolean;
}) => {
    const { t } = useTranslation();

    // Desktop sidebar: carousel on top, then all posts
    if (isSidebar) {
        return (
            <div className="space-y-5">
                {reels.length > 0 && <ReelsCarousel reels={reels} t={t} />}
                {reels.length > 0 && otherPosts.length > 0 && <div className="h-px bg-border/60" />}
                {otherPosts.length > 0 && (
                    <div className="grid grid-cols-1 gap-4">
                        {otherPosts.map((p) => (
                            <RecommendedVideoItem key={p.id} p={p} isSidebar={true} t={t} />
                        ))}
                    </div>
                )}
            </div>
        );
    }

    // Mobile: interleaved — 1 post → 2 reels → 5 posts → 2 reels
    const posts1 = otherPosts.slice(0, 1);
    const posts2 = otherPosts.slice(1, 6);
    const reels1 = reels.slice(0, 2);
    const reels2 = reels.slice(2, 4);

    return (
        <div className="space-y-4">
            {posts1.map((p) => (
                <RecommendedVideoItem key={p.id} p={p} isSidebar={false} t={t} />
            ))}
            {reels1.length > 0 && (
                <>
                    <span className="text-[12px] font-black uppercase tracking-widest text-muted-foreground">Reels</span>
                    <ReelsMobileGrid reels={reels1} />
                </>
            )}
            {posts2.map((p) => (
                <RecommendedVideoItem key={p.id} p={p} isSidebar={false} t={t} />
            ))}
            {reels2.length > 0 && (
                <>
                    <span className="text-[12px] font-black uppercase tracking-widest text-muted-foreground">Reels</span>
                    <ReelsMobileGrid reels={reels2} />
                </>
            )}
        </div>
    );
};

export default function PostDetail() {
    const { t } = useTranslation();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user } = useAuthStore();

    const { data: post, isLoading } = useQuery({
        queryKey: ["post", id],
        queryFn: () => postService.getPostById(id!),
        enabled: !!id,
    });

    const [likesCount, setLikesCount] = useState(0);
    const [hasLiked, setHasLiked] = useState(false);
    const [hasDisliked, setHasDisliked] = useState(false);
    const [hasSaved, setHasSaved] = useState(false);
    const [isFollowing, setIsFollowing] = useState(false);
    const [authorFollowers, setAuthorFollowers] = useState(0);
    const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
    const [showMoreMenu, setShowMoreMenu] = useState(false);
    const [isTheaterMode, setIsTheaterMode] = useState(false);
    const moreMenuRef = useRef<HTMLDivElement>(null);
    const { data: recommendations = [] } = useQuery({
        queryKey: ["post-recommendations", id, post?.category],
        queryFn: () => postService.getRelatedPosts(id!, post!.category),
        enabled: !!id && !!post?.category,
    });

    const { data: sidebarReels = [] } = useQuery({
        queryKey: ["sidebar-reels"],
        queryFn: productService.getReels,
        staleTime: 5 * 60 * 1000,
    });

    // Stats fetching
    useEffect(() => {
        if (!id || !post?.author?.id) return;

        const fetchStats = async () => {
            // Post stats
            const stats = await postService.getPostStats(id);
            setLikesCount(stats.likes_count);
            setHasLiked(stats.has_liked);
            setHasDisliked(stats.has_disliked);
            setHasSaved(stats.has_saved);

            // Author stats
            if (post.author?.id) {
                const isAuthFollowing = await socialService.isFollowing(post.author.id);
                setIsFollowing(isAuthFollowing);

                // Get fresh follower count
                const socialStats = await socialService.getStats(post.author.id);
                setAuthorFollowers(socialStats.followers);
            }
        };

        fetchStats();
    }, [id, post?.author?.id]);

    // View counting and history tracking
    useEffect(() => {
        if (id && user) {
            postService.incrementViews(id);
            // Add to view history after 3 seconds
            const timer = setTimeout(() => {
                historyService.addToHistory('post', id);
            }, 3000);

            return () => clearTimeout(timer);
        }
    }, [id, user]);

    // Close more menu on outside click
    useEffect(() => {
        if (!showMoreMenu) return;
        const handleClick = (e: MouseEvent) => {
            if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
                setShowMoreMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, [showMoreMenu]);

    if (isLoading) {
        return (
            <div className="min-h-screen bg-background pb-20 md:pb-0">
                <BottomNav />
                <div className="max-w-4xl mx-auto px-4 py-8">
                    <div className="space-y-6">
                        {/* Header skeleton */}
                        <div className="flex items-center gap-4">
                            <div className="h-10 w-10 rounded-full bg-muted animate-pulse" />
                            <div className="flex-1 space-y-2">
                                <div className="h-4 w-32 bg-muted animate-pulse rounded" />
                                <div className="h-3 w-24 bg-muted animate-pulse rounded" />
                            </div>
                        </div>
                        {/* Media skeleton */}
                        <div className="aspect-video w-full rounded-xl bg-muted animate-pulse" />
                        {/* Content skeleton */}
                        <div className="space-y-3">
                            <div className="h-6 w-full bg-muted animate-pulse rounded" />
                            <div className="h-6 w-3/4 bg-muted animate-pulse rounded" />
                            <div className="h-4 w-full bg-muted animate-pulse rounded" />
                            <div className="h-4 w-5/6 bg-muted animate-pulse rounded" />
                        </div>
                        {/* Actions skeleton */}
                        <div className="flex items-center gap-4">
                            <div className="h-10 w-20 bg-muted animate-pulse rounded" />
                            <div className="h-10 w-20 bg-muted animate-pulse rounded" />
                            <div className="h-10 w-20 bg-muted animate-pulse rounded" />
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (!post) {
        return (
            <div className="min-h-screen bg-background pb-20 md:pb-0 flex items-center justify-center">
                <div className="text-center space-y-4">
                    <h2 className="text-2xl font-bold">{t("post_not_found")}</h2>
                    <p className="text-muted-foreground">{t("post_not_found_desc")}</p>
                    <Button onClick={() => navigate("/")}>{t("back_to_home")}</Button>
                </div>
            </div>
        );
    }

    const handleLike = async () => {
        if (!id || !user) return;

        // Optimistic update
        const newLiked = !hasLiked;
        const wasDisliked = hasDisliked;

        setHasLiked(newLiked);
        if (newLiked) {
            setHasDisliked(false);
            setLikesCount(prev => prev + 1);
        } else {
            setLikesCount(prev => prev - 1);
        }

        try {
            await postService.togglePostLike(id);
        } catch (e) {
            // Revert on error
            setHasLiked(!newLiked);
            if (newLiked) setLikesCount(prev => prev - 1);
            else setLikesCount(prev => prev + 1);
            if (wasDisliked) setHasDisliked(true);
        }
    };

    const handleDislike = async () => {
        if (!id || !user) return;

        // Optimistic update
        const newDisliked = !hasDisliked;
        const wasLiked = hasLiked;

        setHasDisliked(newDisliked);
        if (newDisliked && wasLiked) {
            setHasLiked(false);
            setLikesCount(prev => prev - 1);
        }

        try {
            await postService.togglePostDislike(id);
        } catch (e) {
            // Revert
            setHasDisliked(!newDisliked);
            if (newDisliked && wasLiked) {
                setHasLiked(true);
                setLikesCount(prev => prev + 1);
            }
        }
    };

    const handleSave = async () => {
        if (!id || !user) return;

        const newSaved = !hasSaved;
        setHasSaved(newSaved);

        try {
            await postService.togglePostSave(id);
        } catch (e) {
            setHasSaved(!newSaved);
        }
    };

    const handleDownload = async () => {
        if (!post?.mediaUrl) return;

        try {
            const response = await fetch(post.mediaUrl);
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `house_mobile_video_${id}.${post.mediaType === 'video' ? 'mp4' : 'jpg'}`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (e) {
            window.open(post.mediaUrl, '_blank');
        }
    };

    const handleFollow = async () => {
        if (!post?.author?.id || !user) return;

        // Optimistic update
        const newFollowing = !isFollowing;
        setIsFollowing(newFollowing);
        setAuthorFollowers(prev => newFollowing ? prev + 1 : prev - 1);

        try {
            if (newFollowing) {
                await socialService.follow(post.author.id);
            } else {
                await socialService.unfollow(post.author.id);
            }
        } catch (e) {
            // Revert
            setIsFollowing(!newFollowing);
            setAuthorFollowers(prev => !newFollowing ? prev + 1 : prev - 1);
        }
    };

    const handleShare = async () => {
        const url = window.location.href;
        if (navigator.share) {
            try {
                await navigator.share({
                    title: post?.title || 'House Mobile',
                    text: post?.content,
                    url
                });
            } catch (e) {
                // Share cancelled
            }
        } else {
            // Fallback to clipboard
            navigator.clipboard.writeText(url);
            // Could add toast here
            alert(t("link_copied"));
        }
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
                <p className="text-muted-foreground">{t("loading")}</p>
            </div>
        );
    }

    if (!post) {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center">
                <div className="text-center">
                    <p className="text-muted-foreground mb-4">{t("post_not_found")}</p>
                    <Button variant="outline" onClick={() => navigate("/")}>
                        {t("back_to_home")}
                    </Button>
                </div>
            </div>
        );
    }

    const otherPosts = recommendations?.slice(0, 12) || [];

    const nextVideoItems: NextVideoItem[] = (recommendations || []).slice(0, 2).map(p => ({
        id: p.id,
        title: p.title || p.content?.split('\n')[0] || 'Video',
        thumbnailUrl: p.mediaUrl,
        mediaType: p.mediaType,
        authorName: p.author?.fullName,
    }));

    return (
        <div className="bg-background overflow-x-hidden">
            <Helmet>
                <title>{post?.title ? `${post.title} - House Mobile` : post?.content ? `${post.content.substring(0, 30)}... - House Mobile` : "Yangilik - House Mobile"}</title>
                <meta name="description" content={post?.content?.substring(0, 160) || "House Mobile yangiliklari"} />
            </Helmet>
            <div className="w-full px-0 md:pl-4 md:pr-4 pt-0 pb-0 md:pt-4 md:pb-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                    {/* Main Content — theater modeda to'liq kenglikka chiqadi */}
                    <div className={cn(
                        "space-y-4 transition-all duration-300",
                        isTheaterMode ? "md:col-span-12" : "md:col-span-8 xl:col-span-8"
                    )}>
                        {/* Media Section - Cinematic Black Background */}
                        <div className="relative aspect-video bg-black w-full overflow-hidden md:rounded-xl shadow-2xl ring-1 ring-white/10 md:min-h-[50vh] lg:min-h-[60vh]">
                            {post.mediaUrl ? (
                                post.mediaType === 'video' ? (
                                    <YoutubeVideoPlayer
                                        src={post.mediaUrl}
                                        poster={post.mediaUrl + "#t=0.1"}
                                        autoPlay={true}
                                        className="w-full h-full"
                                        chapters={post.chapters}
                                        onTheaterModeChange={(v) => setIsTheaterMode(v)}
                                        onVideoEnded={() => {
                                            const next = recommendations?.[0];
                                            if (next) navigate(`/post/${next.id}`);
                                        }}
                                        nextVideos={nextVideoItems}
                                        onNextVideo={(id) => navigate(`/post/${id}`)}
                                    />
                                ) : (
                                    <img
                                        src={post.mediaUrl}
                                        className="w-full h-full object-contain"
                                        alt="post media"
                                    />
                                )
                            ) : (
                                <div className="w-full h-full flex items-center justify-center bg-zinc-900">
                                    <div className="text-center p-8">
                                        <Play className="h-12 w-12 text-zinc-700 mx-auto mb-4" />
                                        <p className="text-zinc-500 max-w-sm mx-auto">{post.content}</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* YouTube Style Title & Info Bar */}
                        <div className="px-4 md:px-0 mt-3 space-y-2">
                            {/* Title */}
                            <h1 className="text-[18px] md:text-xl font-bold leading-snug text-foreground">
                                {post.title || post.content?.split('\n')[0] || "Yangilik"}
                            </h1>

                            {/* Mobile: 2 rows | Desktop: 1 scrollable row */}
                            <div className="flex flex-col md:flex-row md:items-center gap-3">

                                {/* Row 1 (mobile) / left part (desktop): author + subscribe */}
                                <div className="flex items-center gap-2">
                                    <Link to={`/profile/${post.author?.id}`} className="shrink-0">
                                        <Avatar className="h-9 w-9">
                                            <AvatarImage src={post.author?.avatarUrl} />
                                            <AvatarFallback className="bg-zinc-100 dark:bg-zinc-800 font-bold text-[13px]">
                                                {post.author?.fullName?.charAt(0)}
                                            </AvatarFallback>
                                        </Avatar>
                                    </Link>
                                    <Link to={`/profile/${post.author?.id}`} className="flex flex-col flex-1 min-w-0 hover:opacity-80 transition-opacity">
                                        <div className="flex items-center gap-1">
                                            <span className="font-bold text-[15px] leading-tight truncate">{post.author?.fullName}</span>
                                            {(post.author?.role === 'super_admin' || post.author?.role === 'blogger') && (
                                                <VerifiedBadge size={14} className="shrink-0" />
                                            )}
                                        </div>
                                        <span className="text-[12px] text-muted-foreground leading-tight whitespace-nowrap">
                                            {authorFollowers.toLocaleString()} {t('followers_count')}
                                        </span>
                                    </Link>
                                    {user?.id !== post.author?.id && (
                                        <button
                                            onClick={handleFollow}
                                            className={cn(
                                                "rounded-full px-5 h-9 font-bold text-[13px] transition-all shrink-0",
                                                isFollowing
                                                    ? "bg-zinc-100 dark:bg-zinc-800 text-foreground hover:bg-zinc-200 dark:hover:bg-zinc-700"
                                                    : "bg-foreground text-background hover:bg-foreground/90"
                                            )}
                                        >
                                            {isFollowing ? t("subscribed") : t("subscribe")}
                                        </button>
                                    )}
                                </div>

                                {/* Row 2 (mobile) / right part (desktop): actions */}
                                <div className="flex items-center gap-2">
                                {/* Like & Dislike */}
                                <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 rounded-full h-10 overflow-hidden shrink-0">
                                    <button
                                        onClick={handleLike}
                                        className={cn(
                                            "flex items-center gap-2 pl-4 pr-3 h-full border-r border-zinc-300/60 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors",
                                            hasLiked ? "text-blue-500 dark:text-blue-400" : "text-foreground"
                                        )}
                                    >
                                        <ThumbsUp className={cn("h-5 w-5", hasLiked && "fill-current")} />
                                        <span className="text-[14px] font-bold">
                                            {likesCount > 0 ? (likesCount >= 1000 ? (likesCount / 1000).toFixed(1) + t('thousand_abbr') : likesCount) : t("like")}
                                        </span>
                                    </button>
                                    <button
                                        onClick={handleDislike}
                                        className={cn(
                                            "px-4 h-full flex items-center justify-center hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors",
                                            hasDisliked ? "text-red-500 dark:text-red-400" : "text-foreground"
                                        )}
                                    >
                                        <ThumbsDown className={cn("h-5 w-5", hasDisliked && "fill-current")} />
                                    </button>
                                </div>

                                {/* Share */}
                                <button
                                    onClick={handleShare}
                                    className="flex items-center gap-2 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors rounded-full h-10 px-4 shrink-0"
                                >
                                    <Share2 className="h-5 w-5" />
                                    <span className="text-[14px] font-bold">{t("share")}</span>
                                </button>

                                {/* Save */}
                                <button
                                    onClick={handleSave}
                                    className={cn(
                                        "flex items-center gap-2 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors rounded-full h-10 px-4 shrink-0",
                                        hasSaved && "text-blue-500 dark:text-blue-400"
                                    )}
                                >
                                    <Bookmark className={cn("h-5 w-5", hasSaved && "fill-current")} />
                                    <span className="text-[14px] font-bold">{hasSaved ? t("saved") : t("save")}</span>
                                </button>

                                {/* More */}
                                <div ref={moreMenuRef} className="relative shrink-0">
                                    <button
                                        onClick={() => setShowMoreMenu(v => !v)}
                                        className={cn(
                                            "flex items-center justify-center bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors rounded-full h-10 w-10",
                                            showMoreMenu && "bg-zinc-200 dark:bg-zinc-700"
                                        )}
                                    >
                                        <MoreHorizontal className="h-[18px] w-[18px]" />
                                    </button>
                                    {showMoreMenu && (
                                        <div className="absolute bottom-full right-0 mb-2 w-52 bg-background border border-border rounded-2xl shadow-xl z-50 overflow-hidden py-1">
                                            <button
                                                onClick={() => { handleDownload(); setShowMoreMenu(false); }}
                                                className="flex items-center gap-3 w-full px-4 py-2.5 hover:bg-muted transition-colors text-[13px] font-medium text-foreground"
                                            >
                                                <Download className="h-4 w-4 shrink-0 text-muted-foreground" />
                                                {t("download")}
                                            </button>
                                            <button
                                                onClick={() => { navigator.clipboard.writeText(window.location.href); setShowMoreMenu(false); }}
                                                className="flex items-center gap-3 w-full px-4 py-2.5 hover:bg-muted transition-colors text-[13px] font-medium text-foreground"
                                            >
                                                <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                                                {t("copy_link")}
                                            </button>
                                            <button
                                                onClick={() => setShowMoreMenu(false)}
                                                className="flex items-center gap-3 w-full px-4 py-2.5 hover:bg-muted transition-colors text-[13px] font-medium text-foreground"
                                            >
                                                <EyeOff className="h-4 w-4 shrink-0 text-muted-foreground" />
                                                {t("not_interested")}
                                            </button>
                                            <div className="h-px bg-border mx-3 my-1" />
                                            <button
                                                onClick={() => setShowMoreMenu(false)}
                                                className="flex items-center gap-3 w-full px-4 py-2.5 hover:bg-muted transition-colors text-[13px] font-medium text-red-500"
                                            >
                                                <Flag className="h-4 w-4 shrink-0" />
                                                {t("report")}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* YouTube Expandable Description */}
                        <div
                            onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                            className={cn(
                                "bg-zinc-100 dark:bg-zinc-900 rounded-xl p-3 text-[14px] transition-colors cursor-pointer",
                                !isDescriptionExpanded && "hover:bg-zinc-200 dark:hover:bg-zinc-800"
                            )}
                        >
                            <div className="flex items-center gap-2 font-black mb-1.5 text-[13px] text-foreground">
                                <span>{post.views.toLocaleString()} {t("views_count")}</span>
                                <span className="text-muted-foreground">•</span>
                                <span>{new Date(post.created_at).toLocaleDateString('uz-UZ', { day: 'numeric', month: 'long', year: 'numeric' }).replace(' г.', '')}</span>
                            </div>

                            <p className={cn(
                                "whitespace-pre-wrap leading-relaxed text-zinc-900 dark:text-zinc-100 font-medium",
                                !isDescriptionExpanded && "line-clamp-2"
                            )}>
                                {post.content}
                            </p>

                            <button className="mt-1 font-black text-foreground hover:opacity-70 transition-opacity text-[13px]">
                                {isDescriptionExpanded ? t("show_less") : t("show_more")}
                            </button>
                        </div>

                        {/* Comments Section (YouTube Style) */}
                        <div className="mt-6 space-y-4">
                            {/* Desktop View: Always visible */}
                            <div className="hidden lg:block">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-xl font-bold">{t("comments")}</h3>
                                </div>
                                <PostComments postId={post.id} />
                            </div>

                            {/* Mobile View: Drawer */}
                            <div className="lg:hidden">
                                <Drawer modal={true}>
                                    <DrawerTrigger asChild>
                                        <div className="bg-zinc-100 dark:bg-zinc-900/50 p-4 rounded-xl flex items-center justify-between cursor-pointer active:scale-95 transition-transform ring-1 ring-white/5 mx-auto w-full">
                                            <div className="flex flex-col gap-1">
                                                <span className="font-bold text-sm">{t("comments")}</span>
                                                <span className="text-xs text-muted-foreground">{t("click_to_comment")}</span>
                                            </div>
                                            <Button variant="ghost" size="sm" className="pointer-events-none">
                                                {t("open")}
                                            </Button>
                                        </div>
                                    </DrawerTrigger>
                                    <DrawerContent className="bg-background border-border text-foreground max-h-[85vh] flex flex-col focus:outline-none z-[150]">
                                        <div className="mx-auto w-full max-w-sm flex-1 flex flex-col h-full">
                                            <DrawerHeader className="border-b border-border relative shrink-0 px-4 pb-3">
                                                <DrawerTitle className="text-center font-bold text-sm text-foreground uppercase tracking-widest">
                                                    {t("comments")}
                                                </DrawerTitle>
                                            </DrawerHeader>
                                            <div className="p-4 pt-0 flex-1 overflow-hidden h-full flex flex-col mt-4">
                                                <PostComments postId={post.id} />
                                            </div>
                                        </div>
                                    </DrawerContent>
                                </Drawer>
                            </div>
                        </div>

                        {/* Recommended Posts - Visible on Mobile (below main content) */}
                        <div className="lg:hidden space-y-4 pt-4 border-t border-border/50 px-4">
                            <h3 className="font-bold text-[15px] uppercase tracking-widest text-muted-foreground">{t("recommended")}</h3>
                                                <RecommendedPosts otherPosts={otherPosts} reels={sidebarReels.filter(r => r?.product?.id).slice(0, 9)} />
                        </div>
                    </div>
                    </div>

                    {/* Sidebar / Recommended Posts - Desktop (visible on lg and up) */}
                    <div className={cn(
                        "lg:col-span-4 xl:col-span-4 space-y-4 transition-all duration-300",
                        isTheaterMode ? "hidden" : "hidden lg:block"
                    )}>
                        {/* Categories/Tabs - Desktop */}
                        <div className="flex overflow-x-auto gap-2 no-scrollbar py-2">
                            {[t('all'), t('source_house'), t('related')].map((tag, i) => (
                                <button
                                    key={tag}
                                    className={cn(
                                        "px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors",
                                        i === 0
                                            ? "bg-foreground text-background"
                                            : "bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                                    )}
                                    aria-label={`${tag} kategoriyasi`}
                                >
                                    {tag}
                                </button>
                            ))}
                        </div>

                        <RecommendedPosts otherPosts={otherPosts} reels={sidebarReels.filter(r => r?.product?.id).slice(0, 9)} isSidebar={true} />
                    </div>
                </div>
            </div>
            <BottomNav />
        </div>
    );
}
