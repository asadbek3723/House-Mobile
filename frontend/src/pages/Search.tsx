import { useState, useEffect, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
    Search as SearchIcon,
    ArrowLeft,
    User,
    ShoppingBag,
    Clapperboard,
    X,
    Clock,
    TrendingUp,
    FileText,
    Trash2,
    Loader2,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ProductCard } from "@/components/products/ProductCard";
import { SkeletonProductCard } from "@/components/products/SkeletonProductCard";
import { PostCard } from "@/components/social/PostCard";
import { useDebounce } from "@/hooks/useDebounce";
import { useSearchHistory } from "@/hooks/useSearchHistory";
import { searchService } from "@/services/api/searchService";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { cn } from "@/lib/utils";

interface VideoPreviewProps {
    src: string;
    poster: string;
    type?: 'reel' | 'post' | 'product';
}

function VideoPreview({ src, poster, type = 'reel' }: VideoPreviewProps) {
    const [isHovered, setIsHovered] = useState(false);
    const videoRef = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        if (isHovered && videoRef.current) {
            const playPromise = videoRef.current.play();
            if (playPromise !== undefined) {
                playPromise.catch(() => { });
            }
        } else if (videoRef.current) {
            videoRef.current.pause();
            videoRef.current.currentTime = 0;
        }
    }, [isHovered]);

    return (
        <div
            className="relative aspect-video w-full h-full overflow-hidden bg-muted group/preview rounded-2xl md:rounded-3xl"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            <img
                src={poster}
                className={cn(
                    "w-full h-full object-cover transition-opacity duration-500",
                    isHovered ? "opacity-0" : "opacity-100"
                )}
                loading="lazy"
            />
            {src && (
                <div className={cn(
                    "absolute inset-0 w-full h-full transition-opacity duration-500",
                    isHovered ? "opacity-100" : "opacity-0"
                )}>
                    <video
                        ref={videoRef}
                        src={src}
                        muted
                        playsInline
                        loop
                        className="w-full h-full object-cover"
                    />
                </div>
            )}
            <div className="absolute bottom-3 right-3 bg-black/80 backdrop-blur-md px-2 py-0.5 rounded-md text-[10px] text-white font-black tracking-wider uppercase">
                {type}
            </div>
        </div>
    );
}

