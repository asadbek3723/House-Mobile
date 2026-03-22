import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Search, Download, CheckCircle, XCircle, Pause, Play, Eye, X, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { ExportModal } from "@/components/admin/ExportModal";
import { format } from "date-fns";
import { uz } from "date-fns/locale";

const PAGE_SIZE = 20;

const STATUS_COLORS: Record<string, string> = {
    pending: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    active: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    paused: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    completed: "bg-slate-500/10 text-slate-400 border-slate-500/20",
    rejected: "bg-red-500/10 text-red-400 border-red-500/20",
};

const STATUS_LABELS: Record<string, string> = {
    pending: "Kutilmoqda",
    active: "Aktiv",
    paused: "Pauza",
    completed: "Tugagan",
    rejected: "Rad etilgan",
};

export default function AdCampaignsAdmin() {
    const queryClient = useQueryClient();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [tab, setTab] = useState<"pending" | "active" | "completed" | "rejected" | "all">("pending");
    const [exportOpen, setExportOpen] = useState(false);
    const [detailCampaign, setDetailCampaign] = useState<any>(null);
    const [adminNote, setAdminNote] = useState("");

    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, isLoading } = useQuery({
        queryKey: ["admin-ad-campaigns", tab, search, page],
        queryFn: async () => {
            let query = supabase
                .from("ad_campaigns")
                .select("*", { count: "exact" })
                .order("created_at", { ascending: false });

            if (tab !== "all") query = query.eq("status", tab);
            if (search) query = query.ilike("title", `%${search}%`);

            const { data, count, error } = await query.range(from, to);
            if (error) throw error;
            return { campaigns: data || [], total: count || 0 };
        },
    });

    const { data: stats } = useQuery({
        queryKey: ["admin-ad-campaigns-stats"],
        queryFn: async () => {
            const { data } = await supabase.from("ad_campaigns").select("status, budget");
            const all = data || [];
            return {
                pending: all.filter((c: any) => c.status === "pending").length,
                active: all.filter((c: any) => c.status === "active").length,
                completed: all.filter((c: any) => c.status === "completed").length,
                revenue: all.filter((c: any) => c.status === "completed").reduce((s: number, c: any) => s + (c.budget || 0), 0),
            };
        },
    });

    const updateMutation = useMutation({
        mutationFn: async ({ id, status, note }: { id: string; status: string; note?: string }) => {
            const { error } = await supabase
                .from("ad_campaigns")
                .update({ status, ...(note ? { admin_note: note } : {}) })
                .eq("id", id);
            if (error) throw error;
        },
        onSuccess: (_, { status }) => {
            const msgs: Record<string, string> = {
                active: "Kampaniya tasdiqlandi",
                rejected: "Kampaniya rad etildi",
                paused: "Kampaniya to'xtatildi",
            };
            toast.success(msgs[status] || "Holat yangilandi");
            queryClient.invalidateQueries({ queryKey: ["admin-ad-campaigns"] });
            queryClient.invalidateQueries({ queryKey: ["admin-ad-campaigns-stats"] });
            setDetailCampaign(null);
        },
        onError: () => toast.error("Xatolik"),
    });

    const campaigns = data?.campaigns || [];
    const total = data?.total || 0;

    const tabs = [
        { key: "pending", label: "Kutilmoqda" },
        { key: "active", label: "Aktiv" },
        { key: "completed", label: "Tugagan" },
        { key: "rejected", label: "Rad etilgan" },
        { key: "all", label: "Barchasi" },
    ] as const;

    return (
        <div className="min-h-screen bg-[#070d1a] text-slate-100 p-4 lg:p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-black">Reklama kampaniyalar</h1>
                    <p className="text-slate-400 text-sm mt-0.5">Reklama kampaniyalarini boshqarish</p>
                </div>
                <button onClick={() => setExportOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] rounded-xl text-sm font-bold text-slate-300 transition-all">
                    <Download className="h-4 w-4" /> Eksport
                </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                    { label: "Tasdiqlash kutilmoqda", value: stats?.pending || 0, color: "amber" },
                    { label: "Aktiv kampaniyalar", value: stats?.active || 0, color: "emerald" },
                    { label: "Tugagan", value: stats?.completed || 0, color: "slate" },
                    { label: "Platforma daromadi", value: `${(stats?.revenue || 0).toLocaleString()} so'm`, raw: true, color: "indigo" },
                ].map((s) => (
                    <div key={s.label} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4">
                        <p className="text-slate-500 text-xs font-bold mb-2">{s.label}</p>
                        <p className={`text-xl font-black ${s.color === "amber" ? "text-amber-400" : s.color === "emerald" ? "text-emerald-400" : s.color === "indigo" ? "text-indigo-400" : "text-slate-300"}`}>
                            {s.raw ? s.value : Number(s.value).toLocaleString()}
                        </p>
                    </div>
                ))}
            </div>

            {/* Filters */}
            <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4 space-y-3">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                    <input type="text" placeholder="Kampaniya nomi..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                        className="w-full pl-9 pr-4 py-2.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50" />
                </div>
                <div className="flex gap-1 flex-wrap">
                    {tabs.map((t) => (
                        <button key={t.key} onClick={() => { setTab(t.key); setPage(1); }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${tab === t.key ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30" : "text-slate-500 hover:text-slate-300 hover:bg-white/[0.04]"}`}>
                            {t.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Table */}
            <div className="hidden lg:block bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                <table className="w-full">
                    <thead>
                        <tr className="border-b border-white/[0.06]">
                            {["#", "Kampaniya", "Byudjet", "Sana", "Holat", "Amallar"].map((h) => (
                                <th key={h} className="text-left px-4 py-3 text-xs font-bold text-slate-500">{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? (
                            Array.from({ length: 5 }).map((_, i) => (
                                <tr key={i} className="border-b border-white/[0.04]">
                                    {Array.from({ length: 6 }).map((_, j) => (<td key={j} className="px-4 py-3"><div className="h-4 bg-white/[0.04] rounded animate-pulse" /></td>))}
                                </tr>
                            ))
                        ) : campaigns.length === 0 ? (
                            <tr><td colSpan={6} className="text-center py-12 text-slate-600">Kampaniyalar topilmadi</td></tr>
                        ) : campaigns.map((c: any, i: number) => (
                            <tr key={c.id} className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors">
                                <td className="px-4 py-3 text-slate-600 text-xs">{from + i + 1}</td>
                                <td className="px-4 py-3">
                                    <p className="text-sm font-bold text-slate-200">{c.title || "—"}</p>
                                    <p className="text-xs text-slate-500 mt-0.5">{c.description?.slice(0, 50)}...</p>
                                </td>
                                <td className="px-4 py-3 text-sm font-bold text-slate-200">{Number(c.budget || 0).toLocaleString()} so'm</td>
                                <td className="px-4 py-3 text-xs text-slate-400">
                                    {c.created_at ? format(new Date(c.created_at), "dd MMM yyyy", { locale: uz }) : "—"}
                                </td>
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${STATUS_COLORS[c.status] || "bg-slate-500/10 text-slate-400 border-slate-500/20"}`}>
                                        {STATUS_LABELS[c.status] || c.status}
                                    </span>
                                </td>
                                <td className="px-4 py-3">
                                    <div className="flex items-center gap-1">
                                        <button onClick={() => { setDetailCampaign(c); setAdminNote(c.admin_note || ""); }} className="p-1.5 hover:bg-white/[0.06] rounded-lg text-slate-400 hover:text-slate-200 transition-all">
                                            <Eye className="h-3.5 w-3.5" />
                                        </button>
                                        {c.status === "pending" && (
                                            <>
                                                <button onClick={() => updateMutation.mutate({ id: c.id, status: "active" })} className="p-1.5 hover:bg-white/[0.06] rounded-lg text-emerald-400 hover:text-emerald-300 transition-all" title="Tasdiqlash">
                                                    <CheckCircle className="h-3.5 w-3.5" />
                                                </button>
                                                <button onClick={() => updateMutation.mutate({ id: c.id, status: "rejected" })} className="p-1.5 hover:bg-white/[0.06] rounded-lg text-red-400 hover:text-red-300 transition-all" title="Rad etish">
                                                    <XCircle className="h-3.5 w-3.5" />
                                                </button>
                                            </>
                                        )}
                                        {c.status === "active" && (
                                            <button onClick={() => updateMutation.mutate({ id: c.id, status: "paused" })} className="p-1.5 hover:bg-white/[0.06] rounded-lg text-blue-400 hover:text-blue-300 transition-all" title="To'xtatish">
                                                <Pause className="h-3.5 w-3.5" />
                                            </button>
                                        )}
                                        {c.status === "paused" && (
                                            <button onClick={() => updateMutation.mutate({ id: c.id, status: "active" })} className="p-1.5 hover:bg-white/[0.06] rounded-lg text-emerald-400 transition-all" title="Davom ettirish">
                                                <Play className="h-3.5 w-3.5" />
                                            </button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Mobile */}
            <div className="lg:hidden space-y-2">
                {campaigns.map((c: any) => (
                    <div key={c.id} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                            <p className="font-bold text-slate-200 text-sm">{c.title || "—"}</p>
                            <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${STATUS_COLORS[c.status] || "bg-slate-500/10 text-slate-400 border-slate-500/20"}`}>{STATUS_LABELS[c.status] || c.status}</span>
                        </div>
                        <p className="text-xs text-slate-500">Byudjet: <span className="text-slate-300 font-bold">{Number(c.budget || 0).toLocaleString()} so'm</span></p>
                    </div>
                ))}
            </div>

            {total > PAGE_SIZE && (
                <AdminPagination total={total} page={page} pageSize={PAGE_SIZE} onPageChange={setPage} onPageSizeChange={() => {}} />
            )}

            {/* Detail Modal */}
            {detailCampaign && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
                    <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 max-w-lg w-full space-y-4 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between">
                            <h3 className="font-black text-slate-100">Kampaniya tafsiloti</h3>
                            <button onClick={() => setDetailCampaign(null)} className="text-slate-500 hover:text-slate-300"><X className="h-5 w-5" /></button>
                        </div>
                        <div className="space-y-2">
                            <p className="text-lg font-black text-slate-100">{detailCampaign.title}</p>
                            <p className="text-sm text-slate-400">{detailCampaign.description}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="bg-white/[0.03] rounded-xl p-3">
                                <p className="text-xs text-slate-500 mb-1">Byudjet</p>
                                <p className="font-bold text-slate-200">{Number(detailCampaign.budget || 0).toLocaleString()} so'm</p>
                            </div>
                            <div className="bg-white/[0.03] rounded-xl p-3">
                                <p className="text-xs text-slate-500 mb-1">Holat</p>
                                <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${STATUS_COLORS[detailCampaign.status]}`}>{STATUS_LABELS[detailCampaign.status]}</span>
                            </div>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Admin izohi</label>
                            <textarea value={adminNote} onChange={(e) => setAdminNote(e.target.value)}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50 resize-none h-20"
                                placeholder="Izoh qoldiring..." />
                        </div>
                        {detailCampaign.status === "pending" && (
                            <div className="flex gap-2">
                                <button onClick={() => updateMutation.mutate({ id: detailCampaign.id, status: "rejected", note: adminNote })}
                                    className="flex-1 py-2.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-xl text-sm font-bold text-red-400 transition-all">Rad etish</button>
                                <button onClick={() => updateMutation.mutate({ id: detailCampaign.id, status: "active", note: adminNote })}
                                    className="flex-1 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 rounded-xl text-sm font-bold text-emerald-400 transition-all">Tasdiqlash</button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} title="Reklama kampaniyalar" filename="reklama-kampaniyalar" rows={campaigns}
                columns={[{ key: "title", label: "Nomi" }, { key: "budget", label: "Byudjet" }, { key: "status", label: "Holat" }]} />
        </div>
    );
}
