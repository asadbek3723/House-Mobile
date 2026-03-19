import { Search, Bell, User, MessageSquare, Globe, Settings, LogOut, Menu, ChevronDown } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuthStore } from "@/store/authStore";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link } from "react-router-dom";
import { useState } from "react";

interface HeaderProps {
    sidebarOpen: boolean;
    setSidebarOpen: (v: boolean) => void;
}

export const AdminHeader = ({ sidebarOpen, setSidebarOpen }: HeaderProps) => {
    const { user, logout } = useAuthStore();
    const [searchFocused, setSearchFocused] = useState(false);

    return (
        <header className="sticky top-0 z-[80] flex w-full bg-[#070d1a]/80 backdrop-blur-xl border-b border-white/[0.05] transition-colors duration-300">
            <div className="flex flex-grow items-center justify-between px-4 md:px-6 lg:px-8 h-14">

                {/* Left: Hamburger + Search */}
                <div className="flex items-center gap-4 flex-1">
                    {/* Mobile hamburger */}
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            setSidebarOpen(!sidebarOpen);
                        }}
                        className="lg:hidden h-8 w-8 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
                    >
                        <Menu className="h-4 w-4 text-slate-400" />
                    </button>

                    {/* Global search */}
                    <div className={`hidden md:flex items-center gap-2 px-3 h-9 rounded-lg border transition-all duration-200 ${searchFocused
                            ? "bg-white/5 border-indigo-500/40 ring-1 ring-indigo-500/20"
                            : "bg-white/[0.03] border-white/[0.06] hover:border-white/10"
                        } max-w-[360px] w-full`}>
                        <Search className={`h-3.5 w-3.5 shrink-0 transition-colors ${searchFocused ? "text-indigo-400" : "text-slate-600"}`} />
                        <input
                            type="text"
                            placeholder="Qidirish... (⌘K)"
                            onFocus={() => setSearchFocused(true)}
                            onBlur={() => setSearchFocused(false)}
                            className="flex-1 bg-transparent text-[13px] text-slate-300 placeholder:text-slate-600 focus:outline-none"
                        />
                        <kbd className="hidden lg:inline-flex h-5 px-1.5 text-[10px] font-medium text-slate-600 border border-white/10 rounded">⌘K</kbd>
                    </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-1.5">
                    {/* Notifications */}
                    <Link to="/admin/notifications">
                        <button className="relative h-8 w-8 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] flex items-center justify-center transition-all text-slate-500 hover:text-slate-300">
                            <Bell className="h-4 w-4" />
                            <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-indigo-500 ring-2 ring-[#070d1a]" />
                        </button>
                    </Link>

                    {/* Messages */}
                    <Link to="/admin/messages" className="hidden sm:block">
                        <button className="relative h-8 w-8 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] flex items-center justify-center transition-all text-slate-500 hover:text-slate-300">
                            <MessageSquare className="h-4 w-4" />
                        </button>
                    </Link>

                    {/* Divider */}
                    <div className="h-5 w-px bg-white/10 mx-1" />

                    {/* User Menu */}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/5 transition-colors outline-none">
                                <div className="h-7 w-7 rounded-full ring-1 ring-indigo-500/30 overflow-hidden shrink-0">
                                    {user?.avatarUrl ? (
                                        <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                                    ) : (
                                        <div className="h-full w-full bg-indigo-500/20 flex items-center justify-center text-[11px] font-black text-indigo-400">
                                            {user?.name?.charAt(0) || "A"}
                                        </div>
                                    )}
                                </div>
                                <div className="hidden lg:block text-left">
                                    <p className="text-[12px] font-semibold text-slate-200 leading-tight">{user?.name || "Admin"}</p>
                                    <p className="text-[10px] text-slate-600 leading-tight">Super Admin</p>
                                </div>
                                <ChevronDown className="h-3 w-3 text-slate-600 hidden lg:block" />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            className="w-56 mt-2 bg-[#0e1829] border border-white/[0.08] shadow-2xl shadow-black/50 rounded-xl p-1.5"
                        >
                            <div className="px-3 py-2.5 mb-1 border-b border-white/[0.06]">
                                <p className="text-[13px] font-semibold text-slate-200 leading-tight">{user?.name}</p>
                                <p className="text-[11px] text-slate-600 truncate mt-0.5">{user?.email}</p>
                            </div>
                            <Link to="/profile">
                                <DropdownMenuItem className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-slate-400 hover:text-slate-200 hover:bg-white/5 rounded-lg cursor-pointer">
                                    <User className="h-3.5 w-3.5" /> Profil
                                </DropdownMenuItem>
                            </Link>
                            <Link to="/">
                                <DropdownMenuItem className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-slate-400 hover:text-slate-200 hover:bg-white/5 rounded-lg cursor-pointer">
                                    <Globe className="h-3.5 w-3.5" /> Saytga o'tish
                                </DropdownMenuItem>
                            </Link>
                            <Link to="/admin/settings">
                                <DropdownMenuItem className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-slate-400 hover:text-slate-200 hover:bg-white/5 rounded-lg cursor-pointer">
                                    <Settings className="h-3.5 w-3.5" /> Sozlamalar
                                </DropdownMenuItem>
                            </Link>
                            <DropdownMenuSeparator className="bg-white/[0.06] my-1" />
                            <DropdownMenuItem
                                onClick={logout}
                                className="flex items-center gap-2.5 px-3 py-2 text-[13px] font-semibold text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg cursor-pointer"
                            >
                                <LogOut className="h-3.5 w-3.5" /> Chiqish
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
        </header>
    );
};
