import { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
    Play, Eye, FileText, CheckCircle2,
    Search, X, Clock, ArrowLeft, SlidersHorizontal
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

export default function Search() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const isMobile = useIsMobile();

    const query = searchParams.get("q") || "";
    const filter = (searchParams.get("type") as FilterType) || "all";
    const sort = (searchParams.get("sort") as SortType) || "relevance";

    const [inputValue, setInputValue] = useState(query);
    const [suggestionsOpen, setSuggestionsOpen] = useState(false);
    const [history, setHistory] = useState<string[]>([]);
    const inputRef = useRef<HTMLInputElement>(null);

    const debouncedQuery = useDebounce(query, 300);
    const debouncedInput = useDebounce(inputValue, 250);

    // Sync input with URL
    useEffect(() => {
        setInputValue(query);
    }, [query]);

    // Load history
    useEffect(() => {
        setHistory(getSearchHistory());
    }, []);

    const addToHistory = (q: string) => {
        if (!q.trim()) return;
        const updated = [
            q.trim(),
            ...getSearchHistory().filter(h => h.toLowerCase() !== q.trim().toLowerCase()),
        ].slice(0, 10);
        setHistory(updated);
        saveSearchHistory(updated);
    };

    const removeFromHistory = (item: string) => {
        const updated = history.filter(h => h !== item);
        setHistory(updated);
        saveSearchHistory(updated);
    };

    // Server suggestions
    const { data: serverSuggestions = [] } = useQuery({
        queryKey: ["search-suggestions", debouncedInput],
        queryFn: () => searchService.searchSuggestions(debouncedInput),
        enabled: debouncedInput.trim().length >= 1 && suggestionsOpen,
        staleTime: 1000 * 60,
    });

    const suggestions = useMemo(() => {
        if (!inputValue.trim()) return history.slice(0, 8);
        const historyMatches = history.filter(h => h.toLowerCase().includes(inputValue.toLowerCase()));
        return Array.from(new Set([...historyMatches, ...serverSuggestions])).slice(0, 8);
    }, [inputValue, serverSuggestions, history]);

    const setFilter = (newFilter: FilterType) => {
        const newParams = new URLSearchParams(searchParams);
        newParams.set("type", newFilter);
        setSearchParams(newParams, { replace: true });
    };

    const setSort = (newSort: SortType) => {
        const newParams = new URLSearchParams(searchParams);
        newParams.set("sort", newSort);
        setSearchParams(newParams, { replace: true });
    };

    const handleSearch = (q?: string) => {
        const finalQuery = (q || inputValue).trim();
        setSuggestionsOpen(false);
        if (!finalQuery) return;
        addToHistory(finalQuery);
        const newParams = new URLSearchParams(searchParams);
        newParams.set("q", finalQuery);
        setSearchParams(newParams, { replace: true });
    };

    const handleSuggestionClick = (s: string) => {
        setInputValue(s);
        handleSearch(s);
    };

    const clearQuery = () => {
        setInputValue("");
        const newParams = new URLSearchParams(searchParams);
        newParams.set("q", "");
        setSearchParams(newParams, { replace: true });
        inputRef.current?.focus();
    };

    const hasQuery = debouncedQuery.length >= 1;

    const { data: searchResults, isLoading } = useQuery({
        queryKey: ["search-content", debouncedQuery, filter, sort],
        queryFn: () => searchService.searchContent(debouncedQuery, filter, sort, 40),
        enabled: hasQuery,
        staleTime: 1000 * 30,
    });

    const reels = searchResults?.reels || [];
    const posts = searchResults?.posts || [];
    const totalCount = reels.length + posts.length;

    return (
        <div className="min-h-screen bg-background pb-20">

            {/* ── MOBILE SEARCH INPUT (faqat mobil) ── */}
            <div className="md:hidden sticky top-14 z-40 bg-background/95 backdrop-blur-md border-b border-border/40 px-3 py-2.5">
                <form
                    onSubmit={(e) => { e.preventDefault(); handleSearch(); }}
                    className="relative flex items-center gap-2"
                >
                    {/* Back button */}
                    {hasQuery && (
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="shrink-0 h-9 w-9 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
                        >
                            <ArrowLeft className="h-5 w-5" />
                        </button>
                    )}

                    {/* Input wrapper */}
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <input
                            ref={inputRef}
                            type="search"
                            value={inputValue}
                            onChange={(e) => {
                                setInputValue(e.target.value);
                                setSuggestionsOpen(true);
                            }}
                            onFocus={() => setSuggestionsOpen(true)}
                            onBlur={() => setTimeout(() => setSuggestionsOpen(false), 150)}
                            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                            placeholder="Reels, postlar, kontent qidiring..."
                            className="w-full h-10 pl-9 pr-9 rounded-full bg-muted/60 border border-border/40 focus:border-primary/40 focus:outline-none text-sm font-medium transition-all"
                            autoFocus={!query}
                        />
                        {inputValue && (
                            <button
                                type="button"
                                onClick={clearQuery}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        )}
                    </div>

                    {/* Search button */}
                    <button
                        type="submit"
                        className="shrink-0 h-10 w-10 rounded-full bg-primary text-white flex items-center justify-center shadow-sm"
                    >
                        <Search className="h-4 w-4" />
                    </button>
                </form>

                {/* Mobile Suggestions Dropdown */}
                <AnimatePresence>
                    {suggestionsOpen && suggestions.length > 0 && (
                        <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.15 }}
                            className="absolute left-0 right-0 top-full mt-0 z-50 bg-background border-b border-border shadow-xl overflow-hidden"
                        >
                            <ul className="py-1 max-h-64 overflow-y-auto">
                                {!inputValue.trim() && (
                                    <li className="px-4 pt-2 pb-1">
                                        <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">So'nggi qidiruvlar</span>
                                    </li>
                                )}
                                {suggestions.map((s, i) => (
                                    <li key={i}>
                                        <button
                                            onMouseDown={(e) => { e.preventDefault(); handleSuggestionClick(s); }}
                                            className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-muted transition-colors text-left group"
                                        >
                                            {!inputValue.trim()
                                                ? <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                                                : <Search className="h-4 w-4 text-muted-foreground shrink-0" />
                                            }
                                            <span className="text-sm font-semibold flex-1 truncate">{s}</span>
                                            {!inputValue.trim() && (
                                                <button
                                                    onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); removeFromHistory(s); }}
                                                    className="opacity-0 group-hover:opacity-100 transition-opacity"
                                                >
                                                    <X className="h-3.5 w-3.5 text-muted-foreground" />
                                                </button>
                                            )}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* ── DESKTOP SEARCH INPUT (hidden on mobile) ── */}
            <div className="hidden md:block sticky top-14 z-40 bg-background/95 backdrop-blur-md border-b border-border/40 py-2">
                <div className="max-w-[1400px] mx-auto px-4 md:px-6">
                    <div className="flex flex-wrap items-center gap-3">
                        {/* Filter tabs */}
                        <div className="flex items-center gap-2">
                            {(["all", "reel", "post"] as FilterType[]).map(f => (
                                <button
                                    key={f}
                                    onClick={() => setFilter(f)}
                                    className={cn(
                                        "flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-bold transition-all duration-200 border",
                                        filter === f
                                            ? "bg-foreground text-background border-foreground shadow-sm"
                                            : "bg-muted/40 text-muted-foreground border-transparent hover:bg-muted"
                                    )}
                                >
                                    {f === "all" && "Barchasi"}
                                    {f === "reel" && <><Play className="h-4 w-4" />Reels</>}
                                    {f === "post" && <><FileText className="h-4 w-4" />Postlar</>}
                                </button>
                            ))}
                        </div>

                        <div className="hidden sm:block h-6 w-px bg-border/60 mx-1" />

                        {/* Sort tabs */}
                        <div className="flex items-center gap-2">
                            {(["relevance", "recent", "views"] as SortType[]).map(s => (
                                <button
                                    key={s}
                                    onClick={() => setSort(s)}
                                    className={cn(
                                        "px-4 py-1.5 rounded-lg text-sm font-bold transition-all duration-200 border",
                                        sort === s
                                            ? "bg-foreground text-background border-foreground shadow-sm"
                                            : "bg-muted/40 text-muted-foreground border-transparent hover:bg-muted"
                                    )}
                                >
                                    {s === "relevance" && "Dolzarb"}
                                    {s === "recent" && "Yangi"}
                                    {s === "views" && "Ko'rilgan"}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* ── MOBILE FILTER & SORT BAR ── */}
            <div className="md:hidden px-3 py-2 overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-2 min-w-max">
                    {/* Filter */}
                    {(["all", "reel", "post"] as FilterType[]).map(f => (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            className={cn(
                                "flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap border",
                                filter === f
                                    ? "bg-foreground text-background border-foreground"
                                    : "bg-muted/50 text-muted-foreground border-transparent"
                            )}
                        >
                            {f === "all" && "Barchasi"}
                            {f === "reel" && <><Play className="h-3 w-3" />Reels</>}
                            {f === "post" && <><FileText className="h-3 w-3" />Postlar</>}
                        </button>
                    ))}

                    <div className="w-px h-5 bg-border/60 mx-1" />

                    {/* Sort */}
                    {(["relevance", "recent", "views"] as SortType[]).map(s => (
                        <button
                            key={s}
                            onClick={() => setSort(s)}
                            className={cn(
                                "px-3.5 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap border",
                                sort === s
                                    ? "bg-foreground text-background border-foreground"
                                    : "bg-muted/50 text-muted-foreground border-transparent"
                            )}
                        >
                            {s === "relevance" && "Dolzarb"}
                            {s === "recent" && "Yangi"}
                            {s === "views" && "Ko'rilgan"}
                        </button>
                    ))}
                </div>
            </div>

            {/* ── MAIN RESULTS ── */}
            <main className="max-w-[1400px] mx-auto px-3 md:px-6">

                {/* Loading skeleton */}
                {hasQuery && isLoading && (
                    <div className="space-y-4 md:space-y-12 py-4">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="flex flex-col md:flex-row gap-3 md:gap-5">
                                <div className="w-full md:w-[360px] aspect-video bg-muted animate-pulse rounded-2xl" />
                                <div className="flex-1 space-y-3 py-1">
                                    <div className="h-5 w-3/4 bg-muted animate-pulse rounded-lg" />
                                    <div className="h-4 w-1/4 bg-muted animate-pulse rounded-md" />
                                    <div className="flex items-center gap-3">
                                        <div className="h-8 w-8 rounded-full bg-muted animate-pulse" />
                                        <div className="h-4 w-24 bg-muted animate-pulse rounded-md" />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Results */}
                {hasQuery && !isLoading && (
                    <div className="space-y-6 md:space-y-12 py-2 animate-in fade-in slide-in-from-bottom-2 duration-500">
                        {/* Result count */}
                        {totalCount > 0 && (
                            <p className="text-xs font-bold text-muted-foreground pt-1">
                                {totalCount} ta natija topildi
                            </p>
                        )}

                        {(() => {
                            if (filter === "reel") {
                                return (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-x-4 md:gap-y-10">
                                        {reels.map(reel => (
                                            <YouTubeShortCard key={reel.id} item={reel} onClick={() => navigate(`/reels?id=${reel.productId}`)} />
                                        ))}
                                    </div>
                                );
                            }
                            if (filter === "post") {
                                return (
                                    <div className="space-y-4 md:space-y-12">
                                        {posts.map(post => (
                                            <YouTubeStyleSearchCard key={post.id} type="post" item={post} onClick={() => navigate(`/post/${post.id}`)} />
                                        ))}
                                    </div>
                                );
                            }

                            // INTERLEAVED "ALL" VIEW
                            const interleavedElements = [];
                            let postIdx = 0;
                            let reelIdx = 0;

                            while (postIdx < posts.length || reelIdx < reels.length) {
                                const currentPosts = posts.slice(postIdx, postIdx + 5);
                                if (currentPosts.length > 0) {
                                    interleavedElements.push(
                                        <div key={`posts-group-${postIdx}`} className="space-y-4 md:space-y-12">
                                            {currentPosts.map(post => (
                                                <YouTubeStyleSearchCard key={post.id} type="post" item={post} onClick={() => navigate(`/post/${post.id}`)} />
                                            ))}
                                        </div>
                                    );
                                    postIdx += 5;
                                }

                                const currentReels = reels.slice(reelIdx, reelIdx + 5);
                                if (currentReels.length > 0) {
                                    interleavedElements.push(
                                        <div key={`reels-row-${reelIdx}`} className="py-4 md:py-8 border-y border-border/10">
                                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-x-5 md:gap-y-10">
                                                {currentReels.map(reel => (
                                                    <YouTubeShortCard key={reel.id} item={reel} onClick={() => navigate(`/reels?id=${reel.productId}`)} />
                                                ))}
                                            </div>
                                        </div>
                                    );
                                    reelIdx += 5;
                                }
                            }

                            return interleavedElements;
                        })()}

                        {/* Empty state */}
                        {totalCount === 0 && (
                            <div className="flex flex-col items-center justify-center py-28 text-center animate-in fade-in zoom-in duration-700">
                                <div className="relative mb-6">
                                    <div className="absolute inset-0 bg-primary/10 blur-3xl rounded-full scale-150" />
                                    <div className="relative w-24 h-24 rounded-3xl bg-background border border-border/50 shadow-2xl flex items-center justify-center">
                                        <Search className="h-10 w-10 text-primary/40" strokeWidth={1.5} />
                                    </div>
                                </div>
                                <h2 className="text-2xl md:text-3xl font-black tracking-tighter mb-3 px-4">
                                    Hech narsa topilmadi
                                </h2>
                                <p className="text-muted-foreground max-w-sm font-medium leading-relaxed px-6 text-sm md:text-base">
                                    "{debouncedQuery}" bo'yicha natija yo'q. Boshqa so'z bilan urinib ko'ring.
                                </p>
                                <Button
                                    variant="outline"
                                    onClick={clearQuery}
                                    className="mt-6 rounded-full px-6 font-bold"
                                >
                                    Tozalash
                                </Button>
                            </div>
                        )}
                    </div>
                )}

                {/* Empty/initial state */}
                {!hasQuery && (
                    <div className="flex flex-col items-center justify-center py-24 md:py-40 text-center opacity-60">
                        <Search className="h-14 w-14 mb-5 text-primary" strokeWidth={1.5} />
                        <h2 className="text-xl md:text-2xl font-black tracking-tight">Qidiruvni boshlang</h2>
                        <p className="font-bold text-muted-foreground mt-2 text-sm md:text-base px-6">
                            Reels, postlar va ko'proq foydali kontent toping
                        </p>

                        {/* History chips (only visible on mobile when no query) */}
                        {isMobile && history.length > 0 && (
                            <div className="mt-6 w-full max-w-sm px-4">
                                <p className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3 text-left">So'nggi qidiruvlar</p>
                                <div className="flex flex-wrap gap-2">
                                    {history.slice(0, 6).map((h, i) => (
                                        <button
                                            key={i}
                                            onClick={() => handleSuggestionClick(h)}
                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted/70 text-xs font-semibold hover:bg-muted transition-colors"
                                        >
                                            <Clock className="h-3 w-3 text-muted-foreground" />
                                            {h}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}

// ── Card components ─────────────────────────────────────────────────────────

function YouTubeShortCard({ item, onClick }: { item: any; onClick: () => void }) {
    return (
        <button onClick={onClick} className="flex flex-col gap-2 md:gap-3 group text-left w-full">
            <div className="relative aspect-[9/16] rounded-xl md:rounded-2xl overflow-hidden bg-neutral-900 ring-1 ring-border/10 shadow-md group-hover:shadow-xl transition-all duration-300">
                <LazyImage
                    src={item.thumbnailUrl || item.videoUrl}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    objectFit="cover"
                    fallback="/placeholder-video.png"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all scale-150 group-hover:scale-100">
                    <Play className="h-8 w-8 md:h-10 md:w-10 text-white fill-white drop-shadow-2xl" />
                </div>
                <div className="absolute bottom-2 right-2 bg-black/60 backdrop-blur-sm px-1.5 py-0.5 rounded text-[9px] md:text-[10px] font-black text-white uppercase tracking-tighter">
                    Reel
                </div>
            </div>

            <div className="space-y-0.5 px-0.5">
                <h3 className="text-xs md:text-sm font-semibold line-clamp-2 leading-tight group-hover:text-primary transition-colors">
                    {item.title || "Qiziqarli reel videosi"}
                </h3>
                <span className="text-[10px] md:text-[12px] font-bold text-muted-foreground">
                    {item.views >= 1000 ? `${(item.views / 1000).toFixed(1)}K` : item.views || 0} ko'rish
                </span>
            </div>
        </button>
    );
}

function YouTubeStyleSearchCard({ type, item, onClick }: { type: "reel" | "post"; item: any; onClick: () => void }) {
    const isReel = type === "reel";
    const mediaUrl = isReel ? (item.thumbnailUrl || item.videoUrl) : (item.mediaUrl || item.thumbnailUrl);

    return (
        <button
            onClick={onClick}
            className="w-full flex flex-row gap-3 md:flex-col md:gap-4 lg:flex-row lg:gap-6 p-2 md:p-0 rounded-2xl hover:bg-muted/40 transition-all text-left group overflow-hidden"
        >
            {/* Thumbnail */}
            <div className={cn(
                "relative shrink-0 rounded-xl md:rounded-3xl overflow-hidden bg-muted transition-transform group-hover:scale-[1.005] ring-1 ring-border/10 shadow-md",
                isReel
                    ? "w-[90px] aspect-[9/16] md:w-full md:aspect-video lg:w-[240px] lg:aspect-[3/4]"
                    : "w-[120px] aspect-video md:w-full md:aspect-video lg:w-[360px]"
            )}>
                <div className="absolute inset-0 bg-neutral-900" />
                <LazyImage
                    src={mediaUrl}
                    alt={item.title || "Result"}
                    className="w-full h-full object-cover"
                    objectFit="cover"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/10 transition-all">
                    <div className="w-8 h-8 md:w-14 md:h-14 rounded-full bg-primary/95 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all scale-75 group-hover:scale-100 shadow-2xl">
                        <Play className="h-4 w-4 md:h-7 md:w-7 text-white fill-white ml-0.5" />
                    </div>
                </div>
                <div className="absolute bottom-1.5 right-1.5 bg-black/80 backdrop-blur-md px-1.5 py-0.5 rounded text-[9px] md:text-[10px] font-black text-white uppercase tracking-widest">
                    {isReel ? "Reel" : "Post"}
                </div>
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0 flex flex-col py-0.5 md:py-2">
                <h3 className="text-sm md:text-lg font-semibold line-clamp-2 leading-snug group-hover:text-primary transition-colors mb-1 md:mb-2">
                    {item.title || (isReel ? "Qiziqarli reel" : "Foydali post")}
                </h3>

                <div className="flex items-center gap-2 text-[11px] md:text-[13px] font-bold text-muted-foreground mb-2 md:mb-4">
                    <span>{item.views >= 1000 ? `${(item.views / 1000).toFixed(1)}K` : item.views || 0} ko'rish</span>
                    <span>•</span>
                    <span>{item.created_at ? new Date(item.created_at).toLocaleDateString("uz-UZ") : "Yaqinda"}</span>
                </div>

                <div className="flex items-center gap-2 mt-auto group/author">
                    <Avatar className="h-5 w-5 md:h-8 md:w-8 border border-border/40 shadow-sm">
                        <AvatarImage src={isReel ? item.authorAvatar : (item.author?.avatarUrl || item.authorAvatar)} />
                        <AvatarFallback className="bg-primary/10 text-primary font-black text-[10px]">
                            {(isReel ? item.authorName : item.author?.fullName)?.charAt(0) || "U"}
                        </AvatarFallback>
                    </Avatar>
                    <div className="flex items-center gap-1">
                        <span className="text-xs md:text-sm font-bold text-muted-foreground truncate">
                            {isReel ? item.authorName : (item.author?.fullName || item.authorName || "House Mobile")}
                        </span>
                        {item.isVerified && (
                            <CheckCircle2 className="h-3 w-3 md:h-4 md:w-4 text-blue-500 fill-blue-500 shrink-0" />
                        )}
                    </div>
                </div>
            </div>
        </button>
    );
}
