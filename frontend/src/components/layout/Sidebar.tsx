import {
    Home,
    ShoppingBag,
    Heart,
    ShoppingCart,
    Film,
    X,
    History,
    Clock,
    ChevronRight,
    Settings,
    LayoutDashboard,
    User,
    Gift,
    Sparkles,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/store/cartStore";
import { useSidebarStore } from "@/store/sidebarStore";
import { useAuthStore } from "@/store/authStore";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { socialService } from "@/services/api/social";
import { useTranslation } from "react-i18next";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

import { storiesService } from "@/services/api/stories";
import { useStoryStore } from "@/store/storyStore";

const mainItems = (t: any) => [
    { icon: Home, label: t("nav_home"), path: "/" },
    { icon: Film, label: t("nav_reels"), path: "/reels" },
    { icon: ShoppingBag, label: t("nav_products"), path: "/products" },
    { icon: Gift, label: t("nav_referral"), path: "/referral" },
];

const libraryItems = (t: any) => [
    { icon: ShoppingBag, label: t("nav_orders"), path: "/my-orders" },
    { icon: User, label: t("nav_profile"), path: "/profile" },
    { icon: History, label: t("nav_history"), path: "/history" },
    { icon: Clock, label: t("nav_watch_later"), path: "/watch-later" },
    { icon: Heart, label: t("nav_favorites"), path: "/favorites" },
    { icon: ShoppingCart, label: t("nav_cart"), path: "/cart" },
    { icon: Settings, label: t("nav_settings"), path: "/settings" },
];

export const Sidebar = () => {
    const { t } = useTranslation();
    const location = useLocation();
    const { getItemCount } = useCartStore();
    const { isOpen, isCollapsed, setOpen } = useSidebarStore();
    const { user } = useAuthStore();
    const { openStories } = useStoryStore();
    const itemCount = getItemCount();

    const isBlogger = user?.role === 'blogger';
    const isSellerOrAdmin = user?.role === 'seller' || user?.role === 'super_admin';
    const isSeller = isBlogger || isSellerOrAdmin; // backward compat for mini sidebar

    const bloggerItems = isBlogger ? [
        { icon: Sparkles, label: "Blogger Panel", path: "/blogger" }
    ] : [];
    const sellerItems = isSellerOrAdmin ? [
        { icon: LayoutDashboard, label: t("nav_seller_dashboard"), path: "/seller/dashboard" }
    ] : [];

    // Fetch followed profiles
    const { data: following = [] } = useQuery({
        queryKey: ["following-profiles", user?.id],
        queryFn: () => socialService.getFollowedProfiles(),
        staleTime: 1000 * 60 * 5,
        enabled: !!user?.id,
    });

    // Fetch story groups for filtering
    const { data: storyGroups = [] } = useQuery({
        queryKey: ["story-groups-sidebar", user?.id],
        queryFn: async () => {
            const storiesMap = await storiesService.getStoriesGroupedByUser();
            const groups: any[] = [];
            storiesMap.forEach((stories, userId) => {
                if (stories.length > 0) {
                    const firstStory = stories[0];
                    groups.push({
                        userId,
                        userName: firstStory.user?.full_name || 'User',
                        userAvatar: firstStory.user?.avatar_url || '',
                        stories,
                        hasUnviewed: stories.some(s => !s.is_viewed)
                    });
                }
            });
            return groups;
        },
        staleTime: 1000 * 60 * 2,
        enabled: !!user?.id,
    });

    // Filter following to only those who have active stories
    const followingWithStories = storyGroups.filter(group =>
        following.some(f => f.id === group.userId)
    );

    // Close drawer on navigation
    useEffect(() => {
        setOpen(false);
    }, [location.pathname, setOpen]);

    const NavItem = ({ item, collapsed }: { item: any, collapsed: boolean }) => {
        const isActive = location.pathname === item.path;
        return (
            <Link to={item.path} className="block">
                <Button
                    variant="ghost"
                    className={cn(
                        "w-full transition-all duration-200",
                        collapsed
                            ? "h-[72px] w-full mx-0 justify-center items-center p-0 rounded-none hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            : "justify-start gap-3 h-11 text-[14px] font-medium px-4 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800",
                        isActive && (collapsed ? "text-primary bg-zinc-100 dark:bg-zinc-800/50" : "bg-zinc-100 dark:bg-zinc-800 font-bold")
                    )}
                >
                    <item.icon
                        className={cn(
                            "shrink-0",
                            collapsed ? "!h-[22px] !w-[22px]" : "!h-[22px] !w-[22px]",
                            isActive && !collapsed && "text-primary"
                        )}
                        strokeWidth={2}
                    />
                    {!collapsed && (
                        <>
                            <span className="flex-1 text-left truncate">
                                {item.label}
                            </span>
                            {item.label === t("nav_cart") && itemCount > 0 && (
                                <span className="bg-primary text-primary-foreground text-[10px] font-bold h-4 w-4 rounded-full flex items-center justify-center">
                                    {itemCount}
                                </span>
                            )}
                        </>
                    )}
                </Button>
            </Link>
        );
    };

    const SectionHeader = ({ title, link, stories }: { title: string, link?: string, stories?: boolean }) => (
        <div className="px-3 pt-4 pb-1 group cursor-pointer">
            <div className="flex items-center justify-start gap-2 px-3 py-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors">
                <span className={cn(
                    "font-bold text-zinc-500/80 dark:text-zinc-400 uppercase tracking-wider",
                    stories ? "text-[14px]" : "text-[16px]"
                )}>{title}</span>
                {link && <ChevronRight className="h-4 w-4 text-zinc-500 opacity-0 group-hover:opacity-100 transition-opacity" />}
            </div>
        </div>
    );

    const renderFullContent = () => (
        <div className="flex flex-col gap-1 pb-4">
            {/* Main Menu */}
            <SectionHeader title={t("nav_pages")} />
            <div className="px-3 space-y-1">
                {mainItems(t).map(item => <NavItem key={item.path} item={item} collapsed={false} />)}
            </div>

            {isBlogger && (
                <>
                    <div className="h-px bg-zinc-200 dark:bg-zinc-800 my-3 mx-3" />
                    <div className="px-3 space-y-1">
                        {bloggerItems.map(item => <NavItem key={item.path} item={item} collapsed={false} />)}
                    </div>
                </>
            )}

            {isSellerOrAdmin && (
                <>
                    <div className="h-px bg-zinc-200 dark:bg-zinc-800 my-3 mx-3" />
                    <div className="px-3 space-y-1">
                        {sellerItems.map(item => <NavItem key={item.path} item={item} collapsed={false} />)}
                    </div>
                </>
            )}

            <div className="h-px bg-zinc-200 dark:bg-zinc-800 my-3 mx-3" />

            {/* Stories / "Hikoyalar" */}
            <SectionHeader title={t("nav_stories")} link="/stories" stories />
            <div className="px-3 space-y-1">
                {/* My Story Item */}
                <Button
                    variant="ghost"
                    onClick={() => {
                        const myGroupIndex = storyGroups.findIndex(g => g.userId === user?.id);
                        if (myGroupIndex !== -1) {
                            openStories(storyGroups, myGroupIndex);
                        } else {
                            // Open Creator
                            useStoryStore.getState().openCreator();
                        }
                    }}
                    className="w-full justify-start gap-4 h-12 text-[14px] font-medium px-3 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                    <div className="relative shrink-0">
                        {storyGroups.some(g => g.userId === user?.id) ? (
                            <div className="rounded-full p-[2px] bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-500">
                                <Avatar size="sm" className="h-[32px] w-[32px] border-background border-2">
                                    <AvatarImage src={user?.avatarUrl} />
                                    <AvatarFallback>{user?.name?.charAt(0)}</AvatarFallback>
                                </Avatar>
                            </div>
                        ) : (
                            <div className="relative">
                                <Avatar size="sm" className="h-[36px] w-[36px]">
                                    <AvatarImage src={user?.avatarUrl} />
                                    <AvatarFallback>{user?.name?.charAt(0)}</AvatarFallback>
                                </Avatar>
                                <div className="absolute -bottom-1 -right-1 bg-blue-500 border-2 border-background rounded-full w-5 h-5 flex items-center justify-center">
                                    <span className="text-[12px] text-white font-bold leading-none">+</span>
                                </div>
                            </div>
                        )}
                    </div>
                    <span className="flex-1 text-left truncate">{t("nav_your_story")}</span>
                </Button>

                {followingWithStories.filter(g => g.userId !== user?.id).slice(0, 10).map((group, idx) => (
                    <Button
                        key={group.userId}
                        variant="ghost"
                        onClick={() => openStories(followingWithStories, idx)}
                        className="w-full justify-start gap-4 h-12 text-[14px] font-medium px-3 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                        <div className={cn(
                            "relative rounded-full p-[1.5px] shrink-0",
                            group.hasUnviewed
                                ? "bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-500"
                                : "bg-muted"
                        )}>
                            <Avatar size="sm" className="h-[32px] w-[32px] border-background border">
                                <AvatarImage src={group.userAvatar} />
                                <AvatarFallback>{group.userName?.charAt(0)}</AvatarFallback>
                            </Avatar>
                        </div>
                        <span className="flex-1 text-left truncate">{group.userName}</span>
                        {group.hasUnviewed && (
                            <div className="w-1.5 h-1.5 rounded-full bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.6)]" />
                        )}
                    </Button>
                ))}
                {followingWithStories.length === 0 && (
                    <p className="px-6 py-2 text-xs text-muted-foreground italic">{t("nav_no_stories")}</p>
                )}
            </div>

            <div className="h-px bg-zinc-200 dark:bg-zinc-800 my-3 mx-3" />

            {/* Library / "Siz" - Moved to bottom */}
            <SectionHeader title={t("nav_you")} link="/library" />
            <div className="px-3 space-y-1">
                {libraryItems(t).map(item => <NavItem key={item.path} item={item} collapsed={false} />)}
            </div>

            <div className="h-px bg-zinc-200 dark:bg-zinc-800 my-3 mx-3" />

            {/* Footer */}
            <div className="px-6 py-4 space-y-4">
                <div className="flex flex-wrap gap-x-2 gap-y-1 text-[12px] font-medium text-zinc-500">
                    <Link to="/about" className="hover:text-zinc-900 dark:hover:text-white">{t("nav_about")}</Link>
                    <Link to="/press" className="hover:text-zinc-900 dark:hover:text-white">{t("nav_press")}</Link>
                    <Link to="/copyright" className="hover:text-zinc-900 dark:hover:text-white">{t("nav_copyright")}</Link>
                    <Link to="/contact" className="hover:text-zinc-900 dark:hover:text-white">{t("nav_contact")}</Link>
                    <Link to="/bloggers" className="hover:text-zinc-900 dark:hover:text-white">{t("nav_bloggers")}</Link>
                    <Link to="/advertising" className="hover:text-zinc-900 dark:hover:text-white">{t("nav_advertising")}</Link>
                </div>
                <p className="text-[12px] text-zinc-400 font-bold">© 2024 House Mobile</p>
            </div>
        </div>
    );

    const renderMiniContent = () => (
        <div className="px-1 py-2 space-y-0">
            {mainItems(t).map(item => <NavItem key={item.path} item={item} collapsed={true} />)}
            {isBlogger && bloggerItems.map(item => <NavItem key={item.path} item={item} collapsed={true} />)}
            {isSellerOrAdmin && sellerItems.map(item => <NavItem key={item.path} item={item} collapsed={true} />)}
            <NavItem item={{ icon: ShoppingBag, label: t("nav_orders"), path: "/my-orders" }} collapsed={true} />
            <NavItem item={{ icon: User, label: t("nav_profile"), path: "/profile" }} collapsed={true} />
            <NavItem item={{ icon: ShoppingCart, label: t("nav_cart"), path: "/cart" }} collapsed={true} />
        </div>
    );

    return (
        <>
            {/* 1. Desktop Mini Sidebar */}
            <aside className={cn(
                "hidden md:flex flex-col fixed top-16 left-0 bg-background h-[calc(100vh-64px)] z-30 transition-all duration-300 overflow-hidden",
                isCollapsed ? "w-[72px]" : "w-64 border-r border-border"
            )}>
                <div className={cn(
                    "flex-1 overflow-x-hidden hover-scrollbar",
                    isCollapsed ? "overflow-y-hidden flex flex-col justify-between py-4" : "overflow-y-auto"
                )}>
                    {isCollapsed ? renderMiniContent() : renderFullContent()}
                </div>
            </aside>

            {/* 2. Full Overlay Sidebar (Drawer) */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-[100] animate-in fade-in duration-300"
                    onClick={() => setOpen(false)}
                />
            )}

            <aside className={cn(
                "fixed top-0 left-0 h-full w-64 bg-background z-[110] shadow-2xl transition-transform duration-300 ease-in-out flex flex-col",
                isOpen ? "translate-x-0" : "-translate-x-full"
            )}>
                <div className="h-16 flex items-center px-4 gap-4">
                    <Button variant="ghost" size="icon" aria-label="Yopish" onClick={() => setOpen(false)} className="rounded-full">
                        <X className="h-6 w-6" />
                    </Button>
                    <span className="font-bold text-xl tracking-tight">House Mobile</span>
                </div>

                <div className="flex-1 overflow-y-auto hover-scrollbar">
                    {renderFullContent()}
                </div>
            </aside>
        </>
    );
};
