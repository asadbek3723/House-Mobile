import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { authApi } from "@/services/api/auth";
import { useAuthStore } from "@/store/authStore";
import { Link, useSearchParams } from "react-router-dom";
import { Search, MoreVertical, Ban, CheckCircle, Shield, ShieldCheck, UserPlus, ArrowRight, Users, Trash2, AlertTriangle, Calendar, ChevronDown, MapPin } from "lucide-react";
import { AdminPagination, PageSize } from "@/components/admin/AdminPagination";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SupabaseProfile } from "@/types/api";
import { toast } from "sonner";

const UZBEKISTAN_REGIONS = [
    "Toshkent shahri", "Toshkent viloyati", "Andijon", "Farg'ona", "Namangan",
    "Samarqand", "Buxoro", "Xorazm", "Qashqadaryo", "Surxondaryo",
    "Jizzax", "Sirdaryo", "Navoiy", "Qoraqalpog'iston",
];
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const ROLE_CONFIG = {
    super_admin: { label: 'Super Admin', color: 'bg-[#3C50E0]/15 text-[#3C50E0] border-[#3C50E0]/25', dot: 'bg-[#3C50E0]' },
    blogger:     { label: 'Blogger 🌟', color: 'bg-amber-500/15 text-amber-400 border-amber-500/25', dot: 'bg-amber-400' },
    seller:      { label: 'Sotuvchi 🏪', color: 'bg-blue-500/15 text-blue-400 border-blue-500/25', dot: 'bg-blue-400' },
    user:        { label: 'User', color: 'bg-white/[0.06] text-slate-400 border-white/[0.1]', dot: 'bg-slate-500' },
} as const;

function getRoleConfig(role: string) {
    return ROLE_CONFIG[role as keyof typeof ROLE_CONFIG] ?? ROLE_CONFIG.user;
}

