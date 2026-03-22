import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Wallet, Search, Download, CheckCircle, XCircle, RefreshCw, X, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { ExportModal } from "@/components/admin/ExportModal";
import { format, startOfDay, endOfDay } from "date-fns";
import { uz } from "date-fns/locale";

const PAGE_SIZE = 20;

const STATUS_COLORS: Record<string, string> = {
    pending: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    sms_sent: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    sms_verified: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
    processing: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    completed: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    failed: "bg-red-500/10 text-red-400 border-red-500/20",
    cancelled: "bg-slate-500/10 text-slate-400 border-slate-500/20",
};

const STATUS_LABELS: Record<string, string> = {
    pending: "Kutilmoqda",
    sms_sent: "SMS yuborildi",
    sms_verified: "SMS tasdiqlandi",
    processing: "Jarayonda",
    completed: "Yakunlandi",
    failed: "Muvaffaqiyatsiz",
    cancelled: "Bekor qilindi",
};

export default function WithdrawalsAdmin() {
    const queryClient = useQueryClient();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [tab, setTab] = useState<"all" | "seller" | "blogger" | "failed">("all");
    const [exportOpen, setExportOpen] = useState(false);
    const [detailModal, setDetailModal] = useState<any>(null);
    const [adminNote, setAdminNote] = useState("");

    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, isLoading } = useQuery({
        queryKey: ["admin-withdrawals", tab, search, page],
        queryFn: async () => {
            let query = supabase
                .from("withdrawals")
                .select("*", { count: "exact" })
                .order("created_at", { ascending: false });

            if (tab === "seller") query = query.eq("user_type", "seller");
            else if (tab === "blogger") query = query.eq("user_type", "blogger");
            else if (tab === "failed") query = query.eq("status", "failed");

            const { data, count, error } = await query.range(from, to);
            if (error) throw error;
            return { withdrawals: data || [], total: count || 0 };
        },
    });

    const { data: stats } = useQuery({
        queryKey: ["admin-withdrawals-stats"],
        queryFn: async () => {
            const today = new Date();
            const { data: todayData } = await supabase
                .from("withdrawals")
                .select("amount, status")
                .gte("created_at", startOfDay(today).toISOString())
                .lte("created_at", endOfDay(today).toISOString());

            const { data: allData } = await supabase
                .from("withdrawals")
                .select("amount, status");

            const todayCompleted = (todayData || []).filter((w: any) => w.status === "completed");
            const problematic = (allData || []).filter((w: any) => w.status === "failed").length;
            const monthTotal = (allData || []).filter((w: any) => w.status === "completed").reduce((s: number, w: any) => s + (w.amount || 0), 0);

            return {
                todayCount: todayCompleted.length,
                todayAmount: todayCompleted.reduce((s: number, w: any) => s + (w.amount || 0), 0),
                problematic,
                monthTotal,
            };
        },
    });

    const updateMutation = useMutation({
        mutationFn: async ({ id, status, note }: { id: string; status: string; note?: string }) => {
            const { error } = await supabase
                .from("withdrawals")
                .update({ status, ...(note ? { admin_note: note } : {}), ...(status === "completed" ? { completed_at: new Date().toISOString() } : {}) })
                .eq("id", id);
            if (error) throw error;
        },
        onSuccess: () => {
            toast.success("Holat yangilandi");
            queryClient.invalidateQueries({ queryKey: ["admin-withdrawals"] });
            queryClient.invalidateQueries({ queryKey: ["admin-withdrawals-stats"] });
            setDetailModal(null);
        },
        onError: () => toast.error("Xatolik"),
    });

    const withdrawals = data?.withdrawals || [];
    const total = data?.total || 0;

    const tabs = [
        { key: "all", label: "Barchasi" },
        { key: "seller", label: "Sotuvchi" },
        { key: "blogger", label: "Blogger" },
        { key: "failed", label: "Muammo" },
    ] as const;

    return (
        <div className="min-h-screen bg-[#070d1a] text-slate-100 p-4 lg:p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-black">Chiqimlar</h1>
                    <p className="text-slate-400 text-sm mt-0.5">Pul yechish so'rovlarini kuzatish (faqat monitoring)</p>
                </div>
                <button onClick={() => setExportOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] rounded-xl text-sm font-bold text-slate-300 transition-all">
                    <Download className="h-4 w-4" /> Eksport
                </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                    { label: "Bugun yakunlangan", value: `${stats?.todayCount || 0} ta / ${(stats?.todayAmount || 0).toLocaleString()} so'm`, raw: true, color: "emerald" },
                    { label: "Muammoli", value: stats?.problematic || 0, color: "red" },
                    { label: "Bu oy jami", value: `${(stats?.monthTotal || 0).toLocaleString()} so'm`, raw: true, color: "indigo" },
                    { label: "Jami so'rovlar", value: total, color: "slate" },
                ].map((s) => (
                    <div key={s.label} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4">
                        <p className="text-slate-500 text-xs font-bold mb-2">{s.label}</p>
                        <p className={`text-sm font-black ${s.color === "emerald" ? "text-emerald-400" : s.color === "red" ? "text-red-400" : s.color === "indigo" ? "text-indigo-400" : "text-slate-300"}`}>
                            {s.raw ? s.value : Number(s.value).toLocaleString()}
                        </p>
                    </div>
                ))}
            </div>

            {/* Filters */}
            <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4 space-y-3">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                    <input type="text" placeholder="Karta raqami yoki foydalanuvchi..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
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

            {/* Desktop Table */}
            <div className="hidden lg:block bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                <table className="w-full">
                    <thead>
                        <tr className="border-b border-white/[0.06]">
                            {["#", "Foydalanuvchi ID", "Turi", "Miqdor", "Karta", "SMS", "Sana", "Holat", "Amallar"].map((h) => (
                                <th key={h} className="text-left px-4 py-3 text-xs font-bold text-slate-500">{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? (
                            Array.from({ length: 5 }).map((_, i) => (
                                <tr key={i} className="border-b border-white/[0.04]">
                                    {Array.from({ length: 9 }).map((_, j) => (<td key={j} className="px-4 py-3"><div className="h-4 bg-white/[0.04] rounded animate-pulse" /></td>))}
                                </tr>
                            ))
                        ) : withdrawals.length === 0 ? (
                            <tr><td colSpan={9} className="text-center py-12 text-slate-600">So'rovlar topilmadi</td></tr>
                        ) : withdrawals.map((w: any, i: number) => (
                            <tr key={w.id} className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors">
                                <td className="px-4 py-3 text-slate-600 text-xs">{from + i + 1}</td>
                                <td className="px-4 py-3 text-xs font-mono text-slate-500">{w.user_id?.slice(0, 8)}…</td>
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${w.user_type === "seller" ? "bg-blue-500/10 text-blue-400 border-blue-500/20" : "bg-violet-500/10 text-violet-400 border-violet-500/20"}`}>
                                        {w.user_type === "seller" ? "Sotuvchi" : "Blogger"}
                                    </span>
                                </td>
                                <td className="px-4 py-3 text-sm font-bold text-slate-200">{Number(w.amount || 0).toLocaleString()} so'm</td>
                                <td className="px-4 py-3 text-xs font-mono text-slate-400">{w.card_number?.slice(-4) ? `**** ${w.card_number.slice(-4)}` : "—"}</td>
                                <td className="px-4 py-3">
                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${w.sms_verified ? "bg-emerald-500/10 text-emerald-400" : "bg-slate-500/10 text-slate-500"}`}>
                                        {w.sms_verified ? "✓" : "✗"}
                                    </span>
                                </td>
                                <td className="px-4 py-3 text-xs text-slate-500">{w.created_at ? format(new Date(w.created_at), "dd MMM", { locale: uz }) : "—"}</td>
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${STATUS_COLORS[w.status] || "bg-slate-500/10 text-slate-400 border-slate-500/20"}`}>
                                        {STATUS_LABELS[w.status] || w.status}
                                    </span>
                                </td>
                                <td className="px-4 py-3">
                                    {w.status === "failed" && (
                                        <button onClick={() => { setDetailModal(w); setAdminNote(w.admin_note || ""); }} className="p-1.5 hover:bg-white/[0.06] rounded-lg text-slate-400 hover:text-slate-200 transition-all">
                                            <RefreshCw className="h-3.5 w-3.5" />
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Mobile */}
            <div className="lg:hidden space-y-2">
                {withdrawals.map((w: any) => (
                    <div key={w.id} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                            <p className="font-bold text-slate-200 text-sm">{Number(w.amount || 0).toLocaleString()} so'm</p>
                            <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${STATUS_COLORS[w.status] || "bg-slate-500/10 text-slate-400 border-slate-500/20"}`}>{STATUS_LABELS[w.status] || w.status}</span>
                        </div>
                        <p className="text-xs text-slate-500">Karta: <span className="font-mono">{w.card_number ? `**** ${w.card_number.slice(-4)}` : "—"}</span></p>
                    </div>
                ))}
            </div>

            {total > PAGE_SIZE && (
                <AdminPagination total={total} page={page} pageSize={PAGE_SIZE} onPageChange={setPage} onPageSizeChange={() => {}} />
            )}

            {/* Problematic Modal */}
            {detailModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
                    <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 max-w-md w-full space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-black text-slate-100">Muammoli so'rov</h3>
                            <button onClick={() => setDetailModal(null)} className="text-slate-500 hover:text-slate-300"><X className="h-5 w-5" /></button>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="bg-white/[0.03] rounded-xl p-3">
                                <p className="text-xs text-slate-500 mb-1">Miqdor</p>
                                <p className="font-bold text-slate-200">{Number(detailModal.amount).toLocaleString()} so'm</p>
                            </div>
                            <div className="bg-white/[0.03] rounded-xl p-3">
                                <p className="text-xs text-slate-500 mb-1">Karta</p>
                                <p className="font-mono text-slate-200 text-sm">{detailModal.card_number}</p>
                            </div>
                        </div>
                        {detailModal.failure_reason && (
                            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                                <p className="text-xs text-red-400 font-bold">Sabab: {detailModal.failure_reason}</p>
                            </div>
                        )}
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Admin izohi</label>
                            <textarea value={adminNote} onChange={(e) => setAdminNote(e.target.value)}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50 resize-none h-16"
                                placeholder="Izoh..." />
                        </div>
                        <div className="flex gap-2">
                            <button onClick={() => updateMutation.mutate({ id: detailModal.id, status: "cancelled", note: adminNote })}
                                className="flex-1 py-2.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-xl text-sm font-bold text-red-400 transition-all">Rad etish</button>
                            <button onClick={() => updateMutation.mutate({ id: detailModal.id, status: "completed", note: adminNote })}
                                className="flex-1 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 rounded-xl text-sm font-bold text-emerald-400 transition-all">Yakunlash</button>
                        </div>
                    </div>
                </div>
            )}

            <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} title="Chiqimlar" filename="chiqimlar" rows={withdrawals}
                columns={[{ key: "user_id", label: "Foydalanuvchi" }, { key: "user_type", label: "Turi" }, { key: "amount", label: "Miqdor" }, { key: "status", label: "Holat" }]} />
        </div>
    );
}
