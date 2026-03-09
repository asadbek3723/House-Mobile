import { useState } from "react";
import {
    LayoutDashboard, Users, ShoppingBag, Clapperboard, Settings,
    LogOut, BarChart3, Bell, ShieldCheck, Mail, MessageSquare,
    HelpCircle, X, Newspaper, ChevronDown, FileText, Sparkles,
    Package, Megaphone, BadgeCheck, Shield, TrendingDown,
    Activity, History, FileSpreadsheet, Search, ShieldBan
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/authStore";

// ─── Nav Tiplar ──────────────────────────────────────────────────────────────

interface NavItem {
    icon: React.ElementType;
    label: string;
    path: string;
}

interface NavGroup {
    icon: React.ElementType;
    label: string;
    key: string;
    // Agar children bo'lsa — dropdown, bo'lmasa — oddiy link
    path?: string;
    children?: NavItem[];
}

// ─── Menyu Tuzilmasi ─────────────────────────────────────────────────────────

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
        key: "content",
        icon: Package,
        label: "Kontent",
        children: [
            { icon: ShoppingBag, label: "Mahsulotlar", path: "/admin/products" },
            { icon: Clapperboard, label: "Reels", path: "/admin/reels" },
            { icon: Newspaper, label: "Yangiliklar", path: "/admin/news" },
            { icon: ShieldCheck, label: "Moderatsiya", path: "/admin/moderation" },
        ],
    },
    {
        key: "finance",
        icon: ShoppingBag,
        label: "Savdo & Moliya",
        children: [
            { icon: ShoppingBag, label: "Buyurtmalar", path: "/admin/orders" },
            { icon: FileSpreadsheet, label: "Hisobotlar", path: "/admin/financial" },
            { icon: Sparkles, label: "Monetizatsiya", path: "/admin/monetization" },
            { icon: Megaphone, label: "Marketing", path: "/admin/marketing" },
            { icon: TrendingDown, label: "Harajatlar", path: "/admin/expenses" },
        ],
    },
    {
        key: "analytics",
        icon: BarChart3,
        label: "Analitika",
        children: [
            { icon: BarChart3, label: "Umumiy Analitika", path: "/admin/analytics" },
            { icon: Search, label: "Qidiruv (Search)", path: "/admin/search-analytics" },
            { icon: Users, label: "CRM (User Segment)", path: "/admin/crm" },
        ],
    },
    {
        key: "system",
        icon: Settings,
        label: "Tizim",
        children: [
            { icon: ShieldBan, label: "Fraud & Xavfsizlik", path: "/admin/fraud" },
            { icon: Activity, label: "Sog'liq (Health)", path: "/admin/system-health" },
            { icon: History, label: "Audit Log", path: "/admin/audit-log" },
            { icon: Bell, label: "Bildirishnomalar", path: "/admin/notifications" },
            { icon: Megaphone, label: "Push / SMS jo'natish", path: "/admin/push-sms" },
            { icon: MessageSquare, label: "Xabarlar", path: "/admin/messages" },
            { icon: Mail, label: "Email", path: "/admin/email" },
            { icon: HelpCircle, label: "Yordam", path: "/admin/support" },
            { icon: Settings, label: "Sozlamalar", path: "/admin/settings" },
        ],
    },
];

// ─── Sidebar Props ────────────────────────────────────────────────────────────

interface SidebarProps {
    sidebarOpen: boolean;
    setSidebarOpen: (v: boolean) => void;
}

// ─── Dropdown Komponent ───────────────────────────────────────────────────────

