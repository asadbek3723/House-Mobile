import { Menu, Search, ShoppingCart, User, Bell, Settings, LogOut, PlusSquare, ShieldCheck, Info, AlertTriangle, CheckCircle, X } from "lucide-react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/hooks/useCurrency";
import { useIsMobile } from "@/hooks/use-mobile";
import { useCartStore } from "@/store/cartStore";
import { socialService } from "@/services/api/social";
import { productService } from "@/services/api/products";
import { postService } from "@/services/api/posts";
import { useQuery } from "@tanstack/react-query";
import { VerifiedBadge } from "../ui/VerifiedBadge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Product } from "@/types/product";
import { PublicPost } from "@/services/api/posts";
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
    const { formatPrice } = useCurrency();
    const [searchQuery, setSearchQuery] = useState("");
    const [searchOpen, setSearchOpen] = useState(false);
    const [activeSearchFilter, setActiveSearchFilter] = useState("all");
    const navigate = useNavigate();
    const location = useLocation();

    // Determine search context based on route
    const isReelsPage = location.pathname === "/reels";
    const isProductsPage = location.pathname === "/products" || location.pathname.startsWith("/product/");

    // Default context is 'users' (Global/Home)
    const searchContext = isReelsPage ? 'reels' : isProductsPage ? 'products' : 'users';

    const { data: serverSuggestions = [] } = useQuery({
        queryKey: ["search-suggestions", searchQuery],
        queryFn: () => searchService.searchSuggestions(searchQuery),
        enabled: searchQuery.trim().length >= 2 && searchOpen,
        staleTime: 1000 * 60 * 5, // 5 minutes cache
    });

    const suggestions = useMemo(() => {
        const local = searchService.getAutocompleteSuggestions(searchQuery, []); // History is empty for now
        const combined = Array.from(new Set([...local, ...serverSuggestions]));
        return combined.slice(0, 10);
    }, [searchQuery, serverSuggestions]);

    useEffect(() => {
        if (isAuthenticated) {
            fetchNotifications();
            const unsubscribe = subscribe();
            return () => unsubscribe();
        }
    }, [isAuthenticated]);

    // Clear search when navigating to a different page
    useEffect(() => {
        setSearchOpen(false);
    }, [location.pathname]);

    const handleSearch = (e?: React.FormEvent, overrideQuery?: string) => {
        if (e) e.preventDefault();
        const finalQuery = (overrideQuery || searchQuery).trim();

        setSearchOpen(false);
        if (!finalQuery) return;

        // Har doim global qidiruv sahifasiga o'tamiz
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
            <div className="flex items-center justify-between h-16 px-4 md:px-6">

                {/* Left Section: Menu & Logo */}
                <div className="flex items-center gap-4">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="hidden md:flex rounded-full hover:bg-muted"
                        onClick={() => {
                            if (window.innerWidth >= 1312) {
                                toggleCollapsed();
                            } else {
                                toggleOpen();
                            }
                        }}
                        aria-label={t("sidebar_toggle")}
                        aria-expanded={!useSidebarStore.getState().isCollapsed}
                    >
                        <Menu className="h-6 w-6" />
                    </Button>
                    <Link to="/" className="flex items-center gap-1">
                        <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent hidden md:block">
                            House Mobile
                        </span>
                        <span className="md:hidden text-lg font-bold">House Mobile</span>
                    </Link>
                </div>

                {/* Center Section: Search */}
                <div className="hidden md:flex items-center flex-1 max-w-2xl mx-8 relative z-50">
                    <form onSubmit={(e) => handleSearch(e)} className="flex w-full items-center relative" role="search">
                        <div className="relative w-full">
                            <Input
                                type="search"
                                placeholder={getSearchPlaceholder()}
                                value={searchQuery}
                                onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    setSearchOpen(true);
                                }}
                                onFocus={() => setSearchOpen(true)}
                                onBlur={() => setTimeout(() => setSearchOpen(false), 200)}
                                className="w-full rounded-l-full rounded-r-none border-r-0 focus-visible:ring-0 pl-10 bg-muted/40 focus:bg-background transition-all h-10 font-medium"
                            />
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                        <Button
                            type="submit"
                            className="rounded-l-none rounded-r-full bg-secondary hover:bg-secondary/80 text-secondary-foreground border border-l-0 px-6 h-10 shrink-0"
                        >
                            <Search className="h-5 w-5" />
                        </Button>
                    </form>

                    {/* YouTube Style Search Suggestions Dropdown */}
                    {searchOpen && searchQuery.trim().length > 0 && (
                        <div className="absolute top-full left-0 right-0 mt-1 bg-background border border-border rounded-2xl shadow-2xl overflow-hidden py-2 z-[100] animate-in fade-in slide-in-from-top-2 duration-200">
                            {suggestions.length > 0 ? (
                                suggestions.map((suggestion: string, i: number) => (
                                    <button
                                        key={i}
                                        onClick={() => handleSuggestionClick(suggestion)}
                                        className="w-full flex items-center gap-3 px-4 py-2 hover:bg-muted transition-colors text-left group"
                                    >
                                        <Search className="h-4 w-4 text-muted-foreground group-hover:text-foreground shrink-0" />
                                        <span className="text-sm font-bold truncate">{suggestion}</span>
                                    </button>
                                ))
                            ) : (
                                <div className="px-4 py-3 text-sm text-muted-foreground italic">
                                    Takliflar mavjud emas
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Right Section: Actions */}
                <div className="flex items-center gap-1 md:gap-2">
                    {/* Mobile Search Icon - REMOVED AS REQUESTED */}

                    <ThemeToggle />

                    {/* Notifications Bell Icon */}
                    {isAuthenticated && (
                        <DropdownMenu open={notificationOpen} onOpenChange={setNotificationOpen}>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="relative rounded-full hover:bg-muted transition-all hover:scale-105"
                                >
                                    <Bell className={cn(
                                        "h-5 w-5 transition-all",
                                        unreadCount > 0 && "animate-pulse"
                                    )} />
                                    {unreadCount > 0 && (
                                        <span className="absolute -top-1 -right-1 h-5 w-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-background animate-bounce">
                                            {unreadCount > 9 ? "9+" : unreadCount}
                                        </span>
                                    )}
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="end"
                                className="w-80 md:w-96 max-h-[500px] overflow-y-auto p-0 bg-background border shadow-xl rounded-xl"
                            >
                                <div className="sticky top-0 bg-background border-b p-4 z-10 backdrop-blur-sm">
                                    <div className="flex items-center justify-between">
                                        <DropdownMenuLabel className="text-lg font-black text-foreground px-0">
                                            Bildirishnomalar
                                        </DropdownMenuLabel>
                                        {unreadCount > 0 && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={async (e) => {
                                                    e.stopPropagation();
                                                    await markAllAsRead();
                                                }}
                                                className="text-xs font-bold h-7 px-2 text-primary hover:text-primary/80"
                                            >
                                                Barchasini o'qildi deb belgilash
                                            </Button>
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
                                            <p className="text-xs text-muted-foreground/70">Yangi xabarlar shu yerda ko'rinadi</p>
                                        </div>
                                    ) : (
                                        notifications.map((notification) => {
                                            const isUnread = !notification.read_by?.includes(user?.id || '');
                                            const getTypeIcon = () => {
                                                switch (notification.type) {
                                                    case 'success': return <CheckCircle className="h-5 w-5 text-green-500" />;
                                                    case 'warning': return <AlertTriangle className="h-5 w-5 text-amber-500" />;
                                                    case 'error': return <X className="h-5 w-5 text-red-500" />;
                                                    default: return <Info className="h-5 w-5 text-blue-500" />;
                                                }
                                            };
                                            const getTypeStyles = () => {
                                                switch (notification.type) {
                                                    case 'success': return "bg-green-50 dark:bg-green-950/20 text-green-500 border-green-100 dark:border-green-900";
                                                    case 'warning': return "bg-amber-50 dark:bg-amber-950/20 text-amber-500 border-amber-100 dark:border-amber-900";
                                                    case 'error': return "bg-red-50 dark:bg-red-950/20 text-red-500 border-red-100 dark:border-red-900";
                                                    default: return "bg-blue-50 dark:bg-blue-950/20 text-blue-500 border-blue-100 dark:border-blue-900";
                                                }
                                            };

                                            return (
                                                <DropdownMenuItem
                                                    key={notification.id}
                                                    onClick={async () => {
                                                        if (isUnread) {
                                                            await markAsRead(notification.id);
                                                        }
                                                    }}
                                                    className={cn(
                                                        "p-4 cursor-pointer rounded-none border-l-4 border-transparent transition-all",
                                                        isUnread && "bg-muted/50 border-l-primary",
                                                        "hover:bg-muted focus:bg-muted"
                                                    )}
                                                >
                                                    <div className="flex items-start gap-3 w-full">
                                                        <div className={cn(
                                                            "h-10 w-10 shrink-0 rounded-full flex items-center justify-center border-2 shadow-sm",
                                                            getTypeStyles()
                                                        )}>
                                                            {getTypeIcon()}
                                                        </div>
                                                        <div className="flex-1 min-w-0 space-y-1">
                                                            <div className="flex items-start justify-between gap-2">
                                                                <h5 className="text-sm font-black text-foreground leading-tight">
                                                                    {notification.title}
                                                                </h5>
                                                                {isUnread && (
                                                                    <div className="h-2 w-2 rounded-full bg-primary shrink-0 mt-1" />
                                                                )}
                                                            </div>
                                                            <p className="text-xs font-medium text-muted-foreground leading-relaxed line-clamp-2">
                                                                {notification.message}
                                                            </p>
                                                            <span className="text-[10px] font-bold text-muted-foreground/70">
                                                                {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true, locale: uz })}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </DropdownMenuItem>
                                            );
                                        })
                                    )}
                                </div>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}

                    {/* Mobile Cart Icon */}
                    {isMobile && isAuthenticated && (
                        <Link to="/cart">
                            <Button variant="ghost" size="icon" className="relative">
                                <ShoppingCart className="h-5 w-5" />
                                {cartCount > 0 && (
                                    <span className="absolute -top-1 -right-1 h-5 w-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-background">
                                        {cartCount > 9 ? "9+" : cartCount}
                                    </span>
                                )}
                            </Button>
                        </Link>
                    )}

                    <Link to="/upload" className="hidden md:block">
                        <Button className="rounded-full gap-2 px-6">
                            <PlusSquare className="h-4 w-4" />
                            Post
                        </Button>
                    </Link>


                    {isAuthenticated ? (
                        <div className="hidden md:block">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="rounded-full text-primary font-medium w-auto px-1 md:px-2 gap-2">
                                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20 overflow-hidden shrink-0">
                                            {user?.avatarUrl ? (
                                                <img src={user.avatarUrl} className="h-full w-full object-cover" alt="avatar" />
                                            ) : (
                                                <User className="h-5 w-5 text-primary" />
                                            )}
                                        </div>
                                        {(user?.role === 'super_admin' || user?.role === 'blogger' || user?.role === 'seller') && (
                                            <VerifiedBadge size={14} className="shrink-0" />
                                        )}
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-56">
                                    <DropdownMenuLabel className="text-zinc-900 dark:text-white">Profil</DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    {user?.role === 'super_admin' && (
                                        <>
                                            <Link to="/admin">
                                                <DropdownMenuItem className="cursor-pointer font-bold text-primary">
                                                    <ShieldCheck className="mr-2 h-4 w-4" />
                                                    Admin Panel
                                                </DropdownMenuItem>
                                            </Link>
                                            <DropdownMenuSeparator />
                                        </>
                                    )}
                                    <DropdownMenuItem asChild>
                                        <Link to="/profile" className="flex items-center">
                                            <User className="mr-2 h-4 w-4" />
                                            <span>Profil</span>
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem asChild>
                                        <Link to="/settings" className="flex items-center">
                                            <Settings className="mr-2 h-4 w-4" />
                                            <span>Sozlamalar</span>
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem onClick={logout} className="text-destructive focus:text-destructive">
                                        <LogOut className="mr-2 h-4 w-4" />
                                        <span>Chiqish</span>
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    ) : (
                        <Link to="/auth">
                            <Button variant="ghost" size="icon" className="rounded-full text-blue-600 font-medium w-auto px-2 md:px-4 gap-2">
                                <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center">
                                    <User className="h-5 w-5 text-blue-600" />
                                </div>
                                <span className="hidden md:inline">Kirish</span>
                            </Button>
                        </Link>
                    )}
                </div>
            </div>
        </header>
    );
};
