import { Outlet, NavLink, useNavigate } from "react-router-dom";
import {
    LayoutDashboard, Users, FileVideo, ShoppingBag, BarChart3,
    DollarSign, ClipboardList, LogOut, ChevronDown, ChevronRight,
    Shield, Bell, Menu, X
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ThemeToggle } from "@/components/ThemeToggle";

const NAV_ITEMS = [
    {
        label: "Umumiy ko'rinish",
        icon: LayoutDashboard,
        to: "/supervisor",
        end: true,
    },
    {
        label: "Foydalanuvchilar",
        icon: Users,
        to: "/supervisor/users",
    },
    {
        label: "Kontent",
        icon: FileVideo,
        to: "/supervisor/content",
    },
    {
        label: "Buyurtmalar",
        icon: ShoppingBag,
        to: "/supervisor/orders",
    },
    {
        label: "Analitika",
        icon: BarChart3,
        to: "/supervisor/analytics",
    },
    {
        label: "Monetizatsiya",
        icon: DollarSign,
        to: "/supervisor/monetization",
    },
    {
        label: "Harakatlarim",
        icon: ClipboardList,
        to: "/supervisor/audit",
    },
];

export const SupervisorLayout = () => {
    const { user, logout } = useAuthStore();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const handleLogout = async () => {
        await logout();
        navigate("/auth");
    };

    return (
        <div className="min-h-screen bg-background flex">
            {/* Mobile overlay */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/50 md:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar */}
            <aside className={cn(
                "fixed inset-y-0 left-0 z-50 w-64 bg-card border-r border-border flex flex-col transition-transform duration-300 md:translate-x-0 md:static md:flex",
                sidebarOpen ? "translate-x-0" : "-translate-x-full"
            )}>
                {/* Logo */}
                <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
                    <div className="h-9 w-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
                        <Shield className="h-5 w-5 text-amber-500" />
                    </div>
                    <div>
                        <p className="text-sm font-black text-foreground">Supervisor</p>
                        <p className="text-[10px] text-muted-foreground font-medium">Nazorat paneli</p>
                    </div>
                    <button onClick={() => setSidebarOpen(false)} className="ml-auto md:hidden text-muted-foreground">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Nav */}
                <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
                    {NAV_ITEMS.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            onClick={() => setSidebarOpen(false)}
                            className={({ isActive }) => cn(
                                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all",
                                isActive
                                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                            )}
                        >
                            <item.icon className="h-4 w-4 shrink-0" />
                            {item.label}
                        </NavLink>
                    ))}
                </nav>

                {/* User footer */}
                <div className="p-3 border-t border-border">
                    <div className="flex items-center gap-3 px-2 py-2 rounded-xl bg-muted/50">
                        <Avatar className="h-8 w-8 shrink-0">
                            <AvatarImage src={user?.avatarUrl} />
                            <AvatarFallback className="bg-amber-500/20 text-amber-600 font-black text-xs">
                                {user?.name?.charAt(0) || "S"}
                            </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                            <p className="text-xs font-black truncate">{user?.name || "Supervisor"}</p>
                            <p className="text-[10px] text-muted-foreground truncate">{user?.email}</p>
                        </div>
                        <button
                            onClick={handleLogout}
                            className="shrink-0 text-muted-foreground hover:text-destructive transition-colors"
                            title="Chiqish"
                        >
                            <LogOut className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            </aside>

            {/* Main content */}
            <div className="flex-1 flex flex-col min-w-0">
                {/* Top Header */}
                <header className="sticky top-0 z-30 h-14 bg-background/95 backdrop-blur border-b border-border flex items-center px-4 gap-3">
                    <button
                        onClick={() => setSidebarOpen(true)}
                        className="md:hidden h-9 w-9 flex items-center justify-center rounded-xl hover:bg-muted transition-colors"
                    >
                        <Menu className="h-5 w-5" />
                    </button>

                    <div className="flex-1">
                        <h1 className="text-sm font-black text-foreground hidden sm:block">
                            House Mobile — Supervisor Panel
                        </h1>
                    </div>

                    <div className="flex items-center gap-2">
                        <ThemeToggle />
                        <div className="flex items-center gap-2 pl-2 border-l border-border">
                            <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                            <span className="text-xs font-bold text-muted-foreground hidden sm:block">Online</span>
                        </div>
                    </div>
                </header>

                {/* Page content */}
                <main className="flex-1 overflow-auto p-4 md:p-6">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};
