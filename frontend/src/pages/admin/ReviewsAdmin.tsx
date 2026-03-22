import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Star, Search, Download, Eye, EyeOff, Trash2, Plus, X, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { ExportModal } from "@/components/admin/ExportModal";
import { format } from "date-fns";
import { uz } from "date-fns/locale";

const PAGE_SIZE = 20;

function StarRating({ rating }: { rating: number }) {
    return (
        <div className="flex items-center gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className={`h-3 w-3 ${i < rating ? "fill-amber-400 text-amber-400" : "text-slate-700"}`} />
            ))}
        </div>
    );
}

export default function ReviewsAdmin() {
    const queryClient = useQueryClient();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [tab, setTab] = useState<"all" | "flagged" | "hidden" | "1" | "2" | "3" | "4" | "5">("all");
    const [exportOpen, setExportOpen] = useState(false);
    const [detailReview, setDetailReview] = useState<any>(null);
    const [bannedWordInput, setBannedWordInput] = useState("");
    const [mainTab, setMainTab] = useState<"reviews" | "banned">("reviews");

    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, isLoading } = useQuery({
        queryKey: ["admin-reviews", tab, search, page],
        queryFn: async () => {
            let query = supabase
                .from("product_reviews")
                .select("id, rating, comment, images, created_at, is_verified, is_hidden, is_flagged, flag_reason, user_id, product_id", { count: "exact" });

            if (tab === "flagged") query = query.eq("is_flagged", true);
            else if (tab === "hidden") query = query.eq("is_hidden", true);
            else if (["1","2","3","4","5"].includes(tab)) query = query.eq("rating", Number(tab));

            const { data: reviews, count, error } = await query
                .order("created_at", { ascending: false })
                .range(from, to);

            if (error) throw error;
            return { reviews: reviews || [], total: count || 0 };
        },
    });

    const { data: stats } = useQuery({
        queryKey: ["admin-reviews-stats"],
        queryFn: async () => {
            const { data } = await supabase
                .from("product_reviews")
                .select("rating, is_flagged, is_hidden");
            const reviews = data || [];
            const total = reviews.length;
            const flagged = reviews.filter((r: any) => r.is_flagged).length;
            const hidden = reviews.filter((r: any) => r.is_hidden).length;
            const avg = total > 0 ? reviews.reduce((s: number, r: any) => s + r.rating, 0) / total : 0;
            return { total, flagged, hidden, avg: avg.toFixed(1) };
        },
    });

    const { data: bannedWords = [], refetch: refetchBanned } = useQuery({
        queryKey: ["admin-banned-words"],
        queryFn: async () => {
            const { data, error } = await supabase
                .from("banned_words")
                .select("id, word")
                .order("word");
            if (error) return [];
            return data || [];
        },
        enabled: mainTab === "banned",
    });

    const hideMutation = useMutation({
        mutationFn: async ({ id, hide }: { id: string; hide: boolean }) => {
            const { error } = await supabase
                .from("product_reviews")
                .update({ is_hidden: hide })
                .eq("id", id);
            if (error) throw error;
        },
        onSuccess: (_, { hide }) => {
            toast.success(hide ? "Sharh yashirildi" : "Sharh ko'rsatildi");
            queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
        },
        onError: () => toast.error("Xatolik"),
    });

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            const { error } = await supabase.from("product_reviews").delete().eq("id", id);
            if (error) throw error;
        },
        onSuccess: () => {
            toast.success("Sharh o'chirildi");
            queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
            queryClient.invalidateQueries({ queryKey: ["admin-reviews-stats"] });
            setDetailReview(null);
        },
        onError: () => toast.error("Xatolik"),
    });

    const addBannedWord = async () => {
        if (!bannedWordInput.trim()) return;
        const { error } = await supabase
            .from("banned_words")
            .insert([{ word: bannedWordInput.trim().toLowerCase() }]);
        if (error) { toast.error(error.message); return; }
        toast.success("So'z qo'shildi");
        setBannedWordInput("");
        refetchBanned();
    };

    const removeBannedWord = async (id: string) => {
        await supabase.from("banned_words").delete().eq("id", id);
        refetchBanned();
    };

    const reviews = data?.reviews || [];
    const total = data?.total || 0;

    const tabs = [
        { key: "all", label: "Barchasi" },
        { key: "flagged", label: "Shikoyat" },
        { key: "hidden", label: "Yashirilgan" },
        { key: "1", label: "1★" },
        { key: "2", label: "2★" },
        { key: "3", label: "3★" },
        { key: "4", label: "4★" },
        { key: "5", label: "5★" },
    ] as const;

    return (
        <div className="min-h-screen bg-[#070d1a] text-slate-100 p-4 lg:p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-black">Sharhlar</h1>
                    <p className="text-slate-400 text-sm mt-0.5">Mahsulot sharhlarini moderatsiya qilish</p>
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
                    { label: "Jami sharhlar", value: stats?.total || 0, color: "indigo" },
                    { label: "Shikoyatlar", value: stats?.flagged || 0, color: "red" },
                    { label: "Yashirilgan", value: stats?.hidden || 0, color: "amber" },
                    { label: "O'rtacha reyting", value: `${stats?.avg || 0}★`, color: "emerald", raw: true },
                ].map((s) => (
                    <div key={s.label} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4">
                        <p className="text-slate-500 text-xs font-bold mb-2">{s.label}</p>
                        <p className={`text-2xl font-black ${s.color === "indigo" ? "text-slate-100" : s.color === "red" ? "text-red-400" : s.color === "amber" ? "text-amber-400" : "text-emerald-400"}`}>
                            {s.raw ? s.value : Number(s.value).toLocaleString()}
                        </p>
                    </div>
                ))}
            </div>

            {/* Main tabs */}
            <div className="flex gap-1">
                {[{ key: "reviews", label: "Sharhlar" }, { key: "banned", label: "Taqiqlangan so'zlar" }].map((t: any) => (
                    <button
                        key={t.key}
                        onClick={() => setMainTab(t.key)}
                        className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${mainTab === t.key ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30" : "text-slate-500 hover:text-slate-300"}`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {mainTab === "reviews" && (
                <>
                    <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4 space-y-3">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                            <input
                                type="text"
                                placeholder="Sharh matnida qidirish..."
                                value={search}
                                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                                className="w-full pl-9 pr-4 py-2.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50"
                            />
                        </div>
                        <div className="flex gap-1 flex-wrap">
                            {tabs.map((t) => (
                                <button
                                    key={t.key}
                                    onClick={() => { setTab(t.key); setPage(1); }}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${tab === t.key ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30" : "text-slate-500 hover:text-slate-300 hover:bg-white/[0.04]"}`}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="hidden lg:block bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-white/[0.06]">
                                    {["#", "Mahsulot", "Foydalanuvchi", "Reyting", "Sharh", "Sana", "Holat", "Amallar"].map((h) => (
                                        <th key={h} className="text-left px-4 py-3 text-xs font-bold text-slate-500">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {isLoading ? (
                                    Array.from({ length: 5 }).map((_, i) => (
                                        <tr key={i} className="border-b border-white/[0.04]">
                                            {Array.from({ length: 8 }).map((_, j) => (
                                                <td key={j} className="px-4 py-3"><div className="h-4 bg-white/[0.04] rounded animate-pulse" /></td>
                                            ))}
                                        </tr>
                                    ))
                                ) : reviews.length === 0 ? (
                                    <tr><td colSpan={8} className="text-center py-12 text-slate-600">Sharhlar topilmadi</td></tr>
                                ) : reviews.map((r: any, i: number) => (
                                    <tr key={r.id} className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors">
                                        <td className="px-4 py-3 text-slate-600 text-xs">{from + i + 1}</td>
                                        <td className="px-4 py-3 text-xs text-slate-500 font-mono">{r.product_id?.slice(0, 8)}…</td>
                                        <td className="px-4 py-3 text-xs text-slate-500 font-mono">{r.user_id?.slice(0, 8)}…</td>
                                        <td className="px-4 py-3"><StarRating rating={r.rating} /></td>
                                        <td className="px-4 py-3 text-sm text-slate-300 max-w-[200px] truncate">{r.comment || "—"}</td>
                                        <td className="px-4 py-3 text-xs text-slate-500">
                                            {r.created_at ? format(new Date(r.created_at), "dd MMM yyyy", { locale: uz }) : "—"}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex flex-col gap-1">
                                                {r.is_flagged && <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/20">Shikoyat</span>}
                                                {r.is_hidden && <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-500/10 text-slate-400 border border-slate-500/20">Yashirilgan</span>}
                                                {!r.is_flagged && !r.is_hidden && <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Aktiv</span>}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-1">
                                                <button onClick={() => setDetailReview(r)} className="p-1.5 hover:bg-white/[0.06] rounded-lg text-slate-400 hover:text-slate-200 transition-all" title="Batafsil">
                                                    <Eye className="h-3.5 w-3.5" />
                                                </button>
                                                <button onClick={() => hideMutation.mutate({ id: r.id, hide: !r.is_hidden })} className={`p-1.5 hover:bg-white/[0.06] rounded-lg transition-all ${r.is_hidden ? "text-emerald-400" : "text-amber-400"}`} title={r.is_hidden ? "Ko'rsatish" : "Yashirish"}>
                                                    {r.is_hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                                                </button>
                                                <button onClick={() => deleteMutation.mutate(r.id)} className="p-1.5 hover:bg-white/[0.06] rounded-lg text-red-400 hover:text-red-300 transition-all" title="O'chirish">
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile */}
                    <div className="lg:hidden space-y-2">
                        {reviews.map((r: any) => (
                            <div key={r.id} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4 space-y-2">
                                <div className="flex items-center justify-between">
                                    <StarRating rating={r.rating} />
                                    <div className="flex gap-1">
                                        {r.is_flagged && <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/20">Shikoyat</span>}
                                        {r.is_hidden && <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-500/10 text-slate-400 border border-slate-500/20">Yashirilgan</span>}
                                    </div>
                                </div>
                                <p className="text-sm text-slate-300 line-clamp-2">{r.comment || "Matn yo'q"}</p>
                                <div className="flex gap-2">
                                    <button onClick={() => setDetailReview(r)} className="flex-1 py-2 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-xs font-bold text-indigo-400">Batafsil</button>
                                    <button onClick={() => hideMutation.mutate({ id: r.id, hide: !r.is_hidden })} className={`flex-1 py-2 border rounded-xl text-xs font-bold ${r.is_hidden ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-amber-500/10 border-amber-500/20 text-amber-400"}`}>
                                        {r.is_hidden ? "Ko'rsatish" : "Yashirish"}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    {total > PAGE_SIZE && (
                        <AdminPagination total={total} page={page} pageSize={PAGE_SIZE} onPageChange={setPage} onPageSizeChange={() => {}} />
                    )}
                </>
            )}

            {mainTab === "banned" && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 space-y-4">
                    <div>
                        <h3 className="font-bold text-slate-200 mb-1">Taqiqlangan so'zlar</h3>
                        <p className="text-slate-500 text-xs">Bu so'zlar mavjud bo'lsa, sharh avtomatik taqiqlanadi</p>
                    </div>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={bannedWordInput}
                            onChange={(e) => setBannedWordInput(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && addBannedWord()}
                            placeholder="So'z kiriting va Enter bosing..."
                            className="flex-1 px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50"
                        />
                        <button
                            onClick={addBannedWord}
                            className="px-4 py-2 bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 rounded-xl text-sm font-bold text-indigo-300 transition-all"
                        >
                            <Plus className="h-4 w-4" />
                        </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {bannedWords.map((w: any) => (
                            <span key={w.id} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/10 border border-red-500/20 rounded-full text-xs font-bold text-red-400">
                                {w.word}
                                <button onClick={() => removeBannedWord(w.id)} className="hover:text-red-200 transition-colors">
                                    <X className="h-3 w-3" />
                                </button>
                            </span>
                        ))}
                        {bannedWords.length === 0 && (
                            <p className="text-slate-600 text-sm">Hozircha taqiqlangan so'zlar yo'q</p>
                        )}
                    </div>
                </div>
            )}

            {/* Detail Modal */}
            {detailReview && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
                    <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 max-w-lg w-full space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-black text-slate-100">Sharh tafsiloti</h3>
                            <button onClick={() => setDetailReview(null)} className="text-slate-500 hover:text-slate-300">
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <StarRating rating={detailReview.rating} />
                        <p className="text-slate-300 text-sm leading-relaxed">{detailReview.comment || "Matn yo'q"}</p>
                        {detailReview.images?.length > 0 && (
                            <div className="grid grid-cols-3 gap-2">
                                {detailReview.images.map((img: string, i: number) => (
                                    <img key={i} src={img} alt="" className="h-24 w-full object-cover rounded-xl" />
                                ))}
                            </div>
                        )}
                        <div className="flex gap-2 pt-2">
                            <button
                                onClick={() => { hideMutation.mutate({ id: detailReview.id, hide: !detailReview.is_hidden }); setDetailReview(null); }}
                                className={`flex-1 py-2.5 border rounded-xl text-sm font-bold transition-all ${detailReview.is_hidden ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-amber-500/10 border-amber-500/20 text-amber-400"}`}
                            >
                                {detailReview.is_hidden ? "Ko'rsatish" : "Yashirish"}
                            </button>
                            <button
                                onClick={() => deleteMutation.mutate(detailReview.id)}
                                className="flex-1 py-2.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-xl text-sm font-bold text-red-400 transition-all"
                            >
                                O'chirish
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <ExportModal
                open={exportOpen}
                onClose={() => setExportOpen(false)}
                title="Sharhlar"
                filename="sharhlar"
                rows={reviews}
                columns={[
                    { key: "product_id", label: "Mahsulot ID" },
                    { key: "user_id", label: "Foydalanuvchi ID" },
                    { key: "rating", label: "Reyting" },
                    { key: "comment", label: "Sharh" },
                ]}
            />
        </div>
    );
}
