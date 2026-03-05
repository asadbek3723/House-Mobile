import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
    Play,
    Eye,
    FileText,
    CheckCircle2,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useDebounce } from "@/hooks/useDebounce";
import { searchService } from "@/services/api/searchService";
import { cn } from "@/lib/utils";
import { LazyImage } from "@/components/ui/LazyImage";

type FilterType = "all" | "reel" | "post";
type SortType = "relevance" | "recent" | "views";

export default function Search() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const query = searchParams.get("q") || "";
    const filter = (searchParams.get("type") as FilterType) || "all";
    const sort = (searchParams.get("sort") as SortType) || "relevance";

    const debouncedQuery = useDebounce(query, 300);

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

    const hasQuery = debouncedQuery.length >= 1;

    // Main search query — Reels + Posts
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
        <div className="min-h-screen bg-background pb-20 pt-4 md:pt-6">
            {/* ── TOP FILTER BAR ── */}
            <div className="sticky top-14 md:top-14 z-30 bg-background/95 backdrop-blur-md border-b border-border/40 py-2 mb-0">
                <div className="max-w-[1400px] mx-auto px-4 md:px-6">
                    <div className="flex flex-wrap items-center gap-3">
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

            <main className="max-w-[1400px] mx-auto px-4 md:px-6">
                {/* ── RESULTS ── */}
                {hasQuery && !isLoading && (
                    <div className="space-y-12 py-2 animate-in fade-in slide-in-from-bottom-2 duration-500">
                        {(() => {
                            if (filter === "reel") {
                                return (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-4 gap-y-10">
                                        {reels.map(reel => (
                                            <YouTubeShortCard key={reel.id} item={reel} onClick={() => navigate(`/reels?id=${reel.productId}`)} />
                                        ))}
                                    </div>
                                );
                            }
                            if (filter === "post") {
                                return (
                                    <div className="space-y-12">
                                        {posts.map(post => (
                                            <YouTubeStyleSearchCard key={post.id} type="post" item={post} onClick={() => navigate(`/post/${post.id}`)} />
                                        ))}
                                    </div>
                                );
                            }

                            // INTERLEAVED "ALL" VIEW: 5 Posts -> 1 Row of Reels (Exactly 5) -> repeat
                            const interleavedElements = [];
                            let postIdx = 0;
                            let reelIdx = 0;

                            while (postIdx < posts.length || reelIdx < reels.length) {
                                // Add up to 5 posts
                                const currentPosts = posts.slice(postIdx, postIdx + 5);
                                if (currentPosts.length > 0) {
                                    interleavedElements.push(
                                        <div key={`posts-group-${postIdx}`} className="space-y-12">
                                            {currentPosts.map(post => (
                                                <YouTubeStyleSearchCard key={post.id} type="post" item={post} onClick={() => navigate(`/post/${post.id}`)} />
                                            ))}
                                        </div>
                                    );
                                    postIdx += 5;
                                }

                                // Add 1 row of up to 5 reels
                                const currentReels = reels.slice(reelIdx, reelIdx + 5);
                                if (currentReels.length > 0) {
                                    interleavedElements.push(
                                        <div key={`reels-row-${reelIdx}`} className="py-8 border-y border-border/10">
                                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-x-5 gap-y-10">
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

                        {totalCount === 0 && (
                            <div className="flex flex-col items-center justify-center py-40 text-center animate-in fade-in zoom-in duration-700">
                                <div className="relative mb-8">
                                    <div className="absolute inset-0 bg-primary/10 blur-3xl rounded-full scale-150" />
                                    <div className="relative w-28 h-28 rounded-3xl bg-background border border-border/50 shadow-2xl flex items-center justify-center overflow-hidden">
                                        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent" />
                                        <Search className="h-12 w-12 text-primary/40" strokeWidth={1.5} />
                                    </div>
                                </div>
                                <h2 className="text-3xl font-black tracking-tighter mb-4 px-4">
                                    Hech narsa topilmadi
                                </h2>
                                <p className="text-muted-foreground max-w-sm font-medium leading-relaxed px-6">
                                    "{debouncedQuery}" bo'yicha hech qanday ma'lumot topilmadi. Iltimos, boshqa kalit so'z bilan urinib ko'ring.
                                </p>
                                <Button
                                    variant="outline"
                                    onClick={() => setSearchParams({ q: "" })}
                                    className="mt-8 rounded-full px-8 font-bold border-border/60 hover:bg-muted"
                                >
                                    Tozalash
                                </Button>
                            </div>
                        )}
                    </div>
                )}

                {/* ── LOADING STATE ── */}
                {hasQuery && isLoading && (
                    <div className="space-y-12 py-4">
                        {[1, 2, 3, 4].map(i => (
                            <div key={i} className="flex flex-col md:flex-row gap-5">
                                <div className="w-full md:w-[360px] aspect-video bg-muted animate-pulse rounded-2xl" />
                                <div className="flex-1 space-y-4 py-2">
                                    <div className="h-7 w-3/4 bg-muted animate-pulse rounded-lg" />
                                    <div className="h-4 w-1/4 bg-muted animate-pulse rounded-md" />
                                    <div className="flex items-center gap-3">
                                        <div className="h-10 w-10 rounded-full bg-muted animate-pulse" />
                                        <div className="h-4 w-28 bg-muted animate-pulse rounded-md" />
                                    </div>
                                    <div className="h-4 w-full bg-muted animate-pulse rounded-md" />
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {!hasQuery && (
                    <div className="flex flex-col items-center justify-center py-40 text-center opacity-60">
                        <Play className="h-16 w-16 mb-6 text-primary" />
                        <h2 className="text-2xl font-black tracking-tight">Qidiruvni boshlang</h2>
                        <p className="font-bold text-muted-foreground mt-2">Reels, postlar va ko'proq foydali kontent toping</p>
                    </div>
                )}
            </main>
        </div>
    );
}

function YouTubeShortCard({ item, onClick }: { item: any; onClick: () => void }) {
    return (
        <button onClick={onClick} className="flex flex-col gap-3 group text-left w-full">
            <div className="relative aspect-[9/16] rounded-2xl overflow-hidden bg-neutral-900 ring-1 ring-border/10 shadow-md group-hover:shadow-xl transition-all duration-300">
                <LazyImage
                    src={item.thumbnailUrl || item.videoUrl}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    objectFit="cover"
                    fallback="/placeholder-video.png"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all scale-150 group-hover:scale-100">
                    <Play className="h-10 w-10 text-white fill-white drop-shadow-2xl" />
                </div>
                <div className="absolute bottom-2 right-2 bg-black/60 backdrop-blur-sm px-1.5 py-0.5 rounded text-[10px] font-black text-white uppercase tracking-tighter">
                    Reel
                </div>
            </div>

            <div className="space-y-1 px-1">
                <h3 className="text-sm md:text-base font-semibold line-clamp-2 leading-tight group-hover:text-primary transition-colors">
                    {item.title || "Qiziqarli reel videosi"}
                </h3>
                <div className="flex flex-col">
                    <span className="text-[12px] font-bold text-muted-foreground">
                        {item.views >= 1000 ? `${(item.views / 1000).toFixed(1)}K` : item.views || 0} marta ko'rildi
                    </span>
                    <div className="flex items-center gap-1 mt-0.5">
                        <span className="text-[11px] font-black text-primary/80 truncate">
                            {item.authorName || "House Mobile"}
                        </span>
                        {item.isVerified && (
                            <CheckCircle2 className="h-3 w-3 text-blue-500 fill-blue-500 rounded-full bg-white p-0" />
                        )}
                    </div>
                </div>
            </div>
        </button>
    );
}

function YouTubeStyleSearchCard({ type, item, onClick }: { type: "reel" | "post"; item: any; onClick: () => void }) {
    const isReel = type === "reel";
    const mediaUrl = isReel ? (item.thumbnailUrl || item.videoUrl) : (item.mediaUrl || item.thumbnailUrl);

    return (
        <button onClick={onClick} className="w-full flex flex-col md:flex-row gap-4 md:gap-6 p-1 md:p-0 rounded-3xl hover:bg-muted/40 transition-all text-left group overflow-hidden">
            <div className={cn(
                "relative shrink-0 rounded-2xl md:rounded-3xl overflow-hidden bg-muted transition-transform group-hover:scale-[1.005] ring-1 ring-border/10 shadow-lg",
                isReel ? "w-full md:w-[240px] aspect-[9/16] md:aspect-[3/4] lg:md:aspect-[16/9]" : "w-full md:w-[360px] lg:w-[420px] aspect-video"
            )}>
                <div className="absolute inset-0 bg-neutral-900" />
                <LazyImage src={mediaUrl} alt={item.title || "Search Result"} className="w-full h-full object-cover transition-opacity duration-500" objectFit="cover" />
                <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/10 transition-all duration-300">
                    <div className="w-14 h-14 rounded-full bg-primary/95 backdrop-blur-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all scale-75 group-hover:scale-100 shadow-2xl">
                        <Play className="h-7 w-7 text-white fill-white ml-1" />
                    </div>
                </div>
                <div className="absolute bottom-3 right-3 bg-black/80 backdrop-blur-md px-2 py-1 rounded-lg text-[10px] font-black text-white uppercase tracking-widest ring-1 ring-white/20">
                    {isReel ? "Reel" : "Post"}
                </div>
            </div>

            <div className="flex-1 min-w-0 flex flex-col py-2 md:py-4 px-2 md:px-0">
                <h3 className="text-lg md:text-xl font-medium line-clamp-2 leading-snug group-hover:text-primary transition-colors mb-2 tracking-tight">
                    {item.title || (isReel ? "Qiziqarli reel videosi" : "Foydali post maqolasi")}
                </h3>

                <div className="flex items-center gap-3 text-[13px] font-bold text-muted-foreground mb-5 opacity-80">
                    <span>{item.views >= 1000 ? `${(item.views / 1000).toFixed(1)}K` : item.views || 0} ko'rishlar</span>
                    <span>•</span>
                    <span>{item.created_at ? new Date(item.created_at).toLocaleDateString("uz-UZ") : "Yaqinda"}</span>
                </div>

                <div className="flex items-center gap-3 mt-auto mb-2 group/author">
                    <Avatar className="h-7 w-7 md:h-9 md:w-9 border-2 border-border/40 shadow-sm transition-transform group-hover/author:scale-110">
                        <AvatarImage src={isReel ? item.authorAvatar : (item.author?.avatarUrl || item.authorAvatar)} />
                        <AvatarFallback className="bg-primary/10 text-primary font-black text-xs">
                            {(isReel ? item.authorName : item.author?.fullName)?.charAt(0) || "U"}
                        </AvatarFallback>
                    </Avatar>
                    <div className="flex items-center gap-1.5">
                        <span className="text-sm md:text-base font-black text-muted-foreground group-hover/author:text-foreground transition-colors truncate">
                            {isReel ? item.authorName : (item.author?.fullName || item.authorName || "House Mobile muallifi")}
                        </span>
                        {item.isVerified && (
                            <CheckCircle2 className="h-4 w-4 text-blue-500 fill-blue-500 rounded-full bg-white p-0" />
                        )}
                    </div>
                </div>

                {item.description && (
                    <p className="hidden md:line-clamp-2 text-sm lg:text-base text-muted-foreground mt-4 leading-relaxed font-medium opacity-70">
                        {item.description}
                    </p>
                )}
            </div>
        </button>
    );
}
