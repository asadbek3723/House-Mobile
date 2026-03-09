import {
    LayoutDashboard,
    Video,
    BarChart3,
    DollarSign,
    Settings,
    LogOut,
    X,
    Sparkles,
    TrendingUp,
    FileText,
    Users,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/authStore";
import { Badge } from "@/components/ui/badge";
import { useBloggerStore } from "@/store/bloggerStore";

const menuGroups = [
    {
        name: "ASOSIY",
        items: [
            { icon: LayoutDashboard, label: "Dashboard", path: "/blogger" },
            { icon: FileText, label: "Kontent", path: "/blogger/content" },
        ]
    },
    {
        name: "TAHLIL",
        items: [
            { icon: BarChart3, label: "Analitika", path: "/blogger/analytics" },
            { icon: Users, label: "Auditoriya", path: "/blogger/audience" },
            { icon: DollarSign, label: "Daromad", path: "/blogger/earnings" },
        ]
    },
    {
        name: "BOSHQALAR",
        items: [
            { icon: Settings, label: "Sozlamalar", path: "/blogger/settings" },
        ]
    }
];

interface SidebarProps {
    sidebarOpen: boolean;
    setSidebarOpen: (v: boolean) => void;
}

export const BloggerSidebar = ({ sidebarOpen, setSidebarOpen }: SidebarProps) => {
    const location = useLocation();
    const navigate = useNavigate();
    const { logout, user } = useAuthStore();
    const { totalEarnings } = useBloggerStore();

    const isActive = (path: string) => {
        if (path === "/blogger") return location.pathname === "/blogger";
        return location.pathname.startsWith(path);
    };

    return (
        <>
            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-[998] bg-black/60 backdrop-blur-sm transition-opacity duration-300 lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            <aside
                className={cn(
                    "fixed left-0 top-0 z-[999] flex h-screen w-80 sm:w-72 flex-col overflow-y-hidden bg-card duration-300 ease-linear lg:static lg:translate-x-0 shadow-2xl lg:shadow-none border-r border-border",
                    sidebarOpen ? "translate-x-0" : "-translate-x-full"
                )}
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-2 px-5 md:px-6 py-6 md:py-8 lg:py-10 border-b border-border bg-gradient-to-r from-violet-500/5 to-purple-500/5">
                    <Link to="/blogger" className="flex items-center gap-3 group">
                        <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shrink-0 shadow-lg shadow-violet-500/30 group-hover:shadow-violet-500/50 transition-all group-hover:scale-110">
                            <Sparkles className="text-white h-6 w-6" />
                        </div>
                        <div className="flex flex-col">
                            <span className="font-black text-foreground tracking-tight text-xl bg-gradient-to-r from-violet-500 to-purple-600 bg-clip-text text-transparent">
                                Blogger
                            </span>
                            <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-widest -mt-1">
                                Panel
                            </span>
                        </div>
                    </Link>

                    <button
                        onClick={() => setSidebarOpen(false)}
                        className="block lg:hidden text-muted-foreground hover:text-foreground transition-colors"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Quick Stats */}
                <div className="mx-4 mt-6 p-4 rounded-xl bg-gradient-to-br from-violet-500/10 via-purple-500/10 to-pink-500/10 border border-violet-500/20">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
                            <TrendingUp className="h-5 w-5 text-white" />
                        </div>
                        <div className="flex-1">
                            <p className="text-xs text-muted-foreground font-semibold">Oylik daromad</p>
                            <p className="text-lg font-black text-foreground">
                                {totalEarnings.toLocaleString()} UZS
                            </p>
                        </div>
                    </div>
                </div>

                {/* Nav */}
                <div className="no-scrollbar flex flex-1 flex-col overflow-y-auto px-4 py-6 md:py-8 duration-300 ease-linear">
                    <nav className="space-y-8">
                        {menuGroups.map((group) => (
                            <div key={group.name} className="space-y-1.5">
                                <h3 className="mb-4 ml-4 text-xs font-black text-muted-foreground uppercase tracking-[3px]">
                                    {group.name}
                                </h3>
                                <ul className="space-y-1">
                                    {group.items.map((item) => {
                                        const active = isActive(item.path);
                                        return (
                                            <li key={item.path}>
                                                <Link
                                                    to={item.path}
                                                    onClick={() => setSidebarOpen(false)}
                                                    className={cn(
                                                        "group relative flex items-center gap-4 rounded-xl px-4 py-3.5 font-semibold transition-all duration-200",
                                                        active
                                                            ? "bg-gradient-to-r from-violet-500/10 to-purple-500/10 text-violet-500"
                                                            : "text-muted-foreground hover:bg-accent hover:text-foreground"
                                                    )}
                                                >
                                                    <item.icon
                                                        className={cn(
                                                            "h-5 w-5 shrink-0 transition-all",
                                                            active ? "text-violet-500" : "opacity-60 group-hover:opacity-100"
                                                        )}
                                                    />
                                                    <span className="flex-1">{item.label}</span>
                                                    {active && (
                                                        <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-8 bg-gradient-to-b from-violet-500 to-purple-600 rounded-l-full shadow-[0_0_10px_rgba(139,92,246,0.5)]" />
                                                    )}
                                                </Link>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        ))}
                    </nav>

                    {/* Saytga qaytish */}
                    <div className="mt-6 pt-6 border-t border-border">
                        <Button
                            variant="ghost"
                            className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground rounded-xl"
                            onClick={() => navigate("/")}
                        >
                            <Video className="h-5 w-5 opacity-60" />
                            Saytga qaytish
                        </Button>
                    </div>
                </div>

                {/* Footer */}
                <div className="border-t border-border p-4 bg-accent/30 backdrop-blur-xl">
                    <div className="flex items-center gap-3">
                        <div className="h-11 w-11 rounded-full border-2 border-violet-500/30 p-0.5 overflow-hidden bg-gradient-to-br from-violet-500/10 to-purple-500/10">
                            {user?.avatarUrl ? (
                                <img src={user.avatarUrl} alt="" className="h-full w-full rounded-full object-cover" />
                            ) : (
                                <div className="h-full w-full rounded-full bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-sm font-black text-white">
                                    {user?.name?.charAt(0) || user?.username?.charAt(0) || "B"}
                                </div>
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-black text-foreground truncate leading-none mb-1">
                                {user?.name || user?.username || "Blogger"}
                            </p>
                            <div className="flex items-center gap-1.5">
                                <Badge className="text-[9px] px-1.5 py-0 h-4 bg-gradient-to-r from-violet-500 to-purple-600 border-0">
                                    Blogger
                                </Badge>
                            </div>
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={logout}
                            className="text-muted-foreground hover:text-red-500 hover:bg-red-500/10 h-9 w-9 rounded-lg transition-all"
                        >
                            <LogOut className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </aside>
        </>
    );
};
