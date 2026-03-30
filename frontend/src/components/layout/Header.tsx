import { Menu, Search, ShoppingCart, User, Bell, Settings, LogOut, PlusSquare, X, Clock } from "lucide-react";
import { NotificationPanel } from "./NotificationPanel";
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
    }, [location.pathname]);

    const handleSearch = (e?: React.FormEvent, overrideQuery?: string) => {
        if (e) e.preventDefault();
        const finalQuery = (overrideQuery || searchQuery).trim();

        setSearchOpen(false);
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
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" aria-label="Menyu" className="hidden md:flex rounded-full hover:bg-muted h-9 w-9" onClick={() => (window.innerWidth >= 1312 ? toggleCollapsed() : toggleOpen())}>
                        <Menu className="h-5 w-5" />
                    </Button>
                    <Link to="/" className="flex items-center gap-1">
                        <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent hidden md:block">House Mobile</span>
                        <span className="md:hidden text-base font-bold">House Mobile</span>
                    </Link>
                </div>

                {/* Center Section: Search — YouTube Desktop Style */}
                <div className="hidden md:flex items-center flex-1 max-w-[640px] mx-8 relative z-50">
                    <form onSubmit={handleSearch} className="flex w-full items-center" role="search">
                        <div className="relative flex-1">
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
                                className="w-full h-10 pl-4 pr-10 border border-border rounded-l-full bg-background text-sm font-normal focus:border-primary/60 focus:ring-0 focus:outline-none transition-colors placeholder:text-muted-foreground/60"
                            />
                            {searchQuery && (
                                <button type="button" aria-label="Qidiruvni tozalash" onClick={() => setSearchQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                                    <X className="h-5 w-5" />
                                </button>
                            )}
                        </div>
                        <Button type="submit" variant="secondary" className="rounded-l-none rounded-r-full h-10 px-5 border border-l-0 border-border bg-muted/60 hover:bg-muted text-foreground/70 shrink-0 transition-colors">
                            <Search className="h-5 w-5" />
                        </Button>
                    </form>

                    {/* YouTube-style suggestions dropdown */}
                    {searchOpen && (suggestions.length > 0 || !searchQuery) && (
                        <div className="absolute top-full left-0 right-12 mt-1 bg-background border border-border rounded-xl shadow-[0_4px_24px_rgba(0,0,0,0.12)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.4)] overflow-hidden py-2 z-[100] animate-in fade-in slide-in-from-top-1 duration-150">
                            {suggestions.length > 0 ? (
                                suggestions.map((suggestion, i) => (
                                    <button
                                        key={i}
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                            handleSuggestionClick(suggestion);
                                        }}
                                        className="w-full flex items-center gap-3 px-4 py-[7px] hover:bg-muted/70 transition-colors text-left group"
                                    >
                                        {!searchQuery ? (
                                            <Clock className="h-[18px] w-[18px] text-muted-foreground shrink-0" />
                                        ) : (
                                            <Search className="h-[18px] w-[18px] text-muted-foreground shrink-0" />
                                        )}
                                        <span className={cn("text-[14px] truncate", !searchQuery ? "text-primary font-semibold" : "font-semibold text-foreground")}>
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

                {/* Right Section */}
                <div className="flex items-center gap-1 md:gap-2">
                    {/* Theme toggle — desktop only */}
                    <span className="hidden md:block"><ThemeToggle /></span>
                    {/* Mobile search icon → navigates to /search page */}
                    <Button
                        variant="ghost"
                        size="icon"
                        className="md:hidden rounded-full hover:bg-muted h-9 w-9"
                        onClick={() => navigate('/search')}
                        aria-label="Qidirish"
                    >
                        <Search className="h-[18px] w-[18px]" />
                    </Button>
                    {isAuthenticated && (
                        <>
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Bildirishnomalar"
                                className="relative rounded-full hover:bg-muted transition-all hover:scale-105 h-9 w-9"
                                onClick={() => setNotificationOpen(true)}
                            >
                                <Bell className={cn("h-[18px] w-[18px] transition-all", unreadCount > 0 && "animate-pulse")} />
                                {unreadCount > 0 && (
                                    <span className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center border-2 border-background animate-bounce">
                                        {unreadCount > 9 ? "9+" : unreadCount}
                                    </span>
                                )}
                            </Button>
                            <NotificationPanel
                                open={notificationOpen}
                                onClose={() => setNotificationOpen(false)}
                            />
                        </>
                    )}
                    {isMobile && isAuthenticated && (
                        <Link to="/cart" aria-label="Savatcha">
                            <Button variant="ghost" size="icon" className="relative h-9 w-9">
                                <ShoppingCart className="h-[18px] w-[18px]" />
                                {cartCount > 0 && <span className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center border-2 border-background">{cartCount > 9 ? "9+" : cartCount}</span>}
                            </Button>
                        </Link>
                    )}
                    <Link to="/upload" className="hidden md:block">
                        <Button className="rounded-full gap-2 px-5 h-9 text-sm"><PlusSquare className="h-4 w-4" />Post</Button>
                    </Link>
                    {isAuthenticated ? (
                        <div className="hidden md:block">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" aria-label="Profil menyusi" className="rounded-full w-auto px-1 md:px-2 gap-2">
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
                    )}
                </div>
            </div>
        </header >
    );
};
