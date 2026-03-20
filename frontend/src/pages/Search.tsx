import { useState, useEffect, useRef, useMemo, memo, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
    Play, FileText, CheckCircle2,
    Search as SearchIcon, X, ArrowLeft, Clock, TrendingUp, ArrowUpRight, Trash2
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useDebounce } from "@/hooks/useDebounce";
import { searchService } from "@/services/api/searchService";
import { cn } from "@/lib/utils";
import { LazyImage } from "@/components/ui/LazyImage";
import { useIsMobile } from "@/hooks/use-mobile";
import { motion, AnimatePresence } from "framer-motion";

type FilterType = "all" | "reel" | "post";
type SortType = "relevance" | "recent" | "views";

const HISTORY_KEY = "search_history";

function getSearchHistory(): string[] {
    try {
        return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    } catch {
        return [];
    }
}

function saveSearchHistory(history: string[]) {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

// YouTube-style Shorts Icon
const ShortsIcon = memo(({ className }: { className?: string }) => (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
        <path d="M17.77,10.32l-1.2-.5L18,8.82a3.78,3.78,0,0,0-2.31-5.75,3.71,3.71,0,0,0-2.37.45L5.17,8.21a3.75,3.75,0,0,0,2,7.09l1.23.51L6.94,17.27a3.75,3.75,0,0,0,4.64,5.2,3.72,3.72,0,0,0,2-.79L22,17.09a3.75,3.75,0,0,0-1.2-6.52l.97-.25Z" fill="#ff0000" />
        <path d="M10,14.65V9.35L14.5,12Z" fill="white" />
    </svg>
));

// ── Card components (Memoized) ──────────────────────────────────────────────

const YouTubeShortCard = memo(({ item, onClick }: { item: any; onClick: () => void }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [isHovering, setIsHovering] = useState(false);

    const handleMouseEnter = useCallback(() => {
        hoverTimer.current = setTimeout(() => {
            setIsHovering(true);
            if (videoRef.current) {
                videoRef.current.currentTime = 0;
                videoRef.current.play().catch(() => { });
            }
        }, 500);
    }, []);

    const handleMouseLeave = useCallback(() => {
        if (hoverTimer.current) clearTimeout(hoverTimer.current);
        setIsHovering(false);
        if (videoRef.current) {
            videoRef.current.pause();
            videoRef.current.currentTime = 0;
        }
    }, []);

    return (
        <button
            onClick={onClick}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            className="flex flex-col gap-2 group text-left w-full hover:bg-muted/30 p-1 rounded-xl transition-colors"
        >
            <div className="relative aspect-[9/16] rounded-xl overflow-hidden bg-neutral-900 border border-border/10 shadow-sm group-hover:shadow-md transition-all duration-300">
                <LazyImage
                    src={item.thumbnailUrl}
                    alt={item.title}
                    className={cn("w-full h-full object-cover transition-opacity duration-300", isHovering ? "opacity-0" : "opacity-100")}
                    objectFit="cover"
                    fallback="/placeholder-video.png"
                />
                {item.videoUrl && (
                    <video
                        ref={videoRef}
                        src={item.videoUrl}
                        muted
                        playsInline
                        preload="none"
                        loop
                        className={cn("w-full h-full object-cover absolute inset-0 transition-opacity duration-300", isHovering ? "opacity-100" : "opacity-0")}
                        style={{ pointerEvents: "none" }}
                    />
                )}
                <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                    <h3 className="text-white text-[11px] md:text-xs font-bold line-clamp-2 leading-tight drop-shadow-sm">
                        {item.title || "Qiziqarli reel videosi"}
                    </h3>
                    <div className="flex items-center justify-between mt-1">
                        <div className="text-white/80 text-[10px] md:text-[11px] font-bold drop-shadow-sm">
                            {item.views >= 1000 ? `${(item.views / 1000).toFixed(1)}K` : item.views || 0} ko'rish
                        </div>
                        {item.stockCount !== null && item.stockCount !== undefined && (
                            <div className={cn(
                                "px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-tighter",
                                item.stockCount === 0 ? "bg-zinc-800 text-zinc-400" : item.stockCount < 5 ? "bg-amber-500 text-white animate-pulse" : "bg-emerald-500 text-white"
                            )}>
                                {item.stockCount === 0 ? "Sotilgan" : `${item.stockCount} ta qoldi`}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </button>
    );
});

const YouTubeStyleSearchCard = memo(({ type, item, onClick }: { type: "reel" | "post"; item: any; onClick: () => void }) => {
    const isReel = type === "reel";
    const thumbnailUrl = isReel ? item.thumbnailUrl : (item.mediaUrl || item.thumbnailUrl);
    const videoUrl = isReel ? item.videoUrl : (item.videoUrl || (item.mediaType === 'video' ? item.mediaUrl : null));

    const videoRef = useRef<HTMLVideoElement>(null);
    const metaVideoRef = useRef<HTMLVideoElement>(null);
    const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [isHovering, setIsHovering] = useState(false);
    const [duration, setDuration] = useState<string | null>(null);

    const handleMouseEnter = useCallback(() => {
        hoverTimer.current = setTimeout(() => {
            setIsHovering(true);
            if (videoRef.current) {
                videoRef.current.currentTime = 0;
                videoRef.current.play().catch(() => { });
            }
        }, 500);
    }, []);

    const handleMouseLeave = useCallback(() => {
        if (hoverTimer.current) clearTimeout(hoverTimer.current);
        setIsHovering(false);
        if (videoRef.current) {
            videoRef.current.pause();
            videoRef.current.currentTime = 0;
        }
    }, []);

    const formatDuration = (secs: number): string => {
        const h = Math.floor(secs / 3600);
        const m = Math.floor((secs % 3600) / 60);
        const s = Math.floor(secs % 60);
        if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        return `${m}:${String(s).padStart(2, '0')}`;
    };

    return (
        <button
            onClick={onClick}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            className="w-full flex flex-col md:flex-row gap-0 md:gap-5 p-0 md:p-3 rounded-none md:rounded-2xl hover:bg-muted/40 transition-all text-left group overflow-hidden"
        >
            <div className={cn(
                "relative shrink-0 overflow-hidden bg-muted ring-1 ring-border/10",
                "w-full aspect-video md:w-[360px] md:aspect-video md:rounded-xl"
            )}>
                {/* Thumbnail */}
                <LazyImage
                    src={thumbnailUrl}
                    alt={item.title || "Result"}
                    className={cn("w-full h-full object-cover absolute inset-0 transition-opacity duration-300", isHovering ? "opacity-0" : "opacity-100")}
                    objectFit="cover"
                />
                {/* Hover video preview */}
                {videoUrl && (
                    <video
                        ref={videoRef}
                        src={videoUrl}
                        muted
                        playsInline
                        preload="none"
                        loop
                        className={cn("w-full h-full object-cover absolute inset-0 transition-opacity duration-300", isHovering ? "opacity-100" : "opacity-0")}
                        style={{ pointerEvents: "none" }}
                    />
                )}
                {/* Hidden video to read duration (only for posts with video) */}
                {!isReel && videoUrl && (
                    <video
                        ref={metaVideoRef}
                        src={videoUrl}
                        preload="metadata"
                        className="hidden"
                        onLoadedMetadata={() => {
                            const d = metaVideoRef.current?.duration;
                            if (d && isFinite(d)) setDuration(formatDuration(d));
                        }}
                    />
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/5 transition-all" />
                {/* Duration badge — faqat postlar uchun */}
                {!isReel && duration && (
                    <div className="absolute bottom-1.5 right-1.5 bg-black/85 backdrop-blur-sm px-1.5 py-0.5 rounded text-[11px] font-black text-white tracking-tight">
                        {duration}
                    </div>
                )}
            </div>

            <div className="flex-1 min-w-0 flex flex-row md:flex-col items-start gap-3 p-3 md:p-0 md:py-1">
                <Avatar className="md:hidden h-9 w-9 border border-border/40 shadow-sm shrink-0">
                    <AvatarImage src={isReel ? item.authorAvatar : (item.author?.avatarUrl || item.authorAvatar)} />
                    <AvatarFallback className="bg-primary/10 text-primary font-black text-xs">
                        {(isReel ? item.authorName : item.author?.fullName)?.charAt(0) || "U"}
                    </AvatarFallback>
                </Avatar>

                <div className="flex-1 min-w-0">
                    <h3 className="text-sm md:text-lg font-bold md:font-semibold line-clamp-2 leading-tight md:leading-snug group-hover:text-primary transition-colors mb-1 md:mb-2">
                        {item.title || (isReel ? "Qiziqarli reel" : "Foydali post")}
                    </h3>

                    <div className="hidden md:flex flex-col gap-2">
                        <div className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
                            <span>{item.views >= 1000 ? `${(item.views / 1000).toFixed(1)}K` : item.views || 0} ko'rish</span>
                            <span>•</span>
                            <span>{item.created_at ? new Date(item.created_at).toLocaleDateString("uz-UZ") : "Yaqinda"}</span>
                            {item.stockCount !== null && item.stockCount !== undefined && (
                                <>
                                    <span>•</span>
                                    <span className={cn(
                                        "px-1.5 py-0.5 rounded-sm text-[10px] font-black uppercase",
                                        item.stockCount === 0 ? "bg-zinc-100 text-zinc-500 dark:bg-zinc-800" : item.stockCount < 5 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400"
                                    )}>
                                        {item.stockCount === 0 ? "Sotilib bo'lingan" : `${item.stockCount} ta qoldi`}
                                    </span>
                                </>
                            )}
                        </div>

                        <div className="flex items-center gap-2 group/author py-1.5">
                            <Avatar className="h-6 w-6 border border-border/40 shadow-sm">
                                <AvatarImage src={isReel ? item.authorAvatar : (item.author?.avatarUrl || item.authorAvatar)} />
                                <AvatarFallback className="bg-primary/10 text-primary font-black text-[9px]">
                                    {(isReel ? item.authorName : item.author?.fullName)?.charAt(0) || "U"}
                                </AvatarFallback>
                            </Avatar>
                            <div className="flex items-center gap-1">
                                <span className="text-[13px] font-bold text-muted-foreground hover:text-foreground transition-colors truncate">
                                    {isReel ? item.authorName : (item.author?.fullName || item.authorName || "House Mobile")}
                                </span>
                                {item.isVerified && (
                                    <CheckCircle2 className="h-3 w-3 text-blue-500 fill-blue-500 shrink-0" />
                                )}
                            </div>
                        </div>

                        <p className="text-[13px] text-muted-foreground line-clamp-4 font-medium mt-1">
                            {isReel
                                ? (item.category ? `📦 ${item.category}` : "")
                                : (item.content || item.description || "")}
                        </p>
                    </div>

                    <div className="md:hidden flex flex-wrap items-center gap-1 text-[11px] font-bold text-muted-foreground">
                        <span>{isReel ? item.authorName : (item.author?.fullName || item.authorName || "House Mobile")}</span>
                        <span>•</span>
                        <span>{item.views >= 1000 ? `${(item.views / 1000).toFixed(1)}K` : item.views || 0} ko'rish</span>
                        <span>•</span>
                        <span>{item.created_at ? new Date(item.created_at).toLocaleDateString("uz-UZ") : "1 kun oldin"}</span>
                    </div>
                </div>
            </div>
        </button>
    );
});

// ── Main Search Component ────────────────────────────────────────────────────

export default function Search() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const isMobile = useIsMobile();

    const query = searchParams.get("q") || "";
    const filter = (searchParams.get("type") as FilterType) || "all";
    const sort = (searchParams.get("sort") as SortType) || "relevance";

    const [inputValue, setInputValue] = useState(query);
    const [isTyping, setIsTyping] = useState(false);
    const [history, setHistory] = useState<string[]>([]);
    const inputRef = useRef<HTMLInputElement>(null);

    const debouncedQuery = useDebounce(query, 300);
    const debouncedInput = useDebounce(inputValue, 250);

    // Determine the current search state
    const hasSubmittedQuery = query.trim().length > 0;
    const hasInput = inputValue.trim().length > 0;
    const searchState: "empty" | "typing" | "results" = hasSubmittedQuery && !isTyping ? "results" : hasInput ? "typing" : "empty";

    // Auto-focus input on mount (YouTube mobile behavior)
    useEffect(() => {
        if (!hasSubmittedQuery) {
            // Small delay to ensure DOM is ready
            const timer = setTimeout(() => inputRef.current?.focus(), 100);
            return () => clearTimeout(timer);
        }
    }, []);

    // Sync input with URL
    useEffect(() => {
        setInputValue(query);
        setIsTyping(false);
    }, [query]);

    // Load history
    useEffect(() => {
        setHistory(getSearchHistory());
    }, []);

    // Trending topics
    const { data: trendingTopics = [] } = useQuery({
        queryKey: ["trending-topics"],
        queryFn: () => searchService.getTrendingTopics(),
        staleTime: 1000 * 60 * 10,
    });

    const addToHistory = useCallback((q: string) => {
        if (!q.trim()) return;
        const currentHistory = getSearchHistory();
        const updated = [
            q.trim(),
            ...currentHistory.filter(h => h.toLowerCase() !== q.trim().toLowerCase()),
        ].slice(0, 10);
        setHistory(updated);
        saveSearchHistory(updated);
    }, []);

    const removeFromHistory = useCallback((item: string) => {
        setHistory(prev => {
            const updated = prev.filter(h => h !== item);
            saveSearchHistory(updated);
            return updated;
        });
    }, []);

    const clearAllHistory = useCallback(() => {
        setHistory([]);
        saveSearchHistory([]);
    }, []);

    // Server suggestions
    const { data: serverSuggestions = [] } = useQuery({
        queryKey: ["search-suggestions", debouncedInput],
        queryFn: () => searchService.searchSuggestions(debouncedInput),
        enabled: debouncedInput.trim().length >= 1 && isTyping,
        staleTime: 1000 * 60,
    });

    const suggestions = useMemo(() => {
        if (!inputValue.trim()) return [];
        const historyMatches = history.filter(h => h.toLowerCase().includes(inputValue.toLowerCase()));
        return Array.from(new Set([...historyMatches, ...serverSuggestions])).slice(0, 8);
    }, [inputValue, serverSuggestions, history]);

    const setFilter = useCallback((newFilter: FilterType) => {
        const newParams = new URLSearchParams(searchParams);
        newParams.set("type", newFilter);
        setSearchParams(newParams, { replace: true });
    }, [searchParams, setSearchParams]);

    const setSort = useCallback((newSort: SortType) => {
        const newParams = new URLSearchParams(searchParams);
        newParams.set("sort", newSort);
        setSearchParams(newParams, { replace: true });
    }, [searchParams, setSearchParams]);

    const handleSearch = useCallback((q?: string) => {
        const finalQuery = (q || inputValue).trim();
        setIsTyping(false);
        if (!finalQuery) return;
        addToHistory(finalQuery);
        const newParams = new URLSearchParams(searchParams);
        newParams.set("q", finalQuery);
        if (!newParams.get("type")) newParams.set("type", "all");
        setSearchParams(newParams, { replace: true });
    }, [inputValue, searchParams, setSearchParams, addToHistory]);

    // Tap suggestion row → submit search
    const handleSuggestionSubmit = useCallback((s: string) => {
        setInputValue(s);
        handleSearch(s);
    }, [handleSearch]);

    // Tap ↗ → fill input only (don't submit)
    const handleSuggestionFill = useCallback((s: string) => {
        setInputValue(s);
        setIsTyping(true);
        inputRef.current?.focus();
    }, []);

    const clearQuery = useCallback(() => {
        setInputValue("");
        setIsTyping(false);
        const newParams = new URLSearchParams(searchParams);
        newParams.delete("q");
        setSearchParams(newParams, { replace: true });
        inputRef.current?.focus();
    }, [searchParams, setSearchParams]);

    const { data: searchResults, isLoading } = useQuery({
        queryKey: ["search-content", debouncedQuery, filter, sort],
        queryFn: () => searchService.searchContent(debouncedQuery, filter, sort, 40),
        enabled: debouncedQuery.trim().length >= 1,
        staleTime: 1000 * 30,
    });

    const reels = searchResults?.reels || [];
    const posts = searchResults?.posts || [];
    const totalCount = reels.length + posts.length;

    // Optimized interleaved logic
    const interleavedElements = useMemo(() => {
        if (filter !== "all" || (!posts.length && !reels.length)) return null;

        const elements = [];
        let postIdx = 0;
        let reelIdx = 0;
        let iterations = 0;
        const MAX_LOOPS = 40;

        while ((postIdx < posts.length || reelIdx < reels.length) && iterations < MAX_LOOPS) {
            iterations++;

            const currentPosts = posts.slice(postIdx, postIdx + 4);
            if (currentPosts.length > 0) {
                elements.push(
                    <div key={`posts-group-${postIdx}`} className="space-y-4 md:space-y-6">
                        {currentPosts.map(post => (
                            <YouTubeStyleSearchCard key={post.id} type="post" item={post} onClick={() => navigate(`/post/${post.id}`)} />
                        ))}
                    </div>
                );
                postIdx += 4;
            } else {
                postIdx = posts.length;
            }

            const currentReels = reels.slice(reelIdx, reelIdx + 5);
            if (currentReels.length > 0) {
                elements.push(
                    <div key={`reels-shelf-${reelIdx}`} className="py-6 md:py-8 border-y border-border/10">
                        <div className="flex items-center gap-2 mb-4 px-1">
                            <ShortsIcon className="h-6 w-6" />
                            <h2 className="text-lg md:text-xl font-bold tracking-tight">Shorts</h2>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-x-4 md:gap-y-6">
                            {currentReels.map(reel => (
                                <YouTubeShortCard key={reel.id} item={reel} onClick={() => navigate(`/reels?id=${reel.productId}`)} />
                            ))}
                        </div>
                    </div>
                );
                reelIdx += 5;
            } else {
                reelIdx = reels.length;
            }
        }
        return elements;
    }, [posts, reels, filter, navigate]);

    return (
        <div className="min-h-screen bg-background pb-20">

            {/* ═══════════════════════════════════════════════════════
                TOP SEARCH BAR — YouTube mobile style (sticky)
               ═══════════════════════════════════════════════════════ */}
            <div className="md:hidden sticky top-14 z-50 bg-background border-b border-border/40">
                <form
                    onSubmit={(e) => { e.preventDefault(); handleSearch(); }}
                    className="flex items-center gap-2 px-2 py-2"
                >
                    {/* ← Back button */}
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="shrink-0 h-10 w-10 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
                    >
                        <ArrowLeft className="h-5 w-5" />
                    </button>

                    {/* Search input */}
                    <div className="relative flex-1">
                        <input
                            ref={inputRef}
                            type="text"
                            value={inputValue}
                            onChange={(e) => {
                                setInputValue(e.target.value);
                                setIsTyping(true);
                            }}
                            onFocus={() => { if (hasSubmittedQuery) setIsTyping(true); }}
                            placeholder="Qidirish..."
                            className="w-full h-10 px-4 pr-10 rounded-full bg-muted/60 border border-border/40 focus:border-primary/40 focus:outline-none text-sm font-medium transition-all"
                        />
                        {/* × Clear button */}
                        {(hasInput || hasSubmittedQuery) && (
                            <button
                                type="button"
                                onClick={clearQuery}
                                className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center rounded-full hover:bg-muted transition-colors text-muted-foreground"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                </form>
            </div>

            {/* ═══════════════════════════════════════════════════════
                STATE 1 — EMPTY (no query)
                Shows: search history + trending topics
               ═══════════════════════════════════════════════════════ */}
            {searchState === "empty" && (
                <div className="md:hidden animate-in fade-in duration-300">
                    {/* Search History */}
                    {history.length > 0 && (
                        <div className="px-4 pt-4 pb-2">
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                    <Clock className="h-4 w-4 text-muted-foreground" />
                                    <h3 className="text-sm font-bold text-foreground">So'nggi qidiruvlar</h3>
                                </div>
                                <button
                                    onClick={clearAllHistory}
                                    className="text-xs font-semibold text-primary hover:text-primary/80 transition-colors"
                                >
                                    Barchasini o'chirish
                                </button>
                            </div>
                            <div className="space-y-0.5">
                                {history.map((item, i) => (
                                    <div
                                        key={i}
                                        className="flex items-center gap-3 px-2 py-2.5 rounded-xl hover:bg-muted/60 transition-colors group cursor-pointer"
                                    >
                                        <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                                        <span
                                            className="flex-1 text-sm font-semibold text-primary/90 truncate"
                                            onClick={() => handleSuggestionSubmit(item)}
                                        >
                                            {item}
                                        </span>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); removeFromHistory(item); }}
                                            className="shrink-0 h-7 w-7 flex items-center justify-center rounded-full hover:bg-muted opacity-0 group-hover:opacity-100 transition-all"
                                        >
                                            <X className="h-3.5 w-3.5 text-muted-foreground" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Trending Topics */}
                    {trendingTopics.length > 0 && (
                        <div className="px-4 pt-4 pb-6">
                            <div className="flex items-center gap-2 mb-3">
                                <TrendingUp className="h-4 w-4 text-muted-foreground" />
                                <h3 className="text-sm font-bold text-foreground">Trend</h3>
                            </div>
                            <div className="space-y-0.5">
                                {trendingTopics.map((topic, i) => (
                                    <button
                                        key={i}
                                        onClick={() => handleSuggestionSubmit(topic)}
                                        className="w-full flex items-center gap-3 px-2 py-2.5 rounded-xl hover:bg-muted/60 transition-colors text-left"
                                    >
                                        <TrendingUp className="h-4 w-4 text-muted-foreground shrink-0" />
                                        <span className="text-sm font-semibold truncate">{topic}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Empty fallback if no history AND no trending */}
                    {history.length === 0 && trendingTopics.length === 0 && (
                        <div className="flex flex-col items-center justify-center py-24 text-center opacity-60">
                            <SearchIcon className="h-14 w-14 mb-5 text-primary" />
                            <h2 className="text-xl font-black">Qidiruvni boshlang</h2>
                            <p className="text-sm text-muted-foreground mt-2">Reels, postlar va boshqalarni qidiring</p>
                        </div>
                    )}
                </div>
            )}

            {/* ═══════════════════════════════════════════════════════
                STATE 2 — TYPING (has input, not submitted yet)
                Shows: suggestion rows with [↗] fill button
               ═══════════════════════════════════════════════════════ */}
            {searchState === "typing" && (
                <div className="md:hidden animate-in fade-in duration-200">
                    {suggestions.length > 0 ? (
                        <ul className="py-1">
                            {suggestions.map((s, i) => (
                                <li key={i} className="flex items-center">
                                    <button
                                        onClick={() => handleSuggestionSubmit(s)}
                                        className="flex-1 flex items-center gap-3 px-4 py-3 hover:bg-muted/60 transition-colors text-left"
                                    >
                                        <SearchIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                                        <span className="text-sm font-semibold truncate">{s}</span>
                                    </button>
                                    {/* ↗ Fill input only — don't submit */}
                                    <button
                                        onClick={() => handleSuggestionFill(s)}
                                        className="shrink-0 h-10 w-10 flex items-center justify-center hover:bg-muted/60 rounded-full transition-colors mr-2"
                                        title="Inputga qo'yish"
                                    >
                                        <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : debouncedInput.trim().length > 0 ? (
                        <div className="px-4 py-8 text-center text-muted-foreground text-sm">
                            Takliflar mavjud emas
                        </div>
                    ) : null}
                </div>
            )}

            {/* ═══════════════════════════════════════════════════════
                STATE 3 — RESULTS (after submit)
                Shows: filter tabs + search results
               ═══════════════════════════════════════════════════════ */}
            {searchState === "results" && (
                <>
                    {/* FILTERS */}
                    <div className="sticky top-[7rem] md:top-14 z-40 bg-background/95 backdrop-blur-md border-b border-border/40 pt-2 pb-0">
                        <div className="max-w-[1400px] mx-auto px-4 md:px-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 pt-1">
                            {(["all", "reel", "post"] as FilterType[]).map(f => (
                                <button
                                    key={f}
                                    onClick={() => setFilter(f)}
                                    className={cn(
                                        "shrink-0 flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-bold transition-all border",
                                        filter === f ? "bg-foreground text-background border-foreground" : "bg-muted/40 text-muted-foreground border-transparent"
                                    )}
                                >
                                    {f === "all" ? "Barchasi" : f === "reel" ? <><ShortsIcon className="h-3.5 w-3.5" />Shorts</> : <><FileText className="h-3.5 w-3.5" />Postlar</>}
                                </button>
                            ))}
                            <div className="h-6 w-px bg-border/60 mx-1" />
                            {(["relevance", "recent", "views"] as SortType[]).map(s => (
                                <button
                                    key={s}
                                    onClick={() => setSort(s)}
                                    className={cn(
                                        "shrink-0 px-4 py-1.5 rounded-lg text-sm font-bold transition-all border",
                                        sort === s ? "bg-foreground text-background border-foreground" : "bg-muted/40 text-muted-foreground border-transparent"
                                    )}
                                >
                                    {s === "relevance" ? "Dolzarb" : s === "recent" ? "Yangi" : "Ko'rilgan"}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* RESULTS */}
                    <main className="max-w-[1100px] mx-auto px-0 md:px-6 pt-4 md:pt-6 pb-6">
                        {isLoading && (
                            <div className="space-y-4 md:space-y-8 py-4 px-3 md:px-0">
                                {[1, 2, 3].map(i => (
                                    <div key={i} className="flex flex-col md:flex-row gap-3 md:gap-5">
                                        <div className="w-full md:w-[360px] aspect-video bg-muted animate-pulse rounded-2xl" />
                                        <div className="flex-1 space-y-3 py-1">
                                            <div className="h-5 w-3/4 bg-muted animate-pulse rounded-lg" />
                                            <div className="h-4 w-1/4 bg-muted animate-pulse rounded-md" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {!isLoading && (
                            <div className="space-y-4 md:space-y-8 py-2 animate-in fade-in slide-in-from-bottom-2 duration-500">
                                {totalCount > 0 && (
                                    <p className="text-xs font-bold text-muted-foreground pt-1 px-4 md:px-0">
                                        {totalCount} ta natija topildi
                                    </p>
                                )}

                                {filter === "reel" && (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-4 px-3 md:px-0">
                                        {reels.map(reel => (
                                            <YouTubeShortCard key={reel.id} item={reel} onClick={() => navigate(`/reels?id=${reel.productId}`)} />
                                        ))}
                                    </div>
                                )}
                                {filter === "post" && (
                                    <div className="space-y-4 md:space-y-6">
                                        {posts.map(post => (
                                            <YouTubeStyleSearchCard key={post.id} type="post" item={post} onClick={() => navigate(`/post/${post.id}`)} />
                                        ))}
                                    </div>
                                )}
                                {filter === "all" && interleavedElements}

                                {totalCount === 0 && (
                                    <div className="flex flex-col items-center justify-center py-28 text-center">
                                        <SearchIcon className="h-10 w-10 text-primary/40 mb-4" />
                                        <h2 className="text-xl md:text-2xl font-black mb-2">Hech narsa topilmadi</h2>
                                        <p className="text-muted-foreground max-w-sm px-6 text-sm">"{debouncedQuery}" bo'yicha natija yo'q. Boshqa so'z bilan urinib ko'ring.</p>
                                        <Button variant="outline" onClick={clearQuery} className="mt-6 rounded-full">Tozalash</Button>
                                    </div>
                                )}
                            </div>
                        )}
                    </main>
                </>
            )}
        </div>
    );
}
