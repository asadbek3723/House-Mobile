import { useState } from "react";
import {
    LayoutDashboard, Users, ShoppingBag, Clapperboard, Settings,
    LogOut, BarChart3, Bell, ShieldCheck,
    HelpCircle, X, Newspaper, ChevronRight, FileText, Sparkles,
    Package, Megaphone, BadgeCheck, Shield, TrendingDown,
    Activity, History, FileSpreadsheet, Search, ShieldBan,
    Store, Tag, Star, Percent, Zap, Image, Video, Wallet,
    RotateCcw, Map, Sliders, ReceiptText
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

// ─── Nav Types ───────────────────────────────────────────────────────────────

interface NavItem {
    icon: React.ElementType;
    label: string;
    path: string;
    badge?: string;
}

interface NavGroup {
    icon: React.ElementType;
    label: string;
    key: string;
    path?: string;
    children?: NavItem[];
}

// ─── Nav Structure ────────────────────────────────────────────────────────────

const navStructure: NavGroup[] = [
    {
        key: "dashboard",
        icon: LayoutDashboard,
        label: "Dashboard",
        path: "/admin",
    },
    {
        key: "users",
        icon: Users,
        label: "Foydalanuvchilar",
        children: [
            { icon: Users, label: "Barcha userlar", path: "/admin/users" },
            { icon: FileText, label: "Arizalar", path: "/admin/applications" },
            { icon: BadgeCheck, label: "Badgelar", path: "/admin/badges" },
            { icon: Shield, label: "Supervisorlar", path: "/admin/supervisors" },
        ],
    },
    {
        key: "sellers",
        icon: Store,
        label: "Sotuvchilar",
        children: [
            { icon: Store, label: "Sotuvchilar", path: "/admin/sellers" },
            { icon: Video, label: "Bloggerlar", path: "/admin/bloggers" },
            { icon: Megaphone, label: "Reklama kampaniyalar", path: "/admin/ad-campaigns" },
        ],
    },
    {
        key: "content",
        icon: Package,
        label: "Kontent",
        children: [
            { icon: ShoppingBag, label: "Mahsulotlar", path: "/admin/products" },
            { icon: Tag, label: "Kategoriyalar", path: "/admin/categories" },
            { icon: Clapperboard, label: "Reels", path: "/admin/reels" },
            { icon: Newspaper, label: "Yangiliklar", path: "/admin/news" },
            { icon: Star, label: "Sharhlar", path: "/admin/reviews" },
            { icon: ShieldCheck, label: "Moderatsiya", path: "/admin/moderation" },
        ],
    },
    {
        key: "finance",
        icon: FileSpreadsheet,
        label: "Savdo & Moliya",
        children: [
            { icon: ShoppingBag, label: "Buyurtmalar", path: "/admin/orders" },
            { icon: FileSpreadsheet, label: "Hisobotlar", path: "/admin/financial" },
            { icon: Wallet, label: "Chiqimlar", path: "/admin/withdrawals" },
            { icon: RotateCcw, label: "Qaytarishlar", path: "/admin/refunds" },
            { icon: Sparkles, label: "Monetizatsiya", path: "/admin/monetization" },
            { icon: Megaphone, label: "Marketing", path: "/admin/marketing" },
            { icon: TrendingDown, label: "Harajatlar", path: "/admin/expenses" },
        ],
    },
    {
        key: "sales-tools",
        icon: Percent,
        label: "Savdo vositalari",
        children: [
            { icon: Percent, label: "Promo kodlar", path: "/admin/promo-codes" },
            { icon: Zap, label: "Flash savdolar", path: "/admin/flash-sales" },
            { icon: Image, label: "Bannerlar", path: "/admin/banners" },
        ],
    },
    {
        key: "analytics",
        icon: BarChart3,
        label: "Analitika",
        children: [
            { icon: BarChart3, label: "Umumiy", path: "/admin/analytics" },
            { icon: Search, label: "Qidiruv", path: "/admin/search-analytics" },
            { icon: Users, label: "CRM", path: "/admin/crm" },
            { icon: Map, label: "Mintaqalar", path: "/admin/regions" },
        ],
    },
    {
        key: "system",
        icon: Settings,
        label: "Tizim",
        children: [
            { icon: ShieldBan, label: "Fraud & Xavfsizlik", path: "/admin/fraud" },
            { icon: Activity, label: "System Health", path: "/admin/system-health" },
            { icon: History, label: "Audit Log", path: "/admin/audit-log" },
            { icon: Bell, label: "Bildirishnomalar", path: "/admin/notifications" },
            { icon: Megaphone, label: "Push / SMS", path: "/admin/push-sms" },
            { icon: HelpCircle, label: "Yordam", path: "/admin/support" },
            { icon: Sliders, label: "Platforma sozlamalari", path: "/admin/config" },
        ],
    },
];

// ─── Sidebar Props ────────────────────────────────────────────────────────────

interface SidebarProps {
    sidebarOpen: boolean;
    setSidebarOpen: (v: boolean) => void;
}

// ─── Dropdown Group ───────────────────────────────────────────────────────────

function DropdownGroup({
    group,
    location,
    setSidebarOpen,
}: {
    group: NavGroup;
    location: { pathname: string };
    setSidebarOpen: (v: boolean) => void;
}) {
    const isAnyChildActive = group.children?.some(
        (c) => location.pathname === c.path || location.pathname.startsWith(c.path + "/")
    );
    const [open, setOpen] = useState<boolean>(!!isAnyChildActive);

    return (
        <li>
            <button
                onClick={() => setOpen(!open)}
                className={cn(
                    "w-full group flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-all duration-150",
                    isAnyChildActive
                        ? "bg-white/5 text-white"
                        : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                )}
            >
                <div className={cn(
                    "h-7 w-7 rounded-md flex items-center justify-center shrink-0 transition-all duration-200",
                    isAnyChildActive
                        ? "bg-indigo-500/20 text-indigo-400"
                        : "text-slate-500 group-hover:text-slate-300"
                )}>
                    <group.icon className="h-3.5 w-3.5" />
                </div>
                <span className="flex-1 text-left">{group.label}</span>
                <ChevronRight className={cn(
                    "h-3 w-3 text-slate-600 transition-transform duration-200",
                    open && "rotate-90"
                )} />
            </button>

            <div className={cn(
                "overflow-hidden transition-all duration-200 ease-in-out",
                open ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
            )}>
                <ul className="ml-4 pl-3 border-l border-white/[0.06] mt-0.5 space-y-0.5 py-1">
                    {group.children!.map((child) => {
                        const isActive = location.pathname === child.path;
                        return (
                            <li key={child.path}>
                                <Link
                                    to={child.path}
                                    onClick={() => setSidebarOpen(false)}
                                    className={cn(
                                        "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-all duration-150",
                                        isActive
                                            ? "bg-indigo-500/15 text-indigo-300"
                                            : "text-slate-500 hover:bg-white/5 hover:text-slate-300"
                                    )}
                                >
                                    <div className={cn(
                                        "h-1.5 w-1.5 rounded-full shrink-0",
                                        isActive ? "bg-indigo-400" : "bg-slate-700"
                                    )} />
                                    {child.label}
                                    {child.badge && (
                                        <span className="ml-auto text-[10px] font-bold bg-indigo-500/20 text-indigo-400 px-1.5 py-0.5 rounded-full">
                                            {child.badge}
                                        </span>
                                    )}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </li>
    );
}

// ─── Main Sidebar ─────────────────────────────────────────────────────────────

export const AdminSidebar = ({ sidebarOpen, setSidebarOpen }: SidebarProps) => {
    const location = useLocation();
    const { logout, user } = useAuthStore();

    return (
        <>
            {/* Mobile Overlay */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-[998] bg-black/70 backdrop-blur-[2px] lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar Container */}
            <aside
                className={cn(
                    "fixed left-0 top-0 z-[999] flex h-screen w-[240px] flex-col overflow-y-hidden duration-300 ease-in-out lg:static lg:translate-x-0",
                    "bg-[#0b1120] border-r border-white/[0.05]",
                    sidebarOpen ? "translate-x-0" : "-translate-x-full"
                )}
            >
                {/* Subtle gradient */}
                <div className="absolute inset-0 bg-gradient-to-b from-indigo-950/20 via-transparent to-transparent pointer-events-none" />

                {/* Header */}
                <div className="relative flex items-center justify-between px-4 py-4 border-b border-white/[0.05]">
                    <Link to="/admin" className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center shrink-0 shadow-lg shadow-indigo-600/30">
                            <ShieldCheck className="text-white h-4 w-4" />
                        </div>
                        <div>
                            <span className="block font-bold text-white text-[13px] leading-tight tracking-tight">House Admin</span>
                            <span className="block text-[9px] text-slate-500 font-medium uppercase tracking-widest">Control Panel</span>
                        </div>
                    </Link>

                    <button
                        onClick={() => setSidebarOpen(false)}
                        className="block lg:hidden text-slate-600 hover:text-white transition-colors"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Nav */}
                <div className="relative flex flex-1 flex-col overflow-y-auto px-2 py-3 no-scrollbar">
                    <nav>
                        <ul className="space-y-0.5">
                            {navStructure.map((group) => {
                                if (!group.children) {
                                    const isActive = location.pathname === group.path;
                                    return (
                                        <li key={group.key}>
                                            <Link
                                                to={group.path!}
                                                onClick={() => setSidebarOpen(false)}
                                                className={cn(
                                                    "group flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-all duration-150",
                                                    isActive
                                                        ? "bg-indigo-500/15 text-indigo-300"
                                                        : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                                                )}
                                            >
                                                <div className={cn(
                                                    "h-7 w-7 rounded-md flex items-center justify-center shrink-0 transition-all duration-200",
                                                    isActive
                                                        ? "bg-indigo-500/20 text-indigo-400"
                                                        : "text-slate-500 group-hover:text-slate-300"
                                                )}>
                                                    <group.icon className="h-3.5 w-3.5" />
                                                </div>
                                                {group.label}
                                            </Link>
                                        </li>
                                    );
                                }

                                return (
                                    <DropdownGroup
                                        key={group.key}
                                        group={group}
                                        location={location}
                                        setSidebarOpen={setSidebarOpen}
                                    />
                                );
                            })}
                        </ul>
                    </nav>
                </div>

                {/* Footer / User area */}
                <div className="relative border-t border-white/[0.05] p-3">
                    <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-white/5 transition-colors group">
                        <div className="h-7 w-7 rounded-full ring-1 ring-indigo-500/30 shrink-0 overflow-hidden">
                            {user?.avatarUrl ? (
                                <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                            ) : (
                                <div className="h-full w-full bg-indigo-500/20 flex items-center justify-center text-[11px] font-black text-indigo-400">
                                    {user?.name?.charAt(0) || "A"}
                                </div>
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-[12px] font-semibold text-slate-200 truncate leading-tight">{user?.name || "Admin"}</p>
                            <p className="text-[10px] text-slate-600 leading-tight flex items-center gap-1">
                                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                Super Admin
                            </p>
                        </div>
                        <button
                            onClick={logout}
                            className="text-slate-600 hover:text-red-400 transition-colors p-1 rounded"
                            title="Log Out"
                        >
                            <LogOut className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
            </aside>
        </>
    );
};