function DropdownGroup({
    group,
    location,
    setSidebarOpen,
}: {
    group: NavGroup;
    location: { pathname: string };
    setSidebarOpen: (v: boolean) => void;
}) {
    const isAnyChildActive = group.children?.some(c => location.pathname === c.path || location.pathname.startsWith(c.path));
    const [open, setOpen] = useState<boolean>(!!isAnyChildActive);

    return (
        <li>
            <button
                onClick={() => setOpen(!open)}
                className={cn(
                    "w-full group flex items-center gap-3 rounded-xl px-3.5 py-2.5 font-semibold text-sm transition-all duration-200",
                    isAnyChildActive
                        ? "bg-blue-50 dark:bg-[#2a3448] text-[#3C50E0] dark:text-white"
                        : "text-zinc-600 dark:text-[#aab8ce] hover:bg-zinc-100 dark:hover:bg-[#252d3d] hover:text-zinc-900 dark:hover:text-white"
                )}
            >
                <group.icon className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    isAnyChildActive ? "text-[#3C50E0]" : "text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-300"
                )} />
                <span className="flex-1 text-left truncate">{group.label}</span>
                <ChevronDown className={cn(
                    "h-3.5 w-3.5 text-zinc-400 transition-transform duration-200",
                    open && "rotate-180"
                )} />
            </button>

            {/* Children */}
            <div className={cn(
                "overflow-hidden transition-all duration-250 ease-in-out",
                open ? "max-h-80 opacity-100 mt-0.5" : "max-h-0 opacity-0"
            )}>
                <ul className="ml-3 pl-3 border-l border-zinc-200 dark:border-[#2e3a47] space-y-0.5 py-1">
                    {group.children!.map((child) => {
                        const isActive = location.pathname === child.path;
                        return (
                            <li key={child.path}>
                                <Link
                                    to={child.path}
                                    onClick={() => setSidebarOpen(false)}
                                    className={cn(
                                        "flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-all duration-150",
                                        isActive
                                            ? "bg-blue-50 dark:bg-[#2a3448] text-[#3C50E0] dark:text-white font-semibold"
                                            : "text-zinc-500 dark:text-[#8fa3bc] hover:bg-zinc-100 dark:hover:bg-[#252d3d] hover:text-zinc-900 dark:hover:text-zinc-200"
                                    )}
                                >
                                    <child.icon className={cn(
                                        "h-3.5 w-3.5 shrink-0",
                                        isActive ? "text-[#3C50E0]" : "text-zinc-400"
                                    )} />
                                    {child.label}
                                    {isActive && (
                                        <div className="ml-auto w-1.5 h-1.5 rounded-full bg-[#3C50E0]" />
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
                    className="fixed inset-0 z-[998] bg-black/60 backdrop-blur-sm lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar Container */}
            <aside
                className={cn(
                    "fixed left-0 top-0 z-[999] flex h-screen w-64 flex-col overflow-y-hidden bg-white dark:bg-[#1a2232] duration-300 ease-linear lg:static lg:translate-x-0 shadow-2xl lg:shadow-none border-r border-zinc-200 dark:border-[#243047]",
                    sidebarOpen ? "translate-x-0" : "-translate-x-full"
                )}
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-2 px-4 py-5 border-b border-zinc-100 dark:border-[#243047]">
                    <Link to="/admin" className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-xl bg-[#3C50E0] flex items-center justify-center shrink-0 shadow-md shadow-[#3C50E0]/30">
                            <ShieldCheck className="text-white h-5 w-5" />
                        </div>
                        <div className="flex flex-col">
                            <span className="font-black text-zinc-800 dark:text-white tracking-tight text-base leading-tight">House Admin</span>
                            <span className="text-[9px] text-zinc-400 dark:text-zinc-500 font-semibold uppercase tracking-widest">Management Panel</span>
                        </div>
                    </Link>

                    <button
                        onClick={() => setSidebarOpen(false)}
                        className="block lg:hidden text-zinc-400 hover:text-zinc-800 dark:hover:text-white"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Nav */}
                <div className="no-scrollbar flex flex-1 flex-col overflow-y-auto px-3 py-4">
                    <nav>
                        <ul className="space-y-0.5">
                            {navStructure.map((group) => {
                                // Oddiy link (children yo'q)
                                if (!group.children) {
                                    const isActive = location.pathname === group.path;
                                    return (
                                        <li key={group.key}>
                                            <Link
                                                to={group.path!}
                                                onClick={() => setSidebarOpen(false)}
                                                className={cn(
                                                    "group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-200",
                                                    isActive
                                                        ? "bg-blue-50 dark:bg-[#2a3448] text-[#3C50E0] dark:text-white"
                                                        : "text-zinc-600 dark:text-[#aab8ce] hover:bg-zinc-100 dark:hover:bg-[#252d3d] hover:text-zinc-900 dark:hover:text-white"
                                                )}
                                            >
                                                <group.icon className={cn(
                                                    "h-4 w-4 shrink-0",
                                                    isActive ? "text-[#3C50E0]" : "text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-300"
                                                )} />
                                                {group.label}
                                                {isActive && (
                                                    <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-[#3C50E0] rounded-l-full" />
                                                )}
                                            </Link>
                                        </li>
                                    );
                                }

                                // Dropdown group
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

                {/* Footer */}
                <div className="border-t border-zinc-100 dark:border-[#243047] p-3">
                    <div className="flex items-center gap-3 p-2 rounded-xl hover:bg-zinc-50 dark:hover:bg-[#252d3d] transition-colors">
                        <div className="h-8 w-8 rounded-full border-2 border-[#3C50E0]/20 shrink-0 overflow-hidden">
                            {user?.avatarUrl ? (
                                <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                            ) : (
                                <div className="h-full w-full bg-[#3c50e0]/10 flex items-center justify-center text-xs font-black text-[#3c50e0]">
                                    {user?.name?.charAt(0) || "A"}
                                </div>
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-xs font-black text-zinc-800 dark:text-white truncate leading-tight">{user?.name || "Admin"}</p>
                            <p className="text-[10px] text-zinc-400 dark:text-[#5c6e88] leading-tight">Super Admin</p>
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={logout}
                            className="text-zinc-400 hover:text-red-500 hover:bg-red-500/10 h-7 w-7 shrink-0"
                        >
                            <LogOut className="h-3.5 w-3.5" />
                        </Button>
                    </div>
                </div>
            </aside>
        </>
    );
};