export default function Search() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const initialQuery = searchParams.get("q") || "";
    const initialTab = searchParams.get("type") || "all";

    const [query, setQuery] = useState(initialQuery);
    const [activeTab, setActiveTab] = useState(initialTab);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const suggestionsRef = useRef<HTMLDivElement>(null);

    const debouncedQuery = useDebounce(query, 300);
    const { history, addToHistory, removeFromHistory, clearHistory } = useSearchHistory();
    const trending = useMemo(() => searchService.getTrendingSearches(), []);

    // Sync URL
    useEffect(() => {
        const newParams = new URLSearchParams(searchParams);
        if (debouncedQuery) newParams.set("q", debouncedQuery);
        else newParams.delete("q");
        newParams.set("type", activeTab);
        setSearchParams(newParams, { replace: true });
    }, [debouncedQuery, activeTab]);

    // Add to history when user actually searches
    useEffect(() => {
        if (debouncedQuery.length >= 2) {
            addToHistory(debouncedQuery);
        }
    }, [debouncedQuery, addToHistory]);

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

    // Autocomplete suggestions
    const suggestions = useMemo(
        () => searchService.getAutocompleteSuggestions(query, history),
        [query, history]
    );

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

    // --- Server-side Queries ---

    const { data: users = [], isLoading: usersLoading } = useQuery({
        queryKey: ["search-users", debouncedQuery],
        queryFn: () => searchService.searchUsers(debouncedQuery),
        enabled: activeTab === "users" && debouncedQuery.length >= 2,
    });

    const { data: productsResult, isLoading: productsLoading } = useQuery({
        queryKey: ["search-products", debouncedQuery],
        queryFn: () => searchService.searchProducts(debouncedQuery),
        enabled: activeTab === "products" && debouncedQuery.length >= 2,
    });
    const products = productsResult?.products || [];

    const { data: posts = [], isLoading: postsLoading } = useQuery({
        queryKey: ["search-posts", debouncedQuery],
        queryFn: () => searchService.searchPosts(debouncedQuery),
        enabled: activeTab === "posts" && debouncedQuery.length >= 2,
    });

    const { data: reels = [], isLoading: reelsLoading } = useQuery({
        queryKey: ["search-reels", debouncedQuery],
        queryFn: () => searchService.searchReels(debouncedQuery),
        enabled: (activeTab === "reels" || activeTab === "all") && debouncedQuery.length >= 2,
    });

    const isAnyLoading = usersLoading || productsLoading || postsLoading || reelsLoading;
    const hasQuery = debouncedQuery.length >= 2;

    return (
        <div className="min-h-screen bg-background pb-20">
            {/* Tabs */}
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full sticky top-0 md:top-16 z-40 bg-background/80 backdrop-blur-xl">
                <TabsList className="w-full flex justify-start gap-4 overflow-x-auto no-scrollbar rounded-none bg-transparent border-b h-14 px-4">
                    <TabsTrigger value="all" className="data-[state=active]:bg-foreground data-[state=active]:text-background px-6 h-9 rounded-full text-sm font-bold transition-all border border-transparent">
                        Barchasi
                    </TabsTrigger>
                    <TabsTrigger value="products" className="data-[state=active]:bg-foreground data-[state=active]:text-background px-6 h-9 rounded-full text-sm font-bold transition-all border border-transparent">
                        Mahsulotlar
                    </TabsTrigger>
                    <TabsTrigger value="reels" className="data-[state=active]:bg-foreground data-[state=active]:text-background px-6 h-9 rounded-full text-sm font-bold transition-all border border-transparent">
                        Reels
                    </TabsTrigger>
                    <TabsTrigger value="users" className="data-[state=active]:bg-foreground data-[state=active]:text-background px-6 h-9 rounded-full text-sm font-bold transition-all border border-transparent">
                        Foydalanuvchilar
                    </TabsTrigger>
                    <TabsTrigger value="posts" className="data-[state=active]:bg-foreground data-[state=active]:text-background px-6 h-9 rounded-full text-sm font-bold transition-all border border-transparent">
                        Yangiliklar
                    </TabsTrigger>
                </TabsList>

                <div className="p-4 md:p-8 max-w-7xl mx-auto">
                    {/* ========== LOADING STATE ========== */}
                    {isAnyLoading && hasQuery && (
                        <div className="space-y-8">
                            {[1, 2, 3].map(i => (
                                <div key={i} className="flex flex-col md:flex-row gap-6 animate-pulse">
                                    <div className="aspect-video w-full md:w-[480px] rounded-3xl bg-muted" />
                                    <div className="flex-1 space-y-4 py-2">
                                        <div className="h-8 w-3/4 bg-muted rounded-lg" />
                                        <div className="h-4 w-1/4 bg-muted rounded-md" />
                                        <div className="flex gap-3 items-center">
                                            <div className="h-10 w-10 rounded-full bg-muted" />
                                            <div className="h-4 w-32 bg-muted rounded-md" />
                                        </div>
                                        <div className="h-20 w-full bg-muted rounded-xl" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* ========== NO QUERY — Show History + Trending ========== */}
                    {!hasQuery && (
                        <div className="space-y-10 max-w-2xl mx-auto py-10">
                            {/* Search History */}
                            {history.length > 0 && (
                                <div className="bg-muted/30 p-6 rounded-[32px] border">
                                    <div className="flex items-center justify-between mb-4 px-2">
                                        <h3 className="text-sm font-black text-muted-foreground uppercase tracking-widest flex items-center gap-3">
                                            <Clock className="h-5 w-5" />
                                            {t("search_history")}
                                        </h3>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={clearHistory}
                                            className="text-xs font-bold hover:bg-destructive/10 hover:text-destructive rounded-full"
                                        >
                                            <Trash2 className="h-4 w-4 mr-2" />
                                            {t("clear")}
                                        </Button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {history.slice(0, 8).map((item, i) => (
                                            <div
                                                key={i}
                                                className="flex items-center gap-3 p-3 rounded-2xl hover:bg-background transition-all group cursor-pointer border border-transparent hover:border-border"
                                                onClick={() => handleSelectSuggestion(item)}
                                            >
                                                <div className="bg-muted p-2 rounded-xl group-hover:bg-primary/5 group-hover:text-primary transition-colors">
                                                    <Clock className="h-4 w-4" />
                                                </div>
                                                <span className="text-sm font-bold flex-1 truncate">{item}</span>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        removeFromHistory(item);
                                                    }}
                                                    className="opacity-0 group-hover:opacity-100 transition-opacity p-2 hover:bg-destructive/10 hover:text-destructive rounded-xl"
                                                >
                                                    <X className="h-4 w-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Trending */}
                            <div className="px-2">
                                <h3 className="text-sm font-black text-muted-foreground uppercase tracking-widest flex items-center gap-3 mb-6">
                                    <TrendingUp className="h-5 w-5 text-primary" />
                                    {t("trending_searches")}
                                </h3>
                                <div className="flex flex-wrap gap-3">
                                    {trending.map((item, i) => (
                                        <button
                                            key={i}
                                            onClick={() => handleSelectSuggestion(item)}
                                            className="px-6 py-2.5 text-sm font-black rounded-2xl border bg-muted/30 hover:bg-foreground hover:text-background hover:border-foreground transition-all duration-300"
                                        >
                                            {item}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ========== SEARCH CONTENT ========== */}
                    {hasQuery && !isAnyLoading && (
                        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            {/* ALL TAB / SPECIFIC TABS CONTENT */}
                            <div className="flex flex-col gap-8">
                                {/* Combine all relevant data for 'all' or show specific */}
                                {activeTab === "all" && (
                                    <>
                                        {reels.length > 0 && (
                                            <div className="space-y-6">
                                                <h2 className="text-lg font-black uppercase tracking-widest px-4 border-l-4 border-primary">Reels</h2>
                                                {reels.slice(0, 3).map(reel => (
                                                    <HorizontalResultCard key={reel.id} type="reel" data={reel} onClick={() => navigate(`/reels?id=${reel.productId}`)} />
                                                ))}
                                            </div>
                                        )}
                                        {products.length > 0 && (
                                            <div className="space-y-6">
                                                <h2 className="text-lg font-black uppercase tracking-widest px-4 border-l-4 border-primary">Mahsulotlar</h2>
                                                {products.slice(0, 3).map(product => (
                                                    <HorizontalResultCard key={product.id} type="product" data={product} onClick={() => navigate(`/product/${product.id}`)} />
                                                ))}
                                            </div>
                                        )}
                                        {users.length > 0 && (
                                            <div className="space-y-6">
                                                <h2 className="text-lg font-black uppercase tracking-widest px-4 border-l-4 border-primary">Foydalanuvchilar</h2>
                                                {users.slice(0, 4).map(user => (
                                                    <UserResultCard key={user.id} user={user} onClick={() => navigate(`/profile/${user.id}`)} />
                                                ))}
                                            </div>
                                        )}
                                    </>
                                )}

                                {activeTab === "products" && products.map(product => (
                                    <HorizontalResultCard key={product.id} type="product" data={product} onClick={() => navigate(`/product/${product.id}`)} />
                                ))}

                                {activeTab === "reels" && reels.map(reel => (
                                    <HorizontalResultCard key={reel.id} type="reel" data={reel} onClick={() => navigate(`/reels?id=${reel.productId}`)} />
                                ))}

                                {activeTab === "users" && users.map(user => (
                                    <UserResultCard key={user.id} user={user} onClick={() => navigate(`/profile/${user.id}`)} />
                                ))}

                                {activeTab === "posts" && posts.map(post => (
                                    <HorizontalResultCard key={post.id} type="post" data={post} onClick={() => navigate(`/post/${post.id}`)} />
                                ))}

                                {/* No Data State */}
                                {((activeTab === "all" && reels.length === 0 && products.length === 0 && users.length === 0) ||
                                    (activeTab === "products" && products.length === 0) ||
                                    (activeTab === "reels" && reels.length === 0) ||
                                    (activeTab === "users" && users.length === 0) ||
                                    (activeTab === "posts" && posts.length === 0)) && (
                                        <div className="flex flex-col items-center justify-center py-32 text-muted-foreground bg-muted/10 rounded-[48px] border-2 border-dashed">
                                            <div className="bg-muted p-10 rounded-full mb-6">
                                                <SearchIcon className="h-16 w-16 opacity-30" />
                                            </div>
                                            <p className="font-black text-2xl mb-2">Hech narsa topilmadi</p>
                                            <p className="max-w-xs text-center opacity-60">
                                                "{debouncedQuery}" uchun natijalar mavjud emas. Boshqa so'z bilan urinib ko'ring.
                                            </p>
                                        </div>
                                    )}
                            </div>
                        </div>
                    )}
                </div>
            </Tabs>
        </div>
    );
}

function HorizontalResultCard({ data, type, onClick }: { data: any, type: 'reel' | 'post' | 'product', onClick: () => void }) {
    const isReel = type === 'reel';
    const isProduct = type === 'product';
    const title = data.title || data.product?.title || data.name;
    const author = data.author || data.product?.author || data.user;
    const image = data.thumbnailUrl || (isProduct ? data.images?.[0] : data.imageUrl);
    const views = data.views || data.product?.views || 0;
    const date = data.createdAt || data.product?.createdAt;

    return (
        <div
            onClick={onClick}
            className="group flex flex-col md:flex-row gap-6 cursor-pointer hover:bg-muted/30 p-4 rounded-[40px] transition-all duration-500 active:scale-[0.98]"
        >
            <div className="relative md:w-[480px] shrink-0 overflow-hidden shadow-2xl group-hover:shadow-primary/20 transition-all duration-500">
                <VideoPreview
                    src={isReel ? data.videoUrl : null}
                    poster={image}
                    type={type}
                />
            </div>

            <div className="flex flex-col py-3 gap-3 flex-1 min-w-0">
                <h3 className="text-xl md:text-3xl font-black line-clamp-2 leading-tight group-hover:text-primary transition-all tracking-tighter">
                    {title}
                </h3>

                <div className="flex items-center gap-3 text-sm text-muted-foreground font-bold uppercase tracking-widest">
                    <span className="bg-muted px-3 py-1 rounded-full">{views} ko'rishlar</span>
                    <span className="opacity-30">•</span>
                    <span>{date ? new Date(date).toLocaleDateString("uz-UZ", { month: "long", day: "numeric" }) : 'Yaqinda'}</span>
                </div>

                <div className="flex items-center gap-4 my-2 md:my-4">
                    <div className="relative group/avatar">
                        <Avatar className="h-10 w-10 md:h-12 md:w-12 border-2 border-background ring-2 ring-muted group-hover/avatar:ring-primary transition-all duration-500">
                            <AvatarImage src={author?.avatarUrl || author?.avatar_url} />
                            <AvatarFallback className="font-black text-lg">{author?.fullName?.charAt(0) || author?.full_name?.charAt(0) || "?"}</AvatarFallback>
                        </Avatar>
                        {(author?.role === 'super_admin' || author?.role === 'blogger' || author?.role === 'seller') && (
                            <div className="absolute -bottom-1 -right-1">
                                <VerifiedBadge size={16} />
                            </div>
                        )}
                    </div>
                    <span className="text-base md:text-lg font-black text-muted-foreground group-hover:text-foreground transition-colors truncate">
                        {author?.fullName || author?.full_name || author?.username || "House Mobile"}
                    </span>
                </div>

                <p className="text-sm md:text-lg text-muted-foreground line-clamp-2 md:line-clamp-3 leading-relaxed opacity-70 font-medium">
                    {data.description || data.product?.description}
                </p>

                {isProduct && data.price && (
                    <div className="mt-auto pt-4 border-t border-dashed">
                        <span className="text-2xl font-black text-primary tracking-tighter">
                            {new Intl.NumberFormat('uz-UZ').format(data.price)} so'm
                        </span>
                    </div>
                )}
            </div>
        </div>
    );
}

function UserResultCard({ user, onClick }: { user: any, onClick: () => void }) {
    return (
        <div
            onClick={onClick}
            className="flex items-center gap-6 p-5 rounded-[40px] hover:bg-muted/40 active:scale-[0.98] transition-all duration-500 cursor-pointer border-2 border-transparent hover:border-muted group"
        >
            <div className="relative">
                <Avatar className="h-20 w-20 md:h-24 md:w-24 border-4 border-background ring-4 ring-muted group-hover:ring-primary transition-all duration-500">
                    <AvatarImage src={user.avatarUrl} />
                    <AvatarFallback className="text-2xl font-black">{user.fullName?.charAt(0) || user.username?.charAt(0)}</AvatarFallback>
                </Avatar>
                {(user.role === 'super_admin' || user.role === 'blogger' || user.role === 'seller') && (
                    <div className="absolute -bottom-2 -right-2 bg-background p-1 rounded-full">
                        <VerifiedBadge size={20} />
                    </div>
                )}
            </div>
            <div className="flex-1">
                <h3 className="text-xl md:text-3xl font-black tracking-tighter mb-1">{user.username}</h3>
                <p className="text-base md:text-xl text-muted-foreground font-bold opacity-60">{user.fullName}</p>
                <div className="mt-2 flex gap-4 text-xs font-black text-muted-foreground uppercase tracking-widest">
                    <span>{user.followersCount || 0} obunachilar</span>
                    <span>•</span>
                    <span>{user.postsCount || 0} postlar</span>
                </div>
            </div>
            <Button className="rounded-2xl px-8 font-black hidden md:flex">Profilga o'tish</Button>
        </div>
    );
}
