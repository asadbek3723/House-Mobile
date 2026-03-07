import { Menu, Search, ShoppingCart, User, Bell, Settings, LogOut, PlusSquare, ShieldCheck, Info, AlertTriangle, CheckCircle, X, Clock, ArrowLeft } from "lucide-react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";
import { formatDistanceToNow } from "date-fns";
import { uz } from "date-fns/locale";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { useCartStore } from "@/store/cartStore";
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "@/hooks/useDebounce";
import { VerifiedBadge } from "../ui/VerifiedBadge";
import { searchService } from "@/services/api/searchService";
import { useSidebarStore } from "@/store/sidebarStore";
import { useTranslation } from "react-i18next";

export const Header = () => {
    const { t } = useTranslation();
    const { user, isAuthenticated, logout } = useAuthStore();
    const { notifications, unreadCount, fetchNotifications, markAsRead, markAllAsRead, subscribe, isLoading: notificationsLoading } = useNotificationStore();
    const [notificationOpen, setNotificationOpen] = useState(false);
    const { toggleOpen, toggleCollapsed } = useSidebarStore();
    const { getItemCount } = useCartStore();
    const cartCount = getItemCount();
    const isMobile = useIsMobile();
    const navigate = useNavigate();
    const location = useLocation();

    // Search state
    const [searchQuery, setSearchQuery] = useState("");
    const debouncedQuery = useDebounce(searchQuery, 300);
    const [searchOpen, setSearchOpen] = useState(false);
    const [isMobileSearchActive, setIsMobileSearchActive] = useState(false);
    const [searchHistory, setSearchHistory] = useState<string[]>([]);

    // Load search history from localStorage
    useEffect(() => {
        const savedHistory = localStorage.getItem("search_history");
        if (savedHistory) {
            try {
                setSearchHistory(JSON.parse(savedHistory));
            } catch (e) {
                console.error("Failed to parse search history", e);
            }
        }
    }, []);

    // Save search history
    const addToHistory = (query: string) => {
        if (!query.trim()) return;
        const newHistory = [
            query.trim(),
            ...searchHistory.filter(h => h.toLowerCase() !== query.trim().toLowerCase())
        ].slice(0, 10);
        setSearchHistory(newHistory);
        localStorage.setItem("search_history", JSON.stringify(newHistory));
    };

    const isReelsPage = location.pathname === "/reels";
    const isProductsPage = location.pathname === "/products" || location.pathname.startsWith("/product/");
    const searchContext = isReelsPage ? 'reels' : isProductsPage ? 'products' : 'users';

    const { data: serverSuggestions = [] } = useQuery({
        queryKey: ["search-suggestions", debouncedQuery],
        queryFn: () => searchService.searchSuggestions(debouncedQuery),
        enabled: debouncedQuery.trim().length >= 1 && searchOpen,
        staleTime: 1000 * 60 * 5,
    });

    const suggestions = useMemo(() => {
        if (!searchQuery.trim()) {
            return searchHistory.slice(0, 10);
        }

        // Smart matching: 
        // 1. History matches starting with query
        // 2. Server suggestions
        // 3. Fallback to any history matches
        const historyMatches = searchHistory.filter(h => h.toLowerCase().startsWith(searchQuery.toLowerCase()));
        const combined = Array.from(new Set([...historyMatches, ...serverSuggestions]));

        // If we still need more, add other history matches that contain but don't start with query
        if (combined.length < 10) {
            const moreHistory = searchHistory.filter(h =>
                h.toLowerCase().includes(searchQuery.toLowerCase()) &&
                !h.toLowerCase().startsWith(searchQuery.toLowerCase())
            );
            combined.push(...moreHistory);
        }

        return Array.from(new Set(combined)).slice(0, 10);
    }, [searchQuery, serverSuggestions, searchHistory]);

    useEffect(() => {
        if (isAuthenticated) {
            fetchNotifications();
            const unsubscribe = subscribe();
            return () => unsubscribe();
        }
    }, [isAuthenticated]);

    useEffect(() => {
        setSearchOpen(false);
        setIsMobileSearchActive(false);
    }, [location.pathname]);

    const handleSearch = (e?: React.FormEvent, overrideQuery?: string) => {
        if (e) e.preventDefault();
        const finalQuery = (overrideQuery || searchQuery).trim();

        setSearchOpen(false);
        setIsMobileSearchActive(false);
        if (!finalQuery) return;

        addToHistory(finalQuery);
        navigate(`/search?q=${encodeURIComponent(finalQuery)}&type=all`);
    };

    const handleSuggestionClick = (suggestion: string) => {
        setSearchQuery(suggestion);
        handleSearch(undefined, suggestion);
    };

    const getSearchPlaceholder = () => {
        switch (searchContext) {
            case 'reels': return t("search_placeholder_reels");
            case 'products': return t("search_placeholder_products");
            default: return t("search_placeholder_global");
        }
    };

    return (
        <header className="fixed top-0 left-0 right-0 z-50 bg-background border-b border-border">
            <div className="flex items-center justify-between h-14 px-3 md:px-4">

                {/* Left Section */}
                {!isMobileSearchActive && (
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="icon" className="hidden md:flex rounded-full hover:bg-muted h-9 w-9" onClick={() => (window.innerWidth >= 1312 ? toggleCollapsed() : toggleOpen())}>
                            <Menu className="h-5 w-5" />
                        </Button>
                        <Link to="/" className="flex items-center gap-1">
                            <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent hidden md:block">House Mobile</span>
                            <span className="md:hidden text-base font-bold">House Mobile</span>
                        </Link>
                    </div>
                )}

                {/* Center Section: Search */}
                <div className="hidden md:flex items-center flex-1 max-w-2xl mx-8 relative z-50">
                    <form onSubmit={handleSearch} className="flex w-full items-center relative" role="search">
                        <div className="relative group/input flex-1">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-muted-foreground group-focus-within/input:text-primary transition-colors" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    setSearchOpen(true);
                                }}
                                onFocus={() => setSearchOpen(true)}
                                onBlur={() => setTimeout(() => setSearchOpen(false), 200)}
                                placeholder={getSearchPlaceholder()}
                                className="w-full bg-muted/40 border border-border/40 focus:border-primary/40 focus:ring-0 focus:outline-none focus:bg-background h-10 pl-11 pr-10 rounded-l-full font-medium text-sm transition-all shadow-input-inner"
                            />
                            {searchQuery && (
                                <button type="button" onClick={() => setSearchQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                        <Button type="submit" className="rounded-l-none rounded-r-full bg-secondary hover:bg-secondary/80 text-secondary-foreground border border-l-0 px-5 h-10 border-border/40 shrink-0">
                            <Search className="h-4 w-4" />
                        </Button>
                    </form>

                    {searchOpen && (suggestions.length > 0 || !searchQuery) && (
                        <div className="absolute top-full left-0 right-0 mt-1 bg-background border border-border rounded-2xl shadow-2xl overflow-hidden py-2 z-[100] animate-in fade-in slide-in-from-top-2 duration-200">
                            {suggestions.length > 0 ? (
                                suggestions.map((suggestion, i) => (
                                    <button
                                        key={i}
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                            handleSuggestionClick(suggestion);
                                        }}
                                        className="w-full flex items-center gap-3 px-4 py-2 hover:bg-muted transition-colors text-left group"
                                    >
                                        {!searchQuery ? (
                                            <Clock className="h-4 w-4 text-muted-foreground group-hover:text-foreground shrink-0" />
                                        ) : (
                                            <Search className="h-4 w-4 text-muted-foreground group-hover:text-foreground shrink-0" />
                                        )}
                                        <span className={cn("text-sm truncate", !searchQuery ? "text-primary/90 font-bold" : "font-bold text-foreground")}>
                                            {suggestion}
                                        </span>
                                    </button>
                                ))
                            ) : (
                                searchQuery && (
                                    <div className="px-4 py-3 text-sm text-muted-foreground italic">Takliflar mavjud emas</div>
                                )
                            )}
                        </div>
                    )}
                </div>

                {/* Mobile Search Input Overlay */}
                {isMobile && isMobileSearchActive && (
                    <div className="flex flex-1 items-center gap-2 animate-in slide-in-from-right-4 duration-200">
                        <Button variant="ghost" size="icon" onClick={() => setIsMobileSearchActive(false)} className="rounded-full h-9 w-9 shrink-0">
                            <ArrowLeft className="h-5 w-5" />
                        </Button>
                        <div className="relative flex-1">
                            <form onSubmit={handleSearch} className="relative">
                                <input
                                    autoFocus
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => {
                                        setSearchQuery(e.target.value);
                                        setSearchOpen(true);
                                    }}
                                    onFocus={() => setSearchOpen(true)}
                                    // Removed onBlur to prevent flickering on mobile
                                    placeholder={getSearchPlaceholder()}
                                    className="w-full bg-muted/50 border-none focus:ring-0 focus:outline-none h-10 pl-4 pr-10 rounded-full font-medium text-sm transition-all"
                                />
                                {searchQuery && (
                                    <button type="button" onClick={() => setSearchQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                                        <X className="h-4 w-4" />
                                    </button>
                                )}
                            </form>

                            {/* Mobile Suggestions Overlay */}
                            {searchOpen && (suggestions.length > 0 || !searchQuery) && (
                                <div className="fixed top-14 left-0 right-0 bottom-0 bg-background z-[110] overflow-y-auto pt-2 animate-in fade-in duration-200">
                                    {suggestions.length > 0 ? (
                                        suggestions.map((suggestion, i) => (
                                            <button
                                                key={i}
                                                onClick={() => handleSuggestionClick(suggestion)}
                                                className="w-full flex items-center gap-4 px-5 py-4 hover:bg-muted active:bg-muted border-b border-border/10 transition-colors text-left group"
                                            >
                                                {!searchQuery ? (
                                                    <Clock className="h-4 w-4 text-muted-foreground group-hover:text-foreground shrink-0" />
                                                ) : (
                                                    <Search className="h-4 w-4 text-muted-foreground group-hover:text-foreground shrink-0" />
                                                )}
                                                <span className={cn("text-sm truncate", !searchQuery ? "text-primary/90 font-bold" : "font-bold text-foreground")}>
                                                    {suggestion}
                                                </span>
                                            </button>
                                        ))
                                    ) : (
                                        searchQuery && (
                                            <div className="px-5 py-6 text-sm text-muted-foreground italic text-center">Takliflar mavjud emas</div>
                                        )
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Right Section */}
                <div className="flex items-center gap-1 md:gap-2">
                    {isMobile && !isMobileSearchActive && (
                        <Button variant="ghost" size="icon" onClick={() => setIsMobileSearchActive(true)} className="rounded-full h-9 w-9">
                            <Search className="h-[18px] w-[18px]" />
                        </Button>
                    )}
                    {!isMobileSearchActive && <ThemeToggle />}
                    {isAuthenticated && !isMobileSearchActive && (
                        <DropdownMenu open={notificationOpen} onOpenChange={setNotificationOpen}>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="relative rounded-full hover:bg-muted transition-all hover:scale-105 h-9 w-9">
                                    <Bell className={cn("h-[18px] w-[18px] transition-all", unreadCount > 0 && "animate-pulse")} />
                                    {unreadCount > 0 && (
                                        <span className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center border-2 border-background animate-bounce">{unreadCount > 9 ? "9+" : unreadCount}</span>
                                    )}
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-80 md:w-96 max-h-[500px] overflow-y-auto p-0 bg-background border shadow-xl rounded-xl">
                                <div className="sticky top-0 bg-background border-b p-4 z-10 backdrop-blur-sm">
                                    <div className="flex items-center justify-between">
                                        <DropdownMenuLabel className="text-lg font-black text-foreground px-0">Bildirishnomalar</DropdownMenuLabel>
                                        {unreadCount > 0 && (
                                            <Button variant="ghost" size="sm" onClick={async (e) => { e.stopPropagation(); await markAllAsRead(); }} className="text-xs font-bold h-7 px-2 text-primary hover:text-primary/80">Barchasini o'qildi deb belgilash</Button>
                                        )}
                                    </div>
                                </div>
                                <div className="divide-y divide-border">
                                    {notificationsLoading ? (
                                        <div className="p-8 flex flex-col items-center gap-3">
                                            <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                                            <p className="text-sm text-muted-foreground font-medium">Yuklanmoqda...</p>
                                        </div>
                                    ) : notifications.length === 0 ? (
                                        <div className="p-12 flex flex-col items-center gap-3 text-center">
                                            <Bell className="h-12 w-12 text-muted-foreground/30" />
                                            <p className="text-sm font-bold text-muted-foreground">Bildirishnomalar yo'q</p>
                                        </div>
                                    ) : (
                                        notifications.map((n) => (
                                            <DropdownMenuItem key={n.id} onClick={() => !n.read_by?.includes(user?.id || '') && markAsRead(n.id)} className={cn("p-4 cursor-pointer rounded-none border-l-4 border-transparent", !n.read_by?.includes(user?.id || '') && "bg-muted/50 border-l-primary")}>
                                                <div className="flex items-start gap-3 w-full">
                                                    <div className="h-10 w-10 shrink-0 rounded-full flex items-center justify-center border-2 bg-muted/20"><Info className="h-5 w-5" /></div>
                                                    <div className="flex-1 min-w-0">
                                                        <h5 className="text-sm font-black leading-tight truncate">{n.title}</h5>
                                                        <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{n.message}</p>
                                                        <span className="text-[10px] font-bold text-muted-foreground/60 mt-1 block">{formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: uz })}</span>
                                                    </div>
                                                </div>
                                            </DropdownMenuItem>
                                        ))
                                    )}
                                </div>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                    {isMobile && isAuthenticated && !isMobileSearchActive && (
                        <Link to="/cart">
                            <Button variant="ghost" size="icon" className="relative h-9 w-9">
                                <ShoppingCart className="h-[18px] w-[18px]" />
                                {cartCount > 0 && <span className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center border-2 border-background">{cartCount > 9 ? "9+" : cartCount}</span>}
                            </Button>
                        </Link>
                    )}
                    <Link to="/upload" className="hidden md:block">
                        <Button className="rounded-full gap-2 px-5 h-9 text-sm"><PlusSquare className="h-4 w-4" />Post</Button>
                    </Link>
                    {!isMobileSearchActive && (
                        isAuthenticated ? (
                            <div className="hidden md:block">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="rounded-full w-auto px-1 md:px-2 gap-2">
                                            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20 overflow-hidden shrink-0">
                                                {user?.avatarUrl ? <img src={user.avatarUrl} className="h-full w-full object-cover" /> : <User className="h-5 w-5" />}
                                            </div>
                                            {(user?.role === 'super_admin' || user?.role === 'blogger' || user?.role === 'seller') && <VerifiedBadge size={14} />}
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-56">
                                        <DropdownMenuLabel>Profil</DropdownMenuLabel>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem asChild><Link to="/profile"><User className="mr-2 h-4 w-4" />Profil</Link></DropdownMenuItem>
                                        <DropdownMenuItem asChild><Link to="/settings"><Settings className="mr-2 h-4 w-4" />Sozlamalar</Link></DropdownMenuItem>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem onClick={logout} className="text-destructive"><LogOut className="mr-2 h-4 w-4" />Chiqish</DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        ) : (
                            <Link to="/auth"><Button variant="ghost" size="icon" className="rounded-full w-auto px-2 md:px-4 gap-2 font-bold"><User className="h-5 w-5" /><span className="hidden md:inline">Kirish</span></Button></Link>
                        )
                    )}
                </div>
            </div>
        </header >
    );
};
