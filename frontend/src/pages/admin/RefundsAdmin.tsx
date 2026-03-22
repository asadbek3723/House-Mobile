import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Search, Download, CheckCircle, XCircle, X, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { ExportModal } from "@/components/admin/ExportModal";
import { format, differenceInHours } from "date-fns";
import { uz } from "date-fns/locale";

const PAGE_SIZE = 20;

const STATUS_COLORS: Record<string, string> = {
    pending: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    approved: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    rejected: "bg-red-500/10 text-red-400 border-red-500/20",
    expired: "bg-slate-500/10 text-slate-400 border-slate-500/20",
};

const STATUS_LABELS: Record<string, string> = {
    pending: "Kutilmoqda",
    approved: "Tasdiqlangan",
    rejected: "Rad etilgan",
    expired: "Muddati o'tgan",
};

const REASON_LABELS: Record<string, string> = {
    defective: "Nosoz mahsulot",
    wrong_item: "Noto'g'ri mahsulot",
    not_as_described: "Tavsifga mos kelmaydi",
    changed_mind: "Fikr o'zgardi",
    other: "Boshqa",
};

function TimeLeft({ deadline }: { deadline: string | null }) {
    if (!deadline) return <span className="text-slate-600 text-xs">—</span>;
    const hoursLeft = differenceInHours(new Date(deadline), new Date());
    if (hoursLeft <= 0) return <span className="text-slate-500 text-xs font-bold">O'tgan</span>;
    const color = hoursLeft > 24 ? "text-emerald-400" : hoursLeft > 0 ? "text-amber-400" : "text-red-400";
    return <span className={`text-xs font-bold ${color}`}>{hoursLeft}s qoldi</span>;
}

