import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { applicationService } from "@/services/api/applications";
import {
    XCircle, Search, Clock, Phone,
    FileText, BadgeCheck,
    Store, Film, RefreshCw, ChevronRight
} from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { toast } from "sonner";
import { format } from "date-fns";
import { uz } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { AdminPagination, PageSize } from "@/components/admin/AdminPagination";

const STATUS_CONFIG = {
    approved: { label: "Tasdiqlandi", color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20", dot: "bg-emerald-400" },
    rejected: { label: "Rad etildi",  color: "bg-red-500/15 text-red-400 border-red-500/20",         dot: "bg-red-400"     },
    pending:  { label: "Kutilmoqda",  color: "bg-amber-500/15 text-amber-400 border-amber-500/20",   dot: "bg-amber-400"   },
} as const;

const TYPE_CONFIG = {
    seller:  { label: "Sotuvchi",  color: "bg-blue-500/15 text-blue-400 border-blue-500/20",  Icon: Store },
    blogger: { label: "Blogger",   color: "bg-purple-500/15 text-purple-400 border-purple-500/20", Icon: Film  },
} as const;

function getStatus(s: string) { return STATUS_CONFIG[s as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.pending; }
function getType(t: string) { return TYPE_CONFIG[t as keyof typeof TYPE_CONFIG] ?? TYPE_CONFIG.seller; }

const STATUS_TABS = [
    { key: "all",      label: "Barcha"      },
    { key: "pending",  label: "Kutilmoqda"  },
    { key: "approved", label: "Tasdiqlandi" },
    { key: "rejected", label: "Rad etildi"  },
] as const;

const TYPE_TABS = [
    { key: "all",     label: "Hammasi"   },
    { key: "seller",  label: "Sotuvchi"  },
    { key: "blogger", label: "Blogger"   },
] as const;

export default function ApplicationsAdmin() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [applications, setApplications] = useState<any[]>([]);
    const [filteredApps, setFilteredApps] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [typeFilter, setTypeFilter] = useState("all");
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState<PageSize>(20);

    useEffect(() => { fetchApplications(); }, []);

    const fetchApplications = async () => {
        try {
            setLoading(true);
            const data = await applicationService.getAllApplications();
            setApplications(data);
            setFilteredApps(data);
        } catch {
            toast.error("Arizalarni yuklashda xatolik");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let f = applications;
        if (searchQuery) f = f.filter(a =>
            a.fullName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            a.phone?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            a.user?.username?.toLowerCase().includes(searchQuery.toLowerCase())
        );
        if (statusFilter !== "all") f = f.filter(a => a.status === statusFilter);
        if (typeFilter !== "all") f = f.filter(a => a.type === typeFilter);
        setFilteredApps(f);
        setPage(1);
    }, [searchQuery, statusFilter, typeFilter, applications]);

    const handleAction = async (id: string, status: 'approved' | 'rejected') => {
        try {
            toast.loading("O'zgartirilmoqda...", { id: "app-action" });
            await applicationService.updateApplicationStatus(id, status);
            toast.success(status === 'approved' ? "Ariza tasdiqlandi" : "Ariza rad etildi", { id: "app-action" });
            setApplications(prev => prev.map(a => a.id === id ? { ...a, status } : a));
        } catch (error: any) {
            toast.error(error.message || "Xatolik yuz berdi", { id: "app-action" });
        }
    };

    const paginatedApps = filteredApps.slice((page - 1) * pageSize, page * pageSize);

    const pendingCount = applications.filter(a => a.status === 'pending').length;

    return (
        <div className="space-y-4 pb-6">
            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                        <div className="flex items-center gap-2 mb-0.5">
                            <h1 className="text-xl font-black text-slate-100 tracking-tight">Arizalar boshqaruvi</h1>
                            {pendingCount > 0 && (
                                <span className="bg-amber-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                                    {pendingCount}
                                </span>
                            )}
                        </div>
                        <p className="text-slate-500 text-xs">Sotuvchi va Blogger so'rovlari · {filteredApps.length} ta</p>
                    </div>
                    <button
                        onClick={fetchApplications}
                        disabled={loading}
                        className="h-9 w-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-center shrink-0 transition-colors"
                    >
                        <RefreshCw className={cn("h-4 w-4 text-slate-400", loading && "animate-spin")} />
                    </button>
                </div>

                {/* Search */}
                <div className="relative mb-3">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                    <input
                        placeholder="Ism, telefon yoki username bo'yicha qid..."
                        className="w-full bg-white/[0.05] border border-white/[0.08] text-slate-100 placeholder:text-slate-600 rounded-xl pl-9 pr-4 h-10 text-sm focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>

                {/* Status tabs */}
                <div className="flex items-center gap-1.5 p-1 bg-white/[0.04] rounded-xl mb-2">
                    {STATUS_TABS.map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setStatusFilter(tab.key)}
                            className={cn(
                                "flex-1 h-7 rounded-lg text-[11px] font-bold transition-all",
                                statusFilter === tab.key
                                    ? "bg-[#3C50E0] text-white"
                                    : "text-slate-500 hover:text-slate-300"
                            )}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Type tabs */}
                <div className="flex items-center gap-2">
                    {TYPE_TABS.map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setTypeFilter(tab.key)}
                            className={cn(
                                "h-7 px-3 rounded-lg text-[11px] font-bold border transition-all",
                                typeFilter === tab.key
                                    ? "bg-white/[0.1] text-slate-100 border-white/[0.2]"
                                    : "text-slate-500 border-white/[0.06] hover:border-white/[0.12]"
                            )}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* List */}
            {loading ? (
                <div className="space-y-2">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="animate-pulse bg-[#0e1829] rounded-2xl border border-white/[0.06] p-4 flex gap-3">
                            <div className="h-11 w-11 rounded-xl bg-white/[0.06] shrink-0" />
                            <div className="flex-1 space-y-2">
                                <div className="h-3 bg-white/[0.06] rounded-full w-1/2" />
                                <div className="h-2.5 bg-white/[0.04] rounded-full w-2/3" />
                                <div className="h-2 bg-white/[0.03] rounded-full w-full mt-2" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : filteredApps.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3 bg-[#0e1829] rounded-2xl border border-white/[0.06]">
                    <div className="h-14 w-14 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                        <FileText className="h-7 w-7 text-slate-700" />
                    </div>
                    <p className="text-slate-600 font-bold text-sm">Arizalar topilmadi</p>
                </div>
            ) : (
                <>
                    {/* Mobile cards */}
                    <div className="grid grid-cols-1 gap-3 lg:hidden">
                        {paginatedApps.map((app) => {
                            const st = getStatus(app.status);
                            const tp = getType(app.type);
                            const TypeIcon = tp.Icon;
                            return (
                                <div
                                    key={app.id}
                                    onClick={() => navigate(`/admin/applications/${app.id}`)}
                                    className="bg-[#0e1829] rounded-2xl border border-white/[0.06] p-4 cursor-pointer hover:border-white/[0.12] active:scale-[0.99] transition-all"
                                >
                                    {/* Top row */}
                                    <div className="flex items-start gap-3">
                                        <Avatar className="h-11 w-11 rounded-xl border border-white/[0.08] shrink-0">
                                            <AvatarImage src={app.user?.avatarUrl} />
                                            <AvatarFallback className="bg-[#3C50E0]/20 text-[#3C50E0] font-black text-base rounded-xl">
                                                {app.fullName?.charAt(0)}
                                            </AvatarFallback>
                                        </Avatar>

                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-[13px] font-black text-slate-100 truncate">{app.fullName}</span>
                                                <span className={cn("text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md border shrink-0", st.color)}>
                                                    {st.label}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                <span className="text-[11px] text-slate-600">@{app.user?.username || 'user'}</span>
                                                <span className="text-slate-700">·</span>
                                                <span className={cn("text-[10px] font-bold flex items-center gap-1 px-1.5 py-0.5 rounded border", tp.color)}>
                                                    <TypeIcon className="h-2.5 w-2.5" />
                                                    {tp.label}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Contact row */}
                                    <div className="flex items-center gap-3 mt-3 flex-wrap">
                                        <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                            <Phone className="h-3 w-3" />
                                            {app.phone}
                                        </span>
                                        {app.telegram && (
                                            <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                                <Send className="h-3 w-3" />
                                                {app.telegram}
                                            </span>
                                        )}
                                    </div>

                                    {/* Reason */}
                                    {app.reason && (
                                        <div className="mt-2.5 bg-white/[0.03] rounded-xl px-3 py-2 text-[11px] text-slate-500 italic line-clamp-2">
                                            "{app.reason}"
                                        </div>
                                    )}

                                    {/* Bottom row */}
                                    <div className="flex items-center justify-between mt-3">
                                        <span className="flex items-center gap-1 text-[10px] text-slate-700 font-medium">
                                            <Clock className="h-3 w-3" />
                                            {format(new Date(app.createdAt), "d-MMM, yyyy", { locale: uz })}
                                        </span>
                                        <span className="flex items-center gap-1 text-[11px] text-[#3C50E0] font-bold">
                                            Batafsil <ChevronRight className="h-3.5 w-3.5" />
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden lg:block bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-white/[0.06]">
                                    <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Ariza beruvchi</th>
                                    <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Turi</th>
                                    <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Holat</th>
                                    <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Telefon</th>
                                    <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Sana</th>
                                    <th className="text-right px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Amallar</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.04]">
                                {paginatedApps.map((app) => {
                                    const st = getStatus(app.status);
                                    const tp = getType(app.type);
                                    const TypeIcon = tp.Icon;
                                    return (
                                        <tr key={app.id} className="group hover:bg-white/[0.02] transition-colors">
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center gap-3">
                                                    <Avatar className="h-9 w-9 rounded-xl border border-white/[0.08] shrink-0">
                                                        <AvatarImage src={app.user?.avatarUrl} />
                                                        <AvatarFallback className="bg-[#3C50E0]/20 text-[#3C50E0] font-black text-sm rounded-xl">
                                                            {app.fullName?.charAt(0)}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <div>
                                                        <p className="text-[13px] font-bold text-slate-100">{app.fullName}</p>
                                                        <p className="text-[11px] text-slate-600">@{app.user?.username || 'user'}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <span className={cn("text-[10px] font-bold flex items-center gap-1.5 w-fit px-2 py-1 rounded-lg border", tp.color)}>
                                                    <TypeIcon className="h-3 w-3" />
                                                    {tp.label}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <span className={cn("text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md border", st.color)}>
                                                    {st.label}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <span className="text-[12px] text-slate-500 flex items-center gap-1.5">
                                                    <Phone className="h-3 w-3" />
                                                    {app.phone}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <span className="text-[11px] text-slate-600">
                                                    {format(new Date(app.createdAt), "d-MMM, yyyy", { locale: uz })}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center gap-2 justify-end">
                                                    {app.status === 'pending' && (
                                                        <>
                                                            <button
                                                                onClick={() => handleAction(app.id, 'rejected')}
                                                                className="h-7 px-2.5 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 text-[11px] font-bold transition-all flex items-center gap-1"
                                                            >
                                                                <XCircle className="h-3 w-3" /> Rad
                                                            </button>
                                                            <button
                                                                onClick={() => handleAction(app.id, 'approved')}
                                                                className="h-7 px-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 hover:bg-emerald-500/25 text-[11px] font-bold transition-all flex items-center gap-1"
                                                            >
                                                                <BadgeCheck className="h-3 w-3" /> Tasdiqlash
                                                            </button>
                                                        </>
                                                    )}
                                                    <button
                                                        onClick={() => navigate(`/admin/applications/${app.id}`)}
                                                        className="h-7 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.08] text-slate-400 text-[11px] font-bold transition-all flex items-center gap-1"
                                                    >
                                                        <ChevronRight className="h-3.5 w-3.5" /> Batafsil
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {/* Pagination */}
            {filteredApps.length > 0 && (
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.06] px-4 py-3">
                    <AdminPagination
                        total={filteredApps.length}
                        page={page}
                        pageSize={pageSize}
                        onPageChange={setPage}
                        onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
                    />
                </div>
            )}

        </div>
    );
}
