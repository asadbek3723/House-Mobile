import { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
    Search as SearchIcon,
    ArrowLeft,
    X,
    Clock,
    TrendingUp,
    Trash2,
    Loader2,
    Play,
    Eye,
    FileText,
    ChevronRight,
    Hash,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useDebounce } from "@/hooks/useDebounce";
import { useSearchHistory } from "@/hooks/useSearchHistory";
import { searchService } from "@/services/api/searchService";
import { cn } from "@/lib/utils";
import { LazyImage } from "@/components/ui/LazyImage";

type FilterType = "all" | "reel" | "post";
type SortType = "relevance" | "recent" | "views";

export default function Search() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const initialQuery = searchParams.get("q") || "";
    const initialFilter = (searchParams.get("type") as FilterType) || "all";
    const initialSort = (searchParams.get("sort") as SortType) || "relevance";

    const [query, setQuery] = useState(initialQuery);
    const [filter, setFilter] = useState<FilterType>(initialFilter);
    const [sort, setSort] = useState<SortType>(initialSort);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const suggestionsRef = useRef<HTMLDivElement>(null);

    const debouncedQuery = useDebounce(query, 300);
    const { history, addToHistory, removeFromHistory, clearHistory } = useSearchHistory();

    // Sync URL params
    useEffect(() => {
        const newParams = new URLSearchParams(searchParams);
        if (debouncedQuery) newParams.set("q", debouncedQuery);
        else newParams.delete("q");
        newParams.set("type", filter);
        newParams.set("sort", sort);
        setSearchParams(newParams, { replace: true });
    }, [debouncedQuery, filter, sort]);

    // Add to history
    useEffect(() => {
        if (debouncedQuery.length >= 2) {
            addToHistory(debouncedQuery);
        }
    }, [debouncedQuery]);

    // Close suggestions on outside click
    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (
                suggestionsRef.current &&
                !suggestionsRef.current.contains(e.target as Node) &&
                inputRef.current &&
                !inputRef.current.contains(e.target as Node)
            ) {
                setShowSuggestions(false);
            }
        };
        document.addEventListener("mousedown", handleClick);
        return () => document.removeEventListener("mousedown", handleClick);
    }, []);

    const handleSelectSuggestion = (text: string) => {
        setQuery(text);
        setShowSuggestions(false);
        inputRef.current?.blur();
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (query.trim()) {
            addToHistory(query.trim());
            setShowSuggestions(false);
            inputRef.current?.blur();
        }
    };

    const hasQuery = debouncedQuery.length >= 2;

    // Trending topics from DB
    const { data: trendingTopics = [] } = useQuery({
        queryKey: ["trending-topics"],
        queryFn: () => searchService.getTrendingTopics(),
        staleTime: 1000 * 60 * 10,
    });
    const trending = trendingTopics.length > 0 ? trendingTopics : searchService.getTrendingSearches();

    // Main search query — Reels + Posts only
    const { data: searchResults, isLoading } = useQuery({
        queryKey: ["search-content", debouncedQuery, filter, sort],
        queryFn: () => searchService.searchContent(debouncedQuery, filter, sort, 30),
        enabled: hasQuery,
        staleTime: 1000 * 30,
    });

    const reels = searchResults?.reels || [];
    const posts = searchResults?.posts || [];

    const totalCount = reels.length + posts.length;

    return (
        <div className="min-h-screen bg-background pb-24">
            {/* ── Sticky Search Header ── */}
            <div className="sticky top-0 md:top-16 z-40 bg-background/95 backdrop-blur-xl border-b border-border/50">
                <div className="max-w-4xl mx-auto px-3 py-3">
                    <form onSubmit={handleSubmit} className="relative">
                        <div className="flex items-center gap-2">
                            {/* Back button */}
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => navigate(-1)}
                                className="h-10 w-10 rounded-xl shrink-0"
                            >
                                <ArrowLeft className="h-5 w-5" />
                            </Button>

                            {/* Search input */}
                            <div className="relative flex-1">
                                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    ref={inputRef}
                                    value={query}
                                    onChange={e => setQuery(e.target.value)}
                                    onFocus={() => setShowSuggestions(true)}
                                    placeholder="Reels va postlarni qidirish..."
                                    className="pl-9 pr-9 h-10 rounded-xl bg-muted/30 border-border/40 focus-visible:ring-primary/30"
                                    autoFocus
                                />
                                {query && (
                                    <button
                                        type="button"
                                        onClick={() => { setQuery(""); inputRef.current?.focus(); }}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Autocomplete suggestions dropdown */}
                        {showSuggestions && query.length >= 1 && !hasQuery && (
                            <div
                                ref={suggestionsRef}
                                className="absolute left-12 right-0 top-[calc(100%+4px)] bg-background border border-border rounded-xl shadow-xl z-50 overflow-hidden"
                            >
                                {history.filter(h => h.toLowerCase().includes(query.toLowerCase())).slice(0, 5).map((item, i) => (
                                    <button
                                        key={i}
                                        type="button"
                                        onClick={() => handleSelectSuggestion(item)}
                                        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/50 transition-colors text-left"
                                    >
                                        <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                                        <span className="text-sm font-medium">{item}</span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </form>

                    {/* Filter chips */}
                    {hasQuery && (
                        <div className="flex items-center gap-2 mt-3 overflow-x-auto no-scrollbar pb-1">
                            {(["all", "reel", "post"] as FilterType[]).map(f => (
                                <button
                                    key={f}
                                    onClick={() => setFilter(f)}
                                    className={cn(
                                        "flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap border-2 transition-all duration-200",
                                        filter === f
                                            ? "bg-foreground text-background border-foreground"
                                            : "border-border/40 text-muted-foreground hover:border-border"
                                    )}
                                >
                                    {f === "all" && "Barchasi"}
                                    {f === "reel" && <><Play className="h-3.5 w-3.5" />Reels</>}
                                    {f === "post" && <><FileText className="h-3.5 w-3.5" />Postlar</>}
                                </button>
                            ))}
                            <div className="h-5 w-px bg-border/50 mx-1" />
                            {(["relevance", "recent", "views"] as SortType[]).map(s => (
                                <button
                                    key={s}
                                    onClick={() => setSort(s)}
                                    className={cn(
                                        "px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all",
                                        sort === s
                                            ? "bg-primary/10 border-primary/40 text-primary"
                                            : "border-border/30 text-muted-foreground hover:border-border"
                                    )}
                                >
                                    {s === "relevance" && "Dolzarb"}
                                    {s === "recent" && "Yangi"}
                                    {s === "views" && "Ko'rilgan"}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <div className="max-w-4xl mx-auto px-3 pt-4">
                {/* ── EMPTY STATE: Trending + History ── */}
                {!hasQuery && (
                    <div className="space-y-8 py-4">
                        {/* Search History */}
                        {history.length > 0 && (
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="text-sm font-bold text-muted-foreground flex items-center gap-2">
                                        <Clock className="h-4 w-4" />
                                        So'nggi qidiruvlar
                                    </h3>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={clearHistory}
                                        className="text-xs text-muted-foreground hover:text-destructive h-7 px-2 rounded-lg"
                                    >
                                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Tozalash
                                    </Button>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {history.slice(0, 8).map((item, i) => (
                                        <div key={i} className="flex items-center gap-1 group">
                                            <button
                                                onClick={() => handleSelectSuggestion(item)}
                                                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted/40 hover:bg-muted text-sm font-medium transition-colors"
                                            >
                                                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                                                {item}
                                            </button>
                                            <button
                                                onClick={() => removeFromHistory(item)}
                                                className="w-5 h-5 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 transition-all"
                                            >
                                                <X className="h-3 w-3" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Trending Topics */}
                        <div>
                            <h3 className="text-sm font-bold text-muted-foreground flex items-center gap-2 mb-3">
                                <TrendingUp className="h-4 w-4 text-primary" />
                                Trend mavzular
                            </h3>
                            <div className="flex flex-wrap gap-2">
                                {trending.map((item, i) => (
                                    <button
                                        key={i}
                                        onClick={() => handleSelectSuggestion(item)}
                                        className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-border/50 bg-muted/20 hover:bg-foreground hover:text-background hover:border-foreground text-sm font-semibold transition-all duration-200"
                                    >
                                        <Hash className="h-3.5 w-3.5 opacity-60" />
                                        {item}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Explore prompt */}
                        <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
                            <div className="w-16 h-16 rounded-2xl bg-muted/40 flex items-center justify-center mb-4">
                                <SearchIcon className="h-8 w-8 opacity-30" />
                            </div>
                            <p className="text-base font-bold">Nima qidiryapsiz?</p>
                            <p className="text-sm opacity-60 mt-1">Reels va postlar topiladi</p>
                        </div>
                    </div>
                )}

                {/* ── LOADING STATE ── */}
                {hasQuery && isLoading && (
                    <div className="space-y-6 py-4">
                        {/* Reel skeleton grid */}
                        <div>
                            <div className="h-5 w-24 bg-muted animate-pulse rounded-lg mb-3" />
                            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
                                {[1, 2, 3, 4].map(i => (
                                    <div key={i} className="shrink-0 w-[140px] aspect-[9/16] rounded-xl bg-muted animate-pulse" />
                                ))}
                            </div>
                        </div>
                        {/* Post skeleton */}
                        <div className="space-y-3">
                            <div className="h-5 w-24 bg-muted animate-pulse rounded-lg mb-3" />
                            {[1, 2, 3].map(i => (
                                <div key={i} className="flex gap-3 p-3 rounded-xl">
                                    <div className="w-20 h-20 bg-muted animate-pulse rounded-xl shrink-0" />
                                    <div className="flex-1 space-y-2 py-1">
                                        <div className="h-4 bg-muted animate-pulse rounded" />
                                        <div className="h-3 w-2/3 bg-muted animate-pulse rounded" />
                                        <div className="h-3 w-1/3 bg-muted animate-pulse rounded" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* ── RESULTS ── */}
                {hasQuery && !isLoading && (
                    <div className="space-y-8 py-4 animate-in fade-in duration-300">
                        {/* Results count */}
                        {totalCount > 0 && (
                            <p className="text-xs text-muted-foreground font-medium">
                                "{debouncedQuery}" uchun {totalCount} ta natija
                            </p>
                        )}

                        {/* REELS SECTION */}
                        {reels.length > 0 && (filter === "all" || filter === "reel") && (
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <h2 className="font-bold text-base flex items-center gap-2">
                                        <Play className="h-4 w-4 text-primary fill-primary" />
                                        Reels
                                        <span className="text-xs text-muted-foreground font-normal ml-1">({reels.length})</span>
                                    </h2>
                                    {reels.length > 8 && (
                                        <button
                                            onClick={() => setFilter("reel")}
                                            className="text-xs text-primary font-semibold flex items-center gap-1 hover:underline"
                                        >
                                            Barchasini ko'rish <ChevronRight className="h-3.5 w-3.5" />
                                        </button>
                                    )}
                                </div>

                                {/* Horizontal scrolling grid: 9:16 thumbnails */}
                                <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 -mx-3 px-3">
                                    {reels.map(reel => (
                                        <ReelSearchCard
                                            key={reel.id}
                                            reel={reel}
                                            onClick={() => navigate(`/reels?id=${reel.productId}`)}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* POSTS SECTION */}
                        {posts.length > 0 && (filter === "all" || filter === "post") && (
                            <div>
                                <h2 className="font-bold text-base flex items-center gap-2 mb-3">
                                    <FileText className="h-4 w-4 text-primary" />
                                    Postlar
                                    <span className="text-xs text-muted-foreground font-normal ml-1">({posts.length})</span>
                                </h2>
                                <div className="space-y-1">
                                    {posts.map(post => (
                                        <PostSearchCard
                                            key={post.id}
                                            post={post}
                                            onClick={() => navigate(`/post/${post.id}`)}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Empty state */}
                        {totalCount === 0 && (
                            <div className="flex flex-col items-center justify-center py-24 text-center text-muted-foreground">
                                <div className="w-20 h-20 rounded-full bg-muted/40 flex items-center justify-center mb-5">
                                    <SearchIcon className="h-10 w-10 opacity-25" />
                                </div>
                                <p className="text-lg font-bold">Hech narsa topilmadi</p>
                                <p className="text-sm opacity-60 mt-1 max-w-xs">
                                    "{debouncedQuery}" uchun natija yo'q. Boshqa so'z bilan urinib ko'ring.
                                </p>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="mt-6 rounded-xl"
                                    onClick={() => setQuery("")}
                                >
                                    Qidiruvni tozalash
                                </Button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

// ── Reel Search Card (9:16, horizontal scroll) ──────────────────
function ReelSearchCard({ reel, onClick }: { reel: any; onClick: () => void }) {
    return (
        <button
            onClick={onClick}
            className="shrink-0 w-[130px] sm:w-[150px] group focus:outline-none"
        >
            <div className="relative aspect-[9/16] rounded-xl overflow-hidden bg-muted">
                <LazyImage
                    src={reel.thumbnailUrl}
                    alt={reel.title}
                    className="w-full h-full"
                    objectFit="cover"
                />
                {/* Play icon overlay */}
                <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                        <Play className="h-5 w-5 text-white fill-white ml-0.5" />
                    </div>
                </div>
                {/* Views count */}
                <div className="absolute bottom-2 left-2 flex items-center gap-1 bg-black/60 rounded-full px-2 py-0.5">
                    <Eye className="h-3 w-3 text-white" />
                    <span className="text-[10px] text-white font-bold">
                        {reel.views >= 1000 ? `${(reel.views / 1000).toFixed(1)}K` : reel.views}
                    </span>
                </div>
                {/* Reel badge */}
                <div className="absolute top-2 right-2 bg-black/70 rounded-md px-1.5 py-0.5">
                    <span className="text-[9px] text-white font-black uppercase tracking-wider">REEL</span>
                </div>
            </div>
            <div className="mt-2 px-0.5">
                <p className="text-xs font-semibold line-clamp-2 text-left leading-tight">{reel.title}</p>
                {reel.authorName && (
                    <p className="text-[10px] text-muted-foreground mt-0.5 text-left truncate">@{reel.authorName}</p>
                )}
            </div>
        </button>
    );
}

// ── Post Search Card (horizontal list) ──────────────────────────
function PostSearchCard({ post, onClick }: { post: any; onClick: () => void }) {
    return (
        <button
            onClick={onClick}
            className="w-full flex gap-3 p-3 rounded-xl hover:bg-muted/40 active:scale-[0.99] transition-all text-left group"
        >
            {/* Thumbnail */}
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-muted shrink-0">
                {post.mediaUrl ? (
                    <LazyImage
                        src={post.mediaUrl}
                        alt={post.title}
                        className="w-full h-full"
                        objectFit="cover"
                        width={200}
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center bg-muted/60">
                        <FileText className="h-6 w-6 text-muted-foreground/40" />
                    </div>
                )}
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0 py-1">
                <p className="font-semibold text-sm line-clamp-2 leading-tight group-hover:text-primary transition-colors">
                    {post.title || "Sarlavsiz post"}
                </p>
                <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                    {post.author && (
                        <div className="flex items-center gap-1.5">
                            <Avatar className="h-4 w-4">
                                <AvatarImage src={post.author.avatarUrl} />
                                <AvatarFallback className="text-[8px]">{post.author.fullName?.charAt(0)}</AvatarFallback>
                            </Avatar>
                            <span className="truncate max-w-[100px]">{post.author.fullName}</span>
                        </div>
                    )}
                    <div className="flex items-center gap-1">
                        <Eye className="h-3 w-3" />
                        <span>{post.views >= 1000 ? `${(post.views / 1000).toFixed(1)}K` : post.views || 0}</span>
                    </div>
                    {post.created_at && (
                        <span>{new Date(post.created_at).toLocaleDateString("uz-UZ", { month: "short", day: "numeric" })}</span>
                    )}
                </div>
            </div>

            <ChevronRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-muted-foreground shrink-0 self-center transition-colors" />
        </button>
    );
}