export default function RefundsAdmin() {
    const queryClient = useQueryClient();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [tab, setTab] = useState<"pending" | "approved" | "rejected" | "expired" | "all">("pending");
    const [exportOpen, setExportOpen] = useState(false);
    const [detailRefund, setDetailRefund] = useState<any>(null);
    const [adminNote, setAdminNote] = useState("");

    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, isLoading } = useQuery({
        queryKey: ["admin-refunds", tab, search, page],
        queryFn: async () => {
            let query = supabase
                .from("refunds")
                .select("*", { count: "exact" })
                .order("created_at", { ascending: false });

            if (tab !== "all") query = query.eq("status", tab);

            const { data, count, error } = await query.range(from, to);
            if (error) throw error;
            return { refunds: data || [], total: count || 0 };
        },
    });

    const { data: stats } = useQuery({
        queryKey: ["admin-refunds-stats"],
        queryFn: async () => {
            const { data } = await supabase.from("refunds").select("status, buyer_gets");
            const all = data || [];
            const today = new Date().toDateString();
            return {
                pending: all.filter((r: any) => r.status === "pending").length,
                approvedToday: all.filter((r: any) => r.status === "approved" && new Date(r.updated_at || "").toDateString() === today).length,
                rejectedToday: all.filter((r: any) => r.status === "rejected" && new Date(r.updated_at || "").toDateString() === today).length,
                totalRefunded: all.filter((r: any) => r.status === "approved").reduce((s: number, r: any) => s + (r.buyer_gets || 0), 0),
            };
        },
    });

    const processMutation = useMutation({
        mutationFn: async ({ id, action, note }: { id: string; action: "approve" | "reject"; note: string }) => {
            const user = (await supabase.auth.getUser()).data.user;
            const { error } = await supabase.rpc("process_refund", {
                p_refund_id: id,
                p_action: action,
                p_reviewer_id: user?.id,
                p_note: note || null,
            });
            if (error) throw error;
        },
        onSuccess: (_, { action }) => {
            toast.success(action === "approve" ? "Qaytarish tasdiqlandi" : "Qaytarish rad etildi");
            queryClient.invalidateQueries({ queryKey: ["admin-refunds"] });
            queryClient.invalidateQueries({ queryKey: ["admin-refunds-stats"] });
            setDetailRefund(null);
        },
        onError: (e: Error) => toast.error(e.message),
    });

    const refunds = data?.refunds || [];
    const total = data?.total || 0;

    const tabs = [
        { key: "pending", label: "Kutilmoqda" },
        { key: "approved", label: "Tasdiqlangan" },
        { key: "rejected", label: "Rad etilgan" },
        { key: "expired", label: "Muddati o'tgan" },
        { key: "all", label: "Barchasi" },
    ] as const;

    return (
        <div className="min-h-screen bg-[#070d1a] text-slate-100 p-4 lg:p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-black">Qaytarishlar</h1>
                    <p className="text-slate-400 text-sm mt-0.5">Pul qaytarish so'rovlarini boshqarish</p>
                </div>
                <button onClick={() => setExportOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] rounded-xl text-sm font-bold text-slate-300 transition-all">
                    <Download className="h-4 w-4" /> Eksport
                </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                    { label: "Kutilmoqda", value: stats?.pending || 0, color: "amber" },
                    { label: "Bugun tasdiqlangan", value: stats?.approvedToday || 0, color: "emerald" },
                    { label: "Bugun rad etilgan", value: stats?.rejectedToday || 0, color: "red" },
                    { label: "Jami qaytarilgan", value: `${(stats?.totalRefunded || 0).toLocaleString()} so'm`, raw: true, color: "indigo" },
                ].map((s) => (
                    <div key={s.label} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4">
                        <p className="text-slate-500 text-xs font-bold mb-2">{s.label}</p>
                        <p className={`text-lg font-black ${s.color === "amber" ? "text-amber-400" : s.color === "emerald" ? "text-emerald-400" : s.color === "red" ? "text-red-400" : "text-indigo-400"}`}>
                            {s.raw ? s.value : Number(s.value).toLocaleString()}
                        </p>
                    </div>
                ))}
            </div>

            {/* Filters */}
            <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4 space-y-3">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                    <input type="text" placeholder="Buyurtma ID yoki sabab..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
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
                            {["#", "Buyurtma", "Sabab", "Summa", "30% chegirma", "Xaridor oladi", "Muddat", "Holat", "Amallar"].map((h) => (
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
                        ) : refunds.length === 0 ? (
                            <tr><td colSpan={9} className="text-center py-12 text-slate-600">Qaytarishlar topilmadi</td></tr>
                        ) : refunds.map((r: any, i: number) => (
                            <tr key={r.id} className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors cursor-pointer" onClick={() => { setDetailRefund(r); setAdminNote(r.reviewer_note || ""); }}>
                                <td className="px-4 py-3 text-slate-600 text-xs">{from + i + 1}</td>
                                <td className="px-4 py-3 text-xs font-mono text-slate-500">{r.order_id?.slice(0, 8)}…</td>
                                <td className="px-4 py-3">
                                    <span className="px-2 py-1 rounded-lg text-xs font-bold bg-white/[0.04] text-slate-400">
                                        {REASON_LABELS[r.reason_category] || r.reason_category || "—"}
                                    </span>
                                </td>
                                <td className="px-4 py-3 text-sm font-bold text-slate-200">{Number(r.order_amount || 0).toLocaleString()}</td>
                                <td className="px-4 py-3 text-sm text-red-400 font-bold">-{Number(r.deduction_amt || 0).toLocaleString()}</td>
                                <td className="px-4 py-3 text-sm text-emerald-400 font-bold">{Number(r.buyer_gets || 0).toLocaleString()}</td>
                                <td className="px-4 py-3"><TimeLeft deadline={r.refund_deadline} /></td>
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${STATUS_COLORS[r.status]}`}>{STATUS_LABELS[r.status]}</span>
                                </td>
                                <td className="px-4 py-3">
                                    {r.status === "pending" && (
                                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                            <button onClick={() => processMutation.mutate({ id: r.id, action: "approve", note: "" })}
                                                className="p-1.5 hover:bg-white/[0.06] rounded-lg text-emerald-400 transition-all">
                                                <CheckCircle className="h-3.5 w-3.5" />
                                            </button>
                                            <button onClick={() => processMutation.mutate({ id: r.id, action: "reject", note: "" })}
                                                className="p-1.5 hover:bg-white/[0.06] rounded-lg text-red-400 transition-all">
                                                <XCircle className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Mobile */}
            <div className="lg:hidden space-y-2">
                {refunds.map((r: any) => (
                    <div key={r.id} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4 space-y-2 cursor-pointer" onClick={() => { setDetailRefund(r); setAdminNote(r.reviewer_note || ""); }}>
                        <div className="flex items-center justify-between">
                            <p className="font-bold text-slate-200 text-sm">{Number(r.order_amount || 0).toLocaleString()} so'm</p>
                            <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${STATUS_COLORS[r.status]}`}>{STATUS_LABELS[r.status]}</span>
                        </div>
                        <p className="text-xs text-slate-500">{REASON_LABELS[r.reason_category] || "—"}</p>
                        <div className="flex items-center justify-between">
                            <span className="text-xs text-emerald-400">Qaytarish: {Number(r.buyer_gets || 0).toLocaleString()} so'm</span>
                            <TimeLeft deadline={r.refund_deadline} />
                        </div>
                    </div>
                ))}
            </div>

            {total > PAGE_SIZE && (
                <AdminPagination total={total} page={page} pageSize={PAGE_SIZE} onPageChange={setPage} onPageSizeChange={() => {}} />
            )}

            {/* Detail Modal */}
            {detailRefund && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
                    <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 max-w-lg w-full space-y-4 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between">
                            <h3 className="font-black text-slate-100">Qaytarish tafsiloti</h3>
                            <button onClick={() => setDetailRefund(null)} className="text-slate-500 hover:text-slate-300"><X className="h-5 w-5" /></button>
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                            <div className="bg-white/[0.03] rounded-xl p-3">
                                <p className="text-xs text-slate-500 mb-1">Buyurtma</p>
                                <p className="font-bold text-slate-200 text-sm">{Number(detailRefund.order_amount).toLocaleString()} so'm</p>
                            </div>
                            <div className="bg-white/[0.03] rounded-xl p-3">
                                <p className="text-xs text-slate-500 mb-1">30% chegirma</p>
                                <p className="font-bold text-red-400 text-sm">-{Number(detailRefund.deduction_amt || 0).toLocaleString()} so'm</p>
                            </div>
                            <div className="bg-white/[0.03] rounded-xl p-3">
                                <p className="text-xs text-slate-500 mb-1">Xaridor oladi</p>
                                <p className="font-bold text-emerald-400 text-sm">{Number(detailRefund.buyer_gets || 0).toLocaleString()} so'm</p>
                            </div>
                        </div>
                        <div className="bg-white/[0.03] rounded-xl p-3 space-y-1">
                            <p className="text-xs text-slate-500 font-bold">Sabab</p>
                            <p className="text-sm text-slate-300">{detailRefund.reason}</p>
                            {detailRefund.reason_category && (
                                <span className="inline-block px-2 py-1 bg-white/[0.04] rounded-lg text-xs text-slate-400">
                                    {REASON_LABELS[detailRefund.reason_category]}
                                </span>
                            )}
                        </div>
                        {detailRefund.images?.length > 0 && (
                            <div className="grid grid-cols-3 gap-2">
                                {detailRefund.images.map((img: string, i: number) => (
                                    <img key={i} src={img} alt="" className="h-24 w-full object-cover rounded-xl" />
                                ))}
                            </div>
                        )}
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Admin izohi</label>
                            <textarea value={adminNote} onChange={(e) => setAdminNote(e.target.value)}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50 resize-none h-16"
                                placeholder="Izoh..." />
                        </div>
                        {detailRefund.status === "pending" && (
                            <div className="flex gap-2">
                                <button onClick={() => processMutation.mutate({ id: detailRefund.id, action: "reject", note: adminNote })}
                                    disabled={processMutation.isPending}
                                    className="flex-1 py-2.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-xl text-sm font-bold text-red-400 transition-all">
                                    Rad etish
                                </button>
                                <button onClick={() => processMutation.mutate({ id: detailRefund.id, action: "approve", note: adminNote })}
                                    disabled={processMutation.isPending}
                                    className="flex-1 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 rounded-xl text-sm font-bold text-emerald-400 transition-all flex items-center justify-center gap-2">
                                    {processMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                                    Tasdiqlash
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} title="Qaytarishlar" filename="qaytarishlar" rows={refunds}
                columns={[{ key: "order_id", label: "Buyurtma" }, { key: "status", label: "Holat" }, { key: "buyer_gets", label: "Qaytarish" }]} />
        </div>
    );
}