export default function UsersList() {
    const { user: currentUser } = useAuthStore();
    const [users, setUsers] = useState<SupabaseProfile[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [userToDelete, setUserToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [filterTab, setFilterTab] = useState<'all' | 'bloggers' | 'sellers'>('all');
    const [searchParams] = useSearchParams();
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState<PageSize>(20);
    const [regionFilter, setRegionFilter] = useState<string>("all");
    const [regionDropdownOpen, setRegionDropdownOpen] = useState(false);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    useEffect(() => {
        const role = searchParams.get('role');
        if (role === 'blogger') setFilterTab('bloggers');
        else if (role === 'seller') setFilterTab('sellers');
        else setFilterTab('all');
    }, [searchParams]);

    useEffect(() => { fetchUsers(); }, []);

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase.from('profiles').select('*').order('id', { ascending: false });
            if (error) throw error;
            setUsers(data || []);
        } catch (error: unknown) {
            toast.error("Foydalanuvchilarni yuklashda xatolik: " + (error instanceof Error ? error.message : "Noma'lum xatolik"));
        } finally {
            setLoading(false);
        }
    };

    const toggleBlock = async (id: string, isBlockedNow: boolean) => {
        try {
            await authApi.toggleBlock(id, !isBlockedNow);
            toast.success(isBlockedNow ? "Foydalanuvchi blokdan chiqarildi" : "Foydalanuvchi bloklandi");
            fetchUsers();
        } catch (error: unknown) {
            toast.error("Bloklashda xatolik: " + (error instanceof Error ? error.message : "Noma'lum xatolik"));
        }
    };

    const handleUpdateRole = async (userId: string, newRole: string) => {
        if (userId === currentUser?.id && currentUser?.role === 'super_admin' && newRole !== 'super_admin') {
            toast.error("O'z super_admin rolingizni o'zgartira olmaysiz.");
            return;
        }
        try {
            await authApi.updateUserRole(userId, newRole as import('@/types/auth').UserRole);
            toast.success("Foydalanuvchi roli yangilandi");
            fetchUsers();
        } catch (error: any) {
            toast.error("Rolni yangilashda xatolik: " + error.message);
        }
    };

    const handleDeleteUser = async () => {
        if (!userToDelete) return;
        setIsDeleting(true);
        try {
            await authApi.deleteUser(userToDelete);
            toast.success("Foydalanuvchi o'chirildi");
            setDeleteDialogOpen(false);
            setUserToDelete(null);
            fetchUsers();
        } catch (error: unknown) {
            toast.error("O'chirishda xatolik: " + (error instanceof Error ? error.message : "Noma'lum xatolik"));
        } finally {
            setIsDeleting(false);
        }
    };

    const filteredUsers = users.filter(u => {
        const matchesSearch = u.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            u.username?.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesRole =
            filterTab === 'bloggers' ? u.role === 'blogger' :
            filterTab === 'sellers' ? u.role === 'seller' : true;
        const matchesRegion = regionFilter === 'all' || (u as any).region === regionFilter;
        return matchesSearch && matchesRole && matchesRegion;
    });

    const paginatedUsers = filteredUsers.slice((page - 1) * pageSize, page * pageSize);

    const allPageSelected = paginatedUsers.length > 0 && paginatedUsers.every(u => selectedIds.has(u.id));

    const toggleSelectAll = () => {
        if (allPageSelected) {
            setSelectedIds(prev => { const s = new Set(prev); paginatedUsers.forEach(u => s.delete(u.id)); return s; });
        } else {
            setSelectedIds(prev => { const s = new Set(prev); paginatedUsers.forEach(u => s.add(u.id)); return s; });
        }
    };

    const toggleSelect = (id: string) => {
        setSelectedIds(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });
    };

    const handleBulkBlock = async (block: boolean) => {
        const ids = Array.from(selectedIds);
        try {
            await Promise.all(ids.map(id => authApi.toggleBlock(id, block)));
            toast.success(block ? `${ids.length} foydalanuvchi bloklandi` : `${ids.length} foydalanuvchi aktivlashtirildi`);
            setSelectedIds(new Set());
            fetchUsers();
        } catch {
            toast.error("Xatolik yuz berdi");
        }
    };

    const tabs = [
        { key: 'all', label: 'Barcha', activeClass: 'bg-[#3C50E0] text-white' },
        { key: 'bloggers', label: 'Bloggerlar', activeClass: 'bg-amber-500 text-white' },
        { key: 'sellers', label: 'Sotuvchilar', activeClass: 'bg-blue-600 text-white' },
    ] as const;

    return (
        <div className="space-y-4 pb-6">
            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 md:px-6 md:py-6 lg:px-8 lg:py-6 rounded-2xl border border-white/[0.08]">
                <div className="flex items-start justify-between gap-3 mb-4 lg:mb-5">
                    <div>
                        <h2 className="text-xl md:text-2xl lg:text-2xl font-black text-slate-100 tracking-tight leading-tight">
                            Foydalanuvchilar Paneli
                        </h2>
                        <p className="text-slate-500 text-xs md:text-sm font-medium mt-0.5">
                            {filteredUsers.length} foydalanuvchi
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center gap-1.5 bg-white/[0.06] px-3 py-1.5 rounded-full border border-white/[0.08]">
                            <Users className="h-3.5 w-3.5 text-[#3C50E0]" />
                            <span className="text-xs font-black text-slate-300">{users.length}</span>
                        </div>
                    </div>
                </div>

                {/* Search + Region */}
                <div className="flex gap-2 mb-4">
                    <div className="relative flex-1 lg:max-w-md">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                        <Input
                            placeholder="Qidirish..."
                            value={searchQuery}
                            onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                            className="bg-white/[0.05] border-white/[0.08] text-slate-100 placeholder:text-slate-600 pl-9 h-10 rounded-xl focus-visible:ring-[#3C50E0]/30 text-sm"
                        />
                    </div>
                    <div className="relative">
                        <button
                            onClick={() => setRegionDropdownOpen(o => !o)}
                            className="h-10 px-3 flex items-center gap-1.5 bg-white/[0.05] border border-white/[0.08] rounded-xl text-sm text-slate-300 hover:bg-white/[0.08] transition-all whitespace-nowrap"
                        >
                            <MapPin className="h-3.5 w-3.5 text-slate-500" />
                            <span className="hidden sm:inline">{regionFilter === 'all' ? 'Viloyat' : regionFilter}</span>
                            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                        </button>
                        {regionDropdownOpen && (
                            <div className="absolute right-0 top-11 z-50 w-52 bg-[#0e1829] border border-white/[0.08] rounded-xl shadow-2xl overflow-hidden">
                                <button
                                    onClick={() => { setRegionFilter('all'); setRegionDropdownOpen(false); setPage(1); }}
                                    className={`w-full text-left px-3 py-2.5 text-xs font-bold transition-colors ${regionFilter === 'all' ? 'text-indigo-400 bg-indigo-500/10' : 'text-slate-400 hover:bg-white/[0.04]'}`}
                                >
                                    Barcha viloyatlar
                                </button>
                                {UZBEKISTAN_REGIONS.map(r => (
                                    <button
                                        key={r}
                                        onClick={() => { setRegionFilter(r); setRegionDropdownOpen(false); setPage(1); }}
                                        className={`w-full text-left px-3 py-2 text-xs font-bold transition-colors ${regionFilter === r ? 'text-indigo-400 bg-indigo-500/10' : 'text-slate-400 hover:bg-white/[0.04]'}`}
                                    >
                                        {r}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex items-center gap-1.5 p-1 bg-white/[0.04] rounded-xl lg:max-w-sm">
                    {tabs.map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => { setFilterTab(tab.key); setPage(1); }}
                            className={cn(
                                "flex-1 h-8 rounded-lg text-xs font-black uppercase tracking-wide transition-all",
                                filterTab === tab.key
                                    ? tab.activeClass + " shadow-sm"
                                    : "text-slate-500 hover:text-slate-300"
                            )}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Bulk Action Bar */}
            {selectedIds.size > 0 && (
                <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-sm font-bold text-indigo-300">{selectedIds.size} ta tanlandi</span>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => handleBulkBlock(false)}
                            className="px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-xs font-bold text-emerald-400 hover:bg-emerald-500/20 transition-all"
                        >
                            Aktivlashtirish
                        </button>
                        <button
                            onClick={() => handleBulkBlock(true)}
                            className="px-3 py-1.5 bg-red-500/10 border border-red-500/20 rounded-lg text-xs font-bold text-red-400 hover:bg-red-500/20 transition-all"
                        >
                            Bloklash
                        </button>
                        <button
                            onClick={() => setSelectedIds(new Set())}
                            className="px-3 py-1.5 bg-white/[0.05] border border-white/[0.08] rounded-lg text-xs font-bold text-slate-400 hover:bg-white/[0.08] transition-all"
                        >
                            Bekor
                        </button>
                    </div>
                </div>
            )}

            {/* User List — mobile cards */}
            <div className="space-y-2 lg:hidden">
                {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="animate-pulse bg-[#0e1829] rounded-2xl border border-white/[0.06] px-4 py-4 flex items-center gap-3">
                            <div className="h-11 w-11 rounded-xl bg-white/[0.06] shrink-0" />
                            <div className="flex-1 space-y-2">
                                <div className="h-3 bg-white/[0.06] rounded-full w-1/2" />
                                <div className="h-2.5 bg-white/[0.04] rounded-full w-2/3" />
                            </div>
                            <div className="h-7 w-16 bg-white/[0.06] rounded-lg" />
                        </div>
                    ))
                ) : filteredUsers.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 gap-3 bg-[#0e1829] rounded-2xl border border-white/[0.06]">
                        <Users className="h-10 w-10 text-slate-700" />
                        <p className="text-slate-600 font-bold text-sm">Foydalanuvchilar topilmadi</p>
                    </div>
                ) : (
                    paginatedUsers.map((u) => {
                        const roleConf = getRoleConfig(u.role);
                        return (
                            <div
                                key={u.id}
                                className={cn("bg-[#0e1829] rounded-2xl border px-4 py-3.5 flex items-center gap-3 hover:border-white/[0.12] transition-all active:scale-[0.99]",
                                    selectedIds.has(u.id) ? "border-indigo-500/30 bg-indigo-500/5" : "border-white/[0.06]"
                                )}
                            >
                                {/* Checkbox */}
                                <input
                                    type="checkbox"
                                    checked={selectedIds.has(u.id)}
                                    onChange={() => toggleSelect(u.id)}
                                    className="h-4 w-4 rounded border-white/20 bg-white/5 accent-indigo-500 shrink-0 cursor-pointer"
                                />
                                {/* Avatar */}
                                <div className="h-11 w-11 rounded-xl bg-white/[0.06] border border-white/[0.08] flex items-center justify-center shrink-0 overflow-hidden">
                                    {u.avatar_url ? (
                                        <img src={u.avatar_url} alt="" className="h-full w-full object-cover" />
                                    ) : (
                                        <span className="text-lg font-black text-[#3C50E0]">{u.full_name?.charAt(0) || '?'}</span>
                                    )}
                                </div>

                                {/* Info */}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="text-[13px] font-black text-slate-100 truncate">{u.full_name || 'Nomsiz'}</span>
                                        <span className={cn(
                                            "text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md border shrink-0",
                                            roleConf.color
                                        )}>
                                            {roleConf.label}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <span className="text-[11px] text-slate-600 truncate max-w-[140px]">{u.phone || u.username || '—'}</span>
                                        <span className="text-slate-700">·</span>
                                        <span className={cn(
                                            "text-[10px] font-bold flex items-center gap-1 shrink-0",
                                            u.is_blocked ? "text-red-500" : "text-emerald-500"
                                        )}>
                                            <div className={cn("h-1.5 w-1.5 rounded-full shrink-0", u.is_blocked ? "bg-red-500" : "bg-emerald-500")} />
                                            {u.is_blocked ? "Bloklangan" : "Aktiv"}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1 mt-0.5 text-slate-700">
                                        <Calendar className="h-2.5 w-2.5" />
                                        <span className="text-[10px] font-medium">
                                            {new Date(u.created_at || Date.now()).toLocaleDateString('uz-UZ')}
                                        </span>
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="flex items-center gap-1 shrink-0">
                                    <Link to={`/admin/users/${u.id}`}>
                                        <button className="h-8 w-8 rounded-xl bg-[#3C50E0]/10 hover:bg-[#3C50E0]/20 flex items-center justify-center transition-colors">
                                            <ArrowRight className="h-3.5 w-3.5 text-[#3C50E0]" />
                                        </button>
                                    </Link>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <button className="h-8 w-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-center transition-colors">
                                                <MoreVertical className="h-3.5 w-3.5 text-slate-400" />
                                            </button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="w-52 bg-[#0e1829] border-white/[0.08] shadow-2xl p-1.5 rounded-xl">
                                            <DropdownMenuItem asChild>
                                                <Link to={`/admin/users/${u.id}`} className="hover:bg-white/[0.06] rounded-lg cursor-pointer px-3 py-2.5 text-sm font-bold flex items-center gap-3 text-slate-200">
                                                    <UserPlus className="h-4 w-4 text-[#3C50E0]" /> Profilni ko'rish
                                                </Link>
                                            </DropdownMenuItem>
                                            <DropdownMenuSeparator className="bg-white/[0.08] my-1" />
                                            <DropdownMenuItem
                                                onClick={() => toggleBlock(u.id, u.is_blocked)}
                                                className={cn(
                                                    "rounded-lg cursor-pointer px-3 py-2.5 text-sm font-black flex items-center gap-3",
                                                    u.is_blocked ? "text-emerald-500 hover:bg-emerald-950/30" : "text-orange-500 hover:bg-orange-950/30"
                                                )}
                                            >
                                                {u.is_blocked ? <CheckCircle className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                                                {u.is_blocked ? "Blokdan yechish" : "Bloklash"}
                                            </DropdownMenuItem>
                                            {u.role !== 'super_admin' && (
                                                <>
                                                    <DropdownMenuSeparator className="bg-white/[0.08] my-1" />
                                                    <DropdownMenuItem
                                                        onClick={() => handleUpdateRole(u.id, u.role === 'blogger' ? 'user' : 'blogger')}
                                                        className={cn(
                                                            "rounded-lg cursor-pointer px-3 py-2.5 text-sm font-black flex items-center gap-3",
                                                            u.role === 'blogger' ? "text-red-500 hover:bg-red-950/30" : "text-amber-500 hover:bg-amber-950/30"
                                                        )}
                                                    >
                                                        <Shield className="h-4 w-4" />
                                                        {u.role === 'blogger' ? "Bloggerlikdan olish" : "Blogger qilish"}
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator className="bg-white/[0.08] my-1" />
                                                    <DropdownMenuItem
                                                        onClick={() => handleUpdateRole(u.id, u.role === 'seller' ? 'user' : 'seller')}
                                                        className={cn(
                                                            "rounded-lg cursor-pointer px-3 py-2.5 text-sm font-black flex items-center gap-3",
                                                            u.role === 'seller' ? "text-red-500 hover:bg-red-950/30" : "text-blue-500 hover:bg-blue-950/30"
                                                        )}
                                                    >
                                                        <ShieldCheck className="h-4 w-4" />
                                                        {u.role === 'seller' ? "Sotuvchilikdan olish" : "Sotuvchi qilish"}
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator className="bg-white/[0.08] my-1" />
                                                    <DropdownMenuItem
                                                        onClick={() => { setUserToDelete(u.id); setDeleteDialogOpen(true); }}
                                                        className="rounded-lg cursor-pointer px-3 py-2.5 text-sm font-black flex items-center gap-3 text-red-500 hover:bg-red-950/30"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                        O'chirish
                                                    </DropdownMenuItem>
                                                </>
                                            )}
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Desktop Table */}
            <div className="hidden lg:block bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                {loading ? (
                    <div className="p-8 flex items-center justify-center">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#3C50E0] border-t-transparent" />
                    </div>
                ) : filteredUsers.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-3">
                        <Users className="h-10 w-10 text-slate-700" />
                        <p className="text-slate-600 font-bold text-sm">Foydalanuvchilar topilmadi</p>
                    </div>
                ) : (
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-white/[0.06]">
                                <th className="px-4 py-3 w-10">
                                    <input
                                        type="checkbox"
                                        checked={allPageSelected}
                                        onChange={toggleSelectAll}
                                        className="h-4 w-4 rounded border-white/20 bg-white/5 accent-indigo-500 cursor-pointer"
                                    />
                                </th>
                                <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Foydalanuvchi</th>
                                <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Telefon/Username</th>
                                <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Rol</th>
                                <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Holat</th>
                                <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Sana</th>
                                <th className="text-right px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Amallar</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.04]">
                            {paginatedUsers.map((u) => {
                                const roleConf = getRoleConfig(u.role);
                                return (
                                    <tr key={u.id} className={cn("group transition-colors", selectedIds.has(u.id) ? "bg-indigo-500/5" : "hover:bg-white/[0.02]")}>
                                        <td className="px-4 py-3.5 w-10">
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.has(u.id)}
                                                onChange={() => toggleSelect(u.id)}
                                                className="h-4 w-4 rounded border-white/20 bg-white/5 accent-indigo-500 cursor-pointer"
                                            />
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <div className="flex items-center gap-3">
                                                <div className="h-9 w-9 rounded-xl bg-white/[0.06] border border-white/[0.08] flex items-center justify-center shrink-0 overflow-hidden">
                                                    {u.avatar_url ? (
                                                        <img src={u.avatar_url} alt="" className="h-full w-full object-cover" />
                                                    ) : (
                                                        <span className="text-sm font-black text-[#3C50E0]">{u.full_name?.charAt(0) || '?'}</span>
                                                    )}
                                                </div>
                                                <span className="text-[13px] font-bold text-slate-100">{u.full_name || 'Nomsiz'}</span>
                                            </div>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <span className="text-[12px] text-slate-500">{u.phone || u.username || '—'}</span>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <span className={cn(
                                                "text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md border",
                                                roleConf.color
                                            )}>
                                                {roleConf.label}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <span className={cn(
                                                "text-[10px] font-bold flex items-center gap-1.5 w-fit",
                                                u.is_blocked ? "text-red-500" : "text-emerald-500"
                                            )}>
                                                <div className={cn("h-1.5 w-1.5 rounded-full shrink-0", u.is_blocked ? "bg-red-500" : "bg-emerald-500")} />
                                                {u.is_blocked ? "Bloklangan" : "Aktiv"}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <span className="text-[11px] text-slate-600">
                                                {new Date(u.created_at || Date.now()).toLocaleDateString('uz-UZ')}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <div className="flex items-center gap-1.5 justify-end">
                                                <Link to={`/admin/users/${u.id}`}>
                                                    <button className="h-8 px-3 rounded-lg bg-[#3C50E0]/10 hover:bg-[#3C50E0]/20 text-[#3C50E0] text-[11px] font-bold flex items-center gap-1.5 transition-colors">
                                                        <ArrowRight className="h-3.5 w-3.5" />
                                                        Ko'rish
                                                    </button>
                                                </Link>
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <button className="h-8 w-8 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-center transition-colors">
                                                            <MoreVertical className="h-3.5 w-3.5 text-slate-400" />
                                                        </button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end" className="w-52 bg-[#0e1829] border-white/[0.08] shadow-2xl p-1.5 rounded-xl">
                                                        <DropdownMenuItem
                                                            onClick={() => toggleBlock(u.id, u.is_blocked)}
                                                            className={cn(
                                                                "rounded-lg cursor-pointer px-3 py-2.5 text-sm font-black flex items-center gap-3",
                                                                u.is_blocked ? "text-emerald-500 hover:bg-emerald-950/30" : "text-orange-500 hover:bg-orange-950/30"
                                                            )}
                                                        >
                                                            {u.is_blocked ? <CheckCircle className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                                                            {u.is_blocked ? "Blokdan yechish" : "Bloklash"}
                                                        </DropdownMenuItem>
                                                        {u.role !== 'super_admin' && (
                                                            <>
                                                                <DropdownMenuSeparator className="bg-white/[0.08] my-1" />
                                                                <DropdownMenuItem
                                                                    onClick={() => handleUpdateRole(u.id, u.role === 'blogger' ? 'user' : 'blogger')}
                                                                    className={cn(
                                                                        "rounded-lg cursor-pointer px-3 py-2.5 text-sm font-black flex items-center gap-3",
                                                                        u.role === 'blogger' ? "text-red-500 hover:bg-red-950/30" : "text-amber-500 hover:bg-amber-950/30"
                                                                    )}
                                                                >
                                                                    <Shield className="h-4 w-4" />
                                                                    {u.role === 'blogger' ? "Bloggerlikdan olish" : "Blogger qilish"}
                                                                </DropdownMenuItem>
                                                                <DropdownMenuSeparator className="bg-white/[0.08] my-1" />
                                                                <DropdownMenuItem
                                                                    onClick={() => handleUpdateRole(u.id, u.role === 'seller' ? 'user' : 'seller')}
                                                                    className={cn(
                                                                        "rounded-lg cursor-pointer px-3 py-2.5 text-sm font-black flex items-center gap-3",
                                                                        u.role === 'seller' ? "text-red-500 hover:bg-red-950/30" : "text-blue-500 hover:bg-blue-950/30"
                                                                    )}
                                                                >
                                                                    <ShieldCheck className="h-4 w-4" />
                                                                    {u.role === 'seller' ? "Sotuvchilikdan olish" : "Sotuvchi qilish"}
                                                                </DropdownMenuItem>
                                                                <DropdownMenuSeparator className="bg-white/[0.08] my-1" />
                                                                <DropdownMenuItem
                                                                    onClick={() => { setUserToDelete(u.id); setDeleteDialogOpen(true); }}
                                                                    className="rounded-lg cursor-pointer px-3 py-2.5 text-sm font-black flex items-center gap-3 text-red-500 hover:bg-red-950/30"
                                                                >
                                                                    <Trash2 className="h-4 w-4" />
                                                                    O'chirish
                                                                </DropdownMenuItem>
                                                            </>
                                                        )}
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Pagination */}
            {filteredUsers.length > 0 && (
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.06] px-4 py-3">
                    <AdminPagination
                        total={filteredUsers.length}
                        page={page}
                        pageSize={pageSize}
                        onPageChange={setPage}
                        onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
                    />
                </div>
            )}

            {/* Delete Dialog */}
            <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <AlertDialogContent className="bg-[#0e1829] border-white/[0.08] mx-4 rounded-2xl">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2 text-red-500">
                            <AlertTriangle className="h-5 w-5" />
                            Foydalanuvchini o'chirish
                        </AlertDialogTitle>
                        <AlertDialogDescription className="text-slate-400 pt-1">
                            Bu amalni qaytarib bo'lmaydi. Barcha ma'lumotlar butunlay o'chib ketadi. Davom etasizmi?
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="gap-2">
                        <AlertDialogCancel disabled={isDeleting} className="bg-white/[0.05] border-white/[0.08] text-slate-300 hover:bg-white/[0.08]">
                            Bekor qilish
                        </AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteUser} disabled={isDeleting} className="bg-red-600 hover:bg-red-700">
                            {isDeleting ? (
                                <div className="flex items-center gap-2">
                                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                    O'chirilmoqda...
                                </div>
                            ) : "O'chirish"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
