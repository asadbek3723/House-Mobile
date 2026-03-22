import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import {
    Clapperboard, Trash2, Play, Eye, Film,
    RefreshCw, Search, TrendingUp, Video,
    ChevronLeft, ChevronRight, ChevronFirst, ChevronLast,
    BarChart2, Calendar, Loader2, CheckSquare, Square, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type SortOption = "newest" | "oldest" | "most_views" | "least_views";
const PAGE_SIZES = [20, 50, 100] as const;
type PageSize = typeof PAGE_SIZES[number];

export default function ReelsList() {
    const [reels, setReels] = useState<any[]>([]);
    const [totalCount, setTotalCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState<PageSize>(20);
    const [sortBy, setSortBy] = useState<SortOption>("newest");
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [overallStats, setOverallStats] = useState({ total: 0, totalViews: 0 });
    const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
        searchTimerRef.current = setTimeout(() => {
            setDebouncedSearch(searchQuery);
            setPage(1);
        }, 400);
        return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
    }, [searchQuery]);

    useEffect(() => { fetchReels(); }, [page, pageSize, sortBy, debouncedSearch]);
    useEffect(() => { fetchOverallStats(); }, []);

    const fetchOverallStats = async () => {
        try {
            const { data: videoMedia } = await supabase
                .from("product_media")
                .select("product_id")
                .eq("type", "video");
            const ids = [...new Set((videoMedia || []).map((m: any) => m.product_id as string))];
            if (ids.length === 0) { setOverallStats({ total: 0, totalViews: 0 }); return; }
            const { data, count } = await supabase
                .from("products")
                .select("views", { count: "exact" })
                .in("id", ids);
            const totalViews = (data || []).reduce((s: number, r: any) => s + (r.views || 0), 0);
            setOverallStats({ total: count || 0, totalViews });
        } catch { /* silent */ }
    };

    const fetchReels = async () => {
        setLoading(true);
        try {
            const from = (page - 1) * pageSize;
            const to = from + pageSize - 1;

            // Step 1: get IDs of products that have video media (for correct server-side count)
            const videoMediaRes = await supabase
                .from("product_media")
                .select("product_id")
                .eq("type", "video");
            const videoProductIds = [...new Set((videoMediaRes.data || []).map((m: any) => m.product_id as string))];

            if (videoProductIds.length === 0) {
                setReels([]);
                setTotalCount(0);
                setLoading(false);
                return;
            }

            // Step 2: fetch products with ALL their media (so thumbnails are included)
            let query = supabase
                .from("products")
                .select(
                    `id, title, views, created_at,
                     profiles!seller_id(full_name, avatar_url),
                     product_media(*)`,
                    { count: "exact" }
                )
                .in("id", videoProductIds);

            if (debouncedSearch.trim()) {
                query = query.ilike("title", `%${debouncedSearch.trim()}%`);
            }

            const ascending = sortBy === "oldest" || sortBy === "least_views";
            const orderField = sortBy === "most_views" || sortBy === "least_views" ? "views" : "created_at";
            query = query.order(orderField, { ascending }).range(from, to);

            const { data, error, count } = await query;
            if (error) throw error;

            const formatted = (data || []).map((p: any) => {
                const media = Array.isArray(p.product_media) ? p.product_media : [p.product_media];
                const video = media.find((m: any) => m?.type === "video");
                const image = media.find((m: any) => m?.type === "image");
                return { ...p, video_url: video?.url || null, thumbnail_url: image?.url || null };
            });

            setReels(formatted);
            setTotalCount(count || 0);
        } catch (error: any) {
            toast.error("Reels yuklashda xatolik: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Reelni o'chirishni tasdiqlaysizmi?")) return;
        try {
            const { error } = await supabase.from("products").delete().eq("id", id);
            if (error) throw error;
            toast.success("Reel o'chirildi");
            setSelected(prev => { const n = new Set(prev); n.delete(id); return n; });
            fetchReels();
            fetchOverallStats();
        } catch (error: any) {
            toast.error("Xatolik: " + error.message);
        }
    };

    const handleBulkDelete = async () => {
        if (selected.size === 0) return;
        if (!confirm(`${selected.size} ta reelni o'chirishni tasdiqlaysizmi?`)) return;
        try {
            const { error } = await supabase.from("products").delete().in("id", [...selected]);
            if (error) throw error;
            toast.success(`${selected.size} ta reel o'chirildi`);
            setSelected(new Set());
            fetchReels();
            fetchOverallStats();
        } catch (error: any) {
            toast.error("Xatolik: " + error.message);
        }
    };

    const toggleSelect = (id: string) => {
        setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
    };

    const totalPages = Math.ceil(totalCount / pageSize);
    const allSelected = reels.length > 0 && selected.size === reels.length;

    const fv = (v: number) =>
        v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M`
            : v >= 1_000 ? `${(v / 1_000).toFixed(1)}K`
                : String(v);

    const fd = (s: string) =>
        new Date(s).toLocaleDateString("uz-UZ", { year: "numeric", month: "short", day: "numeric" });

    const goToPage = (p: number) => setPage(Math.max(1, Math.min(totalPages, p)));

    const pageNumbers = (): (number | "...")[] => {
        if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
        const pages: (number | "...")[] = [1];
        if (page > 3) pages.push("...");
        for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
        if (page < totalPages - 2) pages.push("...");
        pages.push(totalPages);
        return pages;
    };

    return (
        <div className="space-y-4 pb-8">

            {/* ── Header ── */}
            <div className="flex items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2.5 mb-0.5">
                        <Clapperboard className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                        <h1 className="text-xl font-black text-slate-100 tracking-tight">Reels Boshqaruvi</h1>
                    </div>
                    <p className="text-slate-500 text-xs">Platformadagi barcha qisqa videolar</p>
                </div>
                <button
                    onClick={() => { fetchReels(); fetchOverallStats(); }}
                    className="h-9 w-9 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.08] flex items-center justify-center transition-colors"
                >
                    <RefreshCw className="h-4 w-4 text-slate-400" />
                </button>
            </div>

            {/* ── Stats ── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                    { icon: Video, label: "Jami Reels", value: overallStats.total.toLocaleString(), color: "text-[#3C50E0]", bg: "bg-[#3C50E0]/10" },
                    { icon: Eye, label: "Jami Ko'rishlar", value: fv(overallStats.totalViews), color: "text-emerald-400", bg: "bg-emerald-500/10" },
                    { icon: BarChart2, label: "O'rtacha Ko'rish", value: overallStats.total > 0 ? fv(Math.round(overallStats.totalViews / overallStats.total)) : "0", color: "text-amber-400", bg: "bg-amber-500/10" },
                    { icon: TrendingUp, label: "Natijalar", value: totalCount.toLocaleString(), color: "text-purple-400", bg: "bg-purple-500/10" },
                ].map(s => (
                    <div key={s.label} className="bg-[#0e1829] rounded-xl border border-white/[0.08] p-4">
                        <div className="flex items-center gap-2 mb-2">
                            <div className={cn("h-7 w-7 rounded-lg flex items-center justify-center", s.bg)}>
                                <s.icon className={cn("h-3.5 w-3.5", s.color)} strokeWidth={2.5} />
                            </div>
                            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">{s.label}</span>
                        </div>
                        <p className="text-2xl font-black text-slate-100">{s.value}</p>
                    </div>
                ))}
            </div>

            {/* ── Toolbar ── */}
            <div className="flex items-center gap-2.5 flex-wrap">
                <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none" />
                    <input
                        type="text"
                        placeholder="Sarlavha bo'yicha qidirish..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="w-full h-10 pl-10 pr-9 rounded-xl bg-[#0e1829] border border-white/[0.08] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                    />
                    {searchQuery && (
                        <button onClick={() => setSearchQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-400">
                            <X className="h-3.5 w-3.5" />
                        </button>
                    )}
                </div>

                <select
                    value={sortBy}
                    onChange={e => { setSortBy(e.target.value as SortOption); setPage(1); }}
                    className="h-10 px-3 rounded-xl bg-[#0e1829] border border-white/[0.08] text-slate-300 text-sm focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40 shrink-0"
                >
                    <option value="newest">Yangi avval</option>
                    <option value="oldest">Eski avval</option>
                    <option value="most_views">Ko'p ko'rilgan</option>
                    <option value="least_views">Kam ko'rilgan</option>
                </select>

                <select
                    value={pageSize}
                    onChange={e => { setPageSize(Number(e.target.value) as PageSize); setPage(1); }}
                    className="h-10 px-3 rounded-xl bg-[#0e1829] border border-white/[0.08] text-slate-300 text-sm focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40 shrink-0"
                >
                    {PAGE_SIZES.map(s => <option key={s} value={s}>{s} ta</option>)}
                </select>

                {selected.size > 0 && (
                    <button
                        onClick={handleBulkDelete}
                        className="h-10 px-4 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 text-sm font-bold flex items-center gap-2 transition-all shrink-0"
                    >
                        <Trash2 className="h-3.5 w-3.5" />
                        O'chirish ({selected.size})
                    </button>
                )}
            </div>

            {/* ── Desktop Table ── */}
            <div className="hidden lg:block bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                {loading ? (
                    <div className="py-24 flex flex-col items-center gap-3">
                        <Loader2 className="h-7 w-7 text-[#3C50E0] animate-spin" />
                        <p className="text-slate-500 text-sm font-bold">Yuklanmoqda...</p>
                    </div>
                ) : reels.length === 0 ? (
                    <div className="py-24 flex flex-col items-center gap-3">
                        <div className="h-14 w-14 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                            <Clapperboard className="h-7 w-7 text-slate-700" />
                        </div>
                        <p className="text-slate-500 font-bold text-sm">{searchQuery ? "Reel topilmadi" : "Hali reellar yo'q"}</p>
                    </div>
                ) : (
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-white/[0.06]">
                                <th className="w-12 px-4 py-3.5 text-center">
                                    <button onClick={() => allSelected ? setSelected(new Set()) : setSelected(new Set(reels.map(r => r.id)))}>
                                        {allSelected
                                            ? <CheckSquare className="h-4 w-4 text-[#3C50E0]" />
                                            : <Square className="h-4 w-4 text-slate-600" />}
                                    </button>
                                </th>
                                <th className="w-8 text-left text-[10px] font-black text-slate-600 uppercase tracking-wider py-3.5 pr-3">#</th>
                                <th className="text-left text-[10px] font-black text-slate-600 uppercase tracking-wider px-3 py-3.5">Video</th>
                                <th className="text-left text-[10px] font-black text-slate-600 uppercase tracking-wider px-4 py-3.5">Muallif</th>
                                <th className="text-right text-[10px] font-black text-slate-600 uppercase tracking-wider px-4 py-3.5">Ko'rishlar</th>
                                <th className="text-left text-[10px] font-black text-slate-600 uppercase tracking-wider px-4 py-3.5">Sana</th>
                                <th className="w-24 text-center text-[10px] font-black text-slate-600 uppercase tracking-wider px-4 py-3.5">Amal</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.04]">
                            {reels.map((reel, idx) => (
                                <tr
                                    key={reel.id}
                                    className={cn(
                                        "group transition-colors",
                                        selected.has(reel.id) ? "bg-[#3C50E0]/[0.06]" : "hover:bg-white/[0.02]"
                                    )}
                                >
                                    <td className="px-4 py-3 text-center">
                                        <button onClick={() => toggleSelect(reel.id)}>
                                            {selected.has(reel.id)
                                                ? <CheckSquare className="h-4 w-4 text-[#3C50E0]" />
                                                : <Square className="h-4 w-4 text-slate-700 group-hover:text-slate-500" />}
                                        </button>
                                    </td>
                                    <td className="py-3 pr-3 text-[11px] font-bold text-slate-600">
                                        {(page - 1) * pageSize + idx + 1}
                                    </td>
                                    <td className="px-3 py-3">
                                        <div className="flex items-center gap-3.5">
                                            <div className="relative h-12 w-20 rounded-lg overflow-hidden bg-[#070d1a] border border-white/[0.06] shrink-0">
                                                {reel.thumbnail_url ? (
                                                    <img src={reel.thumbnail_url} alt={reel.title} className="h-full w-full object-cover" />
                                                ) : reel.video_url ? (
                                                    <video src={reel.video_url} className="h-full w-full object-cover" muted playsInline preload="metadata" />
                                                ) : (
                                                    <div className="h-full w-full flex items-center justify-center">
                                                        <Film className="h-4 w-4 text-white/[0.10]" />
                                                    </div>
                                                )}
                                                <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <Play className="h-3 w-3 text-white fill-white" />
                                                </div>
                                            </div>
                                            <p className="text-[13px] font-bold text-slate-200 line-clamp-2 leading-snug max-w-[260px]">
                                                {reel.title}
                                            </p>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-2.5">
                                            <div className="h-7 w-7 rounded-full border border-white/[0.08] overflow-hidden shrink-0 bg-[#070d1a]">
                                                {reel.profiles?.avatar_url ? (
                                                    <img src={reel.profiles.avatar_url} alt="" className="h-full w-full object-cover" />
                                                ) : (
                                                    <div className="h-full w-full bg-[#3C50E0]/20 flex items-center justify-center text-[9px] font-black text-[#3C50E0]">
                                                        {reel.profiles?.full_name?.charAt(0) || "U"}
                                                    </div>
                                                )}
                                            </div>
                                            <span className="text-[12px] font-bold text-slate-400 truncate max-w-[140px]">
                                                {reel.profiles?.full_name || "Noma'lum"}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <Eye className="h-3.5 w-3.5 text-slate-600" />
                                            <span className="text-[13px] font-black text-slate-300">{fv(reel.views || 0)}</span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-bold">
                                            <Calendar className="h-3 w-3 shrink-0" />
                                            {fd(reel.created_at)}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-center gap-1.5">
                                            {reel.video_url && (
                                                <a
                                                    href={reel.video_url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="h-8 w-8 rounded-lg bg-white/[0.04] hover:bg-[#3C50E0]/20 border border-white/[0.06] hover:border-[#3C50E0]/20 flex items-center justify-center transition-colors"
                                                >
                                                    <Play className="h-3.5 w-3.5 text-slate-500 fill-slate-500" />
                                                </a>
                                            )}
                                            <button
                                                onClick={() => handleDelete(reel.id)}
                                                className="h-8 w-8 rounded-lg bg-white/[0.04] hover:bg-red-500/20 border border-white/[0.06] hover:border-red-500/30 flex items-center justify-center transition-colors"
                                            >
                                                <Trash2 className="h-3.5 w-3.5 text-slate-600 hover:text-red-400" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* ── Mobile List ── */}
            <div className="lg:hidden">
                {loading ? (
                    <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] py-16 flex flex-col items-center gap-3">
                        <Loader2 className="h-6 w-6 text-[#3C50E0] animate-spin" />
                        <p className="text-slate-500 text-sm font-bold">Yuklanmoqda...</p>
                    </div>
                ) : reels.length === 0 ? (
                    <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] py-16 flex flex-col items-center gap-3">
                        <Clapperboard className="h-8 w-8 text-slate-700" />
                        <p className="text-slate-500 font-bold text-sm">{searchQuery ? "Reel topilmadi" : "Hali reellar yo'q"}</p>
                    </div>
                ) : (
                    <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] divide-y divide-white/[0.04] overflow-hidden">
                        {reels.map((reel) => (
                            <div key={reel.id} className="flex items-center gap-3 px-4 py-3">
                                <div className="h-[52px] w-9 rounded-lg overflow-hidden bg-[#070d1a] border border-white/[0.06] shrink-0">
                                    {reel.thumbnail_url ? (
                                        <img src={reel.thumbnail_url} alt="" className="h-full w-full object-cover" />
                                    ) : (
                                        <div className="h-full w-full flex items-center justify-center">
                                            <Film className="h-3.5 w-3.5 text-white/[0.10]" />
                                        </div>
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-[13px] font-bold text-slate-200 truncate">{reel.title}</p>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <span className="text-[10px] text-slate-500 font-bold truncate">{reel.profiles?.full_name || "Noma'lum"}</span>
                                        <span className="text-slate-700">·</span>
                                        <span className="flex items-center gap-0.5 text-[10px] text-slate-500 font-bold shrink-0">
                                            <Eye className="h-2.5 w-2.5" />{fv(reel.views || 0)}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-slate-600 font-bold mt-0.5">{fd(reel.created_at)}</p>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    {reel.video_url && (
                                        <a
                                            href={reel.video_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="h-8 w-8 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center"
                                        >
                                            <Play className="h-3.5 w-3.5 text-slate-500 fill-slate-500" />
                                        </a>
                                    )}
                                    <button
                                        onClick={() => handleDelete(reel.id)}
                                        className="h-8 w-8 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center justify-center"
                                    >
                                        <Trash2 className="h-3.5 w-3.5 text-red-400" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* ── Pagination ── */}
            {totalPages > 1 && (
                <div className="bg-[#0e1829] rounded-xl border border-white/[0.08] px-5 py-3 flex items-center justify-between gap-4 flex-wrap">
                    <span className="text-[11px] font-bold text-slate-500">
                        Jami <span className="text-slate-300">{totalCount.toLocaleString()}</span> ta ·{" "}
                        <span className="text-slate-300">{page}</span>/{totalPages} sahifa
                    </span>
                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => goToPage(1)}
                            disabled={page === 1}
                            className="h-8 w-8 rounded-lg border border-white/[0.06] flex items-center justify-center text-slate-500 disabled:opacity-30 hover:bg-white/[0.04] transition-colors"
                        >
                            <ChevronFirst className="h-4 w-4" />
                        </button>
                        <button
                            onClick={() => goToPage(page - 1)}
                            disabled={page === 1}
                            className="h-8 w-8 rounded-lg border border-white/[0.06] flex items-center justify-center text-slate-500 disabled:opacity-30 hover:bg-white/[0.04] transition-colors"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </button>

                        {pageNumbers().map((p, i) =>
                            p === "..." ? (
                                <span key={`ellipsis-${i}`} className="px-1.5 text-slate-600 text-sm select-none">···</span>
                            ) : (
                                <button
                                    key={p}
                                    onClick={() => goToPage(p as number)}
                                    className={cn(
                                        "h-8 min-w-[32px] px-2.5 rounded-lg text-[12px] font-black transition-colors",
                                        page === p
                                            ? "bg-[#3C50E0] text-white"
                                            : "border border-white/[0.06] text-slate-500 hover:bg-white/[0.04]"
                                    )}
                                >
                                    {p}
                                </button>
                            )
                        )}

                        <button
                            onClick={() => goToPage(page + 1)}
                            disabled={page === totalPages}
                            className="h-8 w-8 rounded-lg border border-white/[0.06] flex items-center justify-center text-slate-500 disabled:opacity-30 hover:bg-white/[0.04] transition-colors"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </button>
                        <button
                            onClick={() => goToPage(totalPages)}
                            disabled={page === totalPages}
                            className="h-8 w-8 rounded-lg border border-white/[0.06] flex items-center justify-center text-slate-500 disabled:opacity-30 hover:bg-white/[0.04] transition-colors"
                        >
                            <ChevronLast className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
