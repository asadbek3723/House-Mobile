import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
    Store, Search, Download, Eye, Ban, CheckCircle,
    TrendingUp, Package, Users, UserPlus
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { ExportModal } from "@/components/admin/ExportModal";
import { format } from "date-fns";
import { uz } from "date-fns/locale";

const PAGE_SIZE = 20;

function fmt(n: number) {
    return n.toLocaleString("uz-UZ");
}

export default function SellersAdmin() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [tab, setTab] = useState<"all" | "active" | "blocked" | "new">("all");
    const [exportOpen, setExportOpen] = useState(false);

    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, isLoading } = useQuery({
        queryKey: ["admin-sellers", tab, search, page],
        queryFn: async () => {
            const { data: sellers, error } = await supabase.rpc("get_profiles_with_role", {
                role_filter: "seller",
            });
            if (error) throw error;

            let filtered = sellers || [];

            if (search) {
                const s = search.toLowerCase();
                filtered = filtered.filter((u: any) =>
                    u.full_name?.toLowerCase().includes(s) ||
                    u.username?.toLowerCase().includes(s) ||
                    u.phone?.includes(s)
                );
            }

            if (tab === "active") filtered = filtered.filter((u: any) => !u.is_blocked);
            if (tab === "blocked") filtered = filtered.filter((u: any) => u.is_blocked);
            if (tab === "new") {
                const cutoff = new Date();
                cutoff.setDate(cutoff.getDate() - 30);
                filtered = filtered.filter((u: any) => new Date(u.updated_at) > cutoff);
            }

            const total = filtered.length;
            const paginated = filtered.slice(from, to + 1);

            return { sellers: paginated, total };
        },
    });

    const { data: statsData } = useQuery({
        queryKey: ["admin-sellers-stats"],
        queryFn: async () => {
            const { data: all } = await supabase.rpc("get_profiles_with_role", { role_filter: "seller" });
            const sellers = all || [];
            const total = sellers.length;
            const active = sellers.filter((s: any) => !s.is_blocked).length;
            const blocked = sellers.filter((s: any) => s.is_blocked).length;
            const cutoff = new Date();
            cutoff.setDate(cutoff.getDate() - 30);
            const newCount = sellers.filter((s: any) => new Date(s.updated_at) > cutoff).length;
            return { total, active, blocked, newCount };
        },
    });

    const blockMutation = useMutation({
        mutationFn: async ({ id, block }: { id: string; block: boolean }) => {
            const { error } = await supabase
                .from("profiles")
                .update({ is_blocked: block })
                .eq("id", id);
            if (error) throw error;
        },
        onSuccess: (_, { block }) => {
            toast.success(block ? "Sotuvchi bloklandi" : "Sotuvchi aktivlashtirildi");
            queryClient.invalidateQueries({ queryKey: ["admin-sellers"] });
            queryClient.invalidateQueries({ queryKey: ["admin-sellers-stats"] });
        },
        onError: () => toast.error("Xatolik yuz berdi"),
    });

    const sellers = data?.sellers || [];
    const total = data?.total || 0;

    const tabs = [
        { key: "all", label: "Barchasi" },
        { key: "active", label: "Aktiv" },
        { key: "blocked", label: "Bloklangan" },
        { key: "new", label: "Yangi (30 kun)" },
    ] as const;

    return (
        <div className="min-h-screen bg-[#070d1a] text-slate-100 p-4 lg:p-6 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-black text-slate-100">Sotuvchilar</h1>
                    <p className="text-slate-400 text-sm mt-0.5">Platforma sotuvchilarini boshqarish</p>
                </div>
                <button
                    onClick={() => setExportOpen(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] rounded-xl text-sm font-bold text-slate-300 transition-all"
                >
                    <Download className="h-4 w-4" />
                    Eksport
                </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                    { label: "Jami sotuvchilar", value: statsData?.total || 0, icon: Store, color: "indigo" },
                    { label: "Aktiv", value: statsData?.active || 0, icon: CheckCircle, color: "emerald" },
                    { label: "Bloklangan", value: statsData?.blocked || 0, icon: Ban, color: "red" },
                    { label: "Yangi (30 kun)", value: statsData?.newCount || 0, icon: UserPlus, color: "amber" },
                ].map((stat) => (
                    <div key={stat.label} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-slate-400 text-xs font-bold">{stat.label}</span>
                            <div className={`h-8 w-8 rounded-lg flex items-center justify-center
                                ${stat.color === "indigo" ? "bg-indigo-500/10 text-indigo-400" : ""}
                                ${stat.color === "emerald" ? "bg-emerald-500/10 text-emerald-400" : ""}
                                ${stat.color === "red" ? "bg-red-500/10 text-red-400" : ""}
                                ${stat.color === "amber" ? "bg-amber-500/10 text-amber-400" : ""}
                            `}>
                                <stat.icon className="h-4 w-4" />
                            </div>
                        </div>
                        <p className="text-2xl font-black text-slate-100">{fmt(stat.value)}</p>
                    </div>
                ))}
            </div>

            {/* Filters */}
            <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                        <input
                            type="text"
                            placeholder="Ism, username yoki telefon..."
                            value={search}
                            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                            className="w-full pl-9 pr-4 py-2.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50"
                        />
                    </div>
                </div>
                <div className="flex gap-1 flex-wrap">
                    {tabs.map((t) => (
                        <button
                            key={t.key}
                            onClick={() => { setTab(t.key); setPage(1); }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${tab === t.key
                                ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
                                : "text-slate-500 hover:text-slate-300 hover:bg-white/[0.04]"
                                }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Desktop Table */}
            <div className="hidden lg:block bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                <table className="w-full">
                    <thead>
                        <tr className="border-b border-white/[0.06]">
                            {["#", "Sotuvchi", "Telefon", "Status", "Amallar"].map((h) => (
                                <th key={h} className="text-left px-4 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider">{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? (
                            Array.from({ length: 5 }).map((_, i) => (
                                <tr key={i} className="border-b border-white/[0.04]">
                                    {Array.from({ length: 5 }).map((_, j) => (
                                        <td key={j} className="px-4 py-3">
                                            <div className="h-4 bg-white/[0.04] rounded animate-pulse" />
                                        </td>
                                    ))}
                                </tr>
                            ))
                        ) : sellers.length === 0 ? (
                            <tr><td colSpan={5} className="text-center py-12 text-slate-600">Sotuvchilar topilmadi</td></tr>
                        ) : sellers.map((seller: any, i: number) => (
                            <tr key={seller.id} className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors">
                                <td className="px-4 py-3 text-slate-600 text-xs">{from + i + 1}</td>
                                <td className="px-4 py-3">
                                    <div className="flex items-center gap-3">
                                        <div className="h-9 w-9 rounded-full bg-indigo-500/20 flex items-center justify-center shrink-0 overflow-hidden">
                                            {seller.avatar_url
                                                ? <img src={seller.avatar_url} alt="" className="h-full w-full object-cover" />
                                                : <span className="text-indigo-400 font-black text-xs">{seller.full_name?.charAt(0) || "S"}</span>
                                            }
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-slate-200">{seller.full_name || "—"}</p>
                                            <p className="text-xs text-slate-500">@{seller.username || "—"}</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-4 py-3 text-sm text-slate-400">{seller.phone || "—"}</td>
                                <td className="px-4 py-3">
                                    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold border ${seller.is_blocked
                                        ? "bg-red-500/10 text-red-400 border-red-500/20"
                                        : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                        }`}>
                                        {seller.is_blocked ? "Bloklangan" : "Aktiv"}
                                    </span>
                                </td>
                                <td className="px-4 py-3">
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => navigate(`/admin/sellers/${seller.id}`)}
                                            className="p-1.5 hover:bg-white/[0.06] rounded-lg text-slate-400 hover:text-slate-200 transition-all"
                                            title="Batafsil"
                                        >
                                            <Eye className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            onClick={() => blockMutation.mutate({ id: seller.id, block: !seller.is_blocked })}
                                            className={`p-1.5 hover:bg-white/[0.06] rounded-lg transition-all ${seller.is_blocked ? "text-emerald-400 hover:text-emerald-300" : "text-red-400 hover:text-red-300"}`}
                                            title={seller.is_blocked ? "Aktivlashtirish" : "Bloklash"}
                                        >
                                            {seller.is_blocked ? <CheckCircle className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Mobile List */}
            <div className="lg:hidden space-y-2">
                {isLoading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4 animate-pulse">
                            <div className="h-4 bg-white/[0.04] rounded w-1/2 mb-2" />
                            <div className="h-3 bg-white/[0.04] rounded w-1/3" />
                        </div>
                    ))
                ) : sellers.map((seller: any) => (
                    <div key={seller.id} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4">
                        <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-full bg-indigo-500/20 flex items-center justify-center overflow-hidden">
                                    {seller.avatar_url
                                        ? <img src={seller.avatar_url} alt="" className="h-full w-full object-cover" />
                                        : <span className="text-indigo-400 font-black text-sm">{seller.full_name?.charAt(0) || "S"}</span>
                                    }
                                </div>
                                <div>
                                    <p className="font-bold text-slate-200 text-sm">{seller.full_name || "—"}</p>
                                    <p className="text-xs text-slate-500">@{seller.username || "—"}</p>
                                </div>
                            </div>
                            <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${seller.is_blocked
                                ? "bg-red-500/10 text-red-400 border-red-500/20"
                                : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                }`}>
                                {seller.is_blocked ? "Bloklangan" : "Aktiv"}
                            </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mb-3">
                            <span>{seller.phone || "Telefon yo'q"}</span>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => navigate(`/admin/sellers/${seller.id}`)}
                                className="flex-1 py-2 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 rounded-xl text-xs font-bold text-indigo-400 transition-all"
                            >
                                Batafsil
                            </button>
                            <button
                                onClick={() => blockMutation.mutate({ id: seller.id, block: !seller.is_blocked })}
                                className={`flex-1 py-2 border rounded-xl text-xs font-bold transition-all ${seller.is_blocked
                                    ? "bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20 text-emerald-400"
                                    : "bg-red-500/10 hover:bg-red-500/20 border-red-500/20 text-red-400"
                                    }`}
                            >
                                {seller.is_blocked ? "Aktivlashtirish" : "Bloklash"}
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {total > PAGE_SIZE && (
                <AdminPagination
                    total={total}
                    page={page}
                    pageSize={PAGE_SIZE}
                    onPageChange={setPage}
                    onPageSizeChange={() => {}}
                />
            )}

            <ExportModal
                open={exportOpen}
                onClose={() => setExportOpen(false)}
                title="Sotuvchilar"
                filename="sotuvchilar"
                rows={sellers}
                columns={[
                    { key: "full_name", label: "Ism" },
                    { key: "username", label: "Username" },
                    { key: "phone", label: "Telefon" },
                    { key: "is_blocked", label: "Holat" },
                ]}
            />
        </div>
    );
}
