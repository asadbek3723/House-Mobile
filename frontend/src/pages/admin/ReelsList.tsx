import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import {
    Clapperboard, Trash2, Play, Eye, Film,
    RefreshCw, Search, TrendingUp, Video
} from "lucide-react";
import { AdminPagination, PageSize } from "@/components/admin/AdminPagination";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function ReelsList() {
    const [reels, setReels] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState<PageSize>(20);

    useEffect(() => { fetchReels(); }, []);

    const fetchReels = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from("products")
                .select(`
                    id, title, views, created_at,
                    profiles!seller_id(full_name, avatar_url),
                    product_media!inner(*)
                `)
                .eq("product_media.type", "video")
                .order("id", { ascending: false });

            if (error) throw error;

            const formatted = (data || []).map(p => {
                const media = Array.isArray(p.product_media) ? p.product_media : [p.product_media];
                const video = media.find((m: any) => m.type === "video");
                const image = media.find((m: any) => m.type === "image");
                return { ...p, video_url: video?.url || null, thumbnail_url: image?.url || null };
            });

            setReels(formatted);
        } catch (error: any) {
            toast.error("Reels yuklashda xatolik: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm("Reelni o'chirishni tasdiqlaysizmi?")) return;
        try {
            const { error } = await supabase.from("products").delete().eq("id", id);
            if (error) throw error;
            toast.success("Reel o'chirildi");
            setReels(prev => prev.filter(r => r.id !== id));
        } catch (error: any) {
            toast.error("Xatolik: " + error.message);
        }
    };

    const filtered = reels.filter(r =>
        !searchQuery.trim() ||
        (r.title?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
        (r.profiles?.full_name?.toLowerCase() || "").includes(searchQuery.toLowerCase())
    );

    const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);
    const totalViews = reels.reduce((s, r) => s + (r.views || 0), 0);

    return (
        <div className="space-y-4 pb-6">
            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-start justify-between gap-3 mb-5">
                    <div>
                        <div className="flex items-center gap-2 mb-0.5">
                            <Clapperboard className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                            <h1 className="text-xl font-black text-slate-100 tracking-tight">Reels Boshqaruvi</h1>
                        </div>
                        <p className="text-slate-500 text-xs">Platformadagi barcha qisqa videolar statistikasi</p>
                    </div>
                    <button
                        onClick={fetchReels}
                        className="h-9 w-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-center transition-colors shrink-0"
                    >
                        <RefreshCw className="h-4 w-4 text-slate-400" />
                    </button>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-2">
                    <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-1.5 mb-1">
                            <Video className="h-3.5 w-3.5 text-[#3C50E0]" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Jami Reels</span>
                        </div>
                        <p className="text-2xl font-black text-slate-100">{reels.length}</p>
                    </div>
                    <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-1.5 mb-1">
                            <TrendingUp className="h-3.5 w-3.5 text-emerald-400" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Umumiy Ko'rishlar</span>
                        </div>
                        <p className="text-2xl font-black text-slate-100">
                            {totalViews >= 1000 ? `${(totalViews / 1000).toFixed(1)}K` : totalViews}
                        </p>
                    </div>
                </div>
            </div>

            {/* Search */}
            <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                    type="text"
                    placeholder="Sarlavha yoki muallif..."
                    value={searchQuery}
                    onChange={e => { setSearchQuery(e.target.value); setPage(1); }}
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#0e1829] border border-white/[0.08] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                />
            </div>

            {/* Grid */}
            {loading ? (
                <div className="grid grid-cols-2 gap-3">
                    {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="aspect-[9/16] rounded-2xl bg-[#0e1829] border border-white/[0.06] animate-pulse flex items-center justify-center">
                            <Film className="h-8 w-8 text-white/[0.06]" />
                        </div>
                    ))}
                </div>
            ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center py-20 gap-3 bg-[#0e1829] rounded-2xl border border-white/[0.06]">
                    <div className="h-16 w-16 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                        <Clapperboard className="h-8 w-8 text-slate-700" />
                    </div>
                    <p className="text-slate-600 font-bold text-sm">
                        {searchQuery ? "Reel topilmadi" : "Hali reellar yo'q"}
                    </p>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-2 gap-3">
                        {paginated.map(reel => (
                            <ReelCard
                                key={reel.id}
                                reel={reel}
                                onDelete={handleDelete}
                            />
                        ))}
                    </div>

                    <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] px-4">
                        <AdminPagination
                            total={filtered.length}
                            page={page}
                            pageSize={pageSize}
                            onPageChange={setPage}
                            onPageSizeChange={s => { setPageSize(s); setPage(1); }}
                        />
                    </div>
                </>
            )}
        </div>
    );
}

// ── Reel card ────────────────────────────────────────────────────────────────
function ReelCard({ reel, onDelete }: { reel: any; onDelete: (id: string) => void }) {
    const [imgError, setImgError] = useState(false);

    return (
        <div className="relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#0e1829] border border-white/[0.08] group">
            {/* Background media */}
            {reel.thumbnail_url && !imgError ? (
                <img
                    src={reel.thumbnail_url}
                    alt={reel.title}
                    className="absolute inset-0 h-full w-full object-cover"
                    onError={() => setImgError(true)}
                />
            ) : reel.video_url ? (
                <video
                    src={reel.video_url}
                    className="absolute inset-0 h-full w-full object-cover"
                    muted
                    playsInline
                    preload="metadata"
                />
            ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                    <Film className="h-10 w-10 text-white/[0.08]" />
                </div>
            )}

            {/* Dark gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/40" />

            {/* Top badges */}
            <div className="absolute top-2.5 left-2.5 right-2.5 flex items-start justify-between z-10">
                {/* Views */}
                <div className="flex items-center gap-1 bg-black/50 backdrop-blur-md rounded-lg px-2 py-1 border border-white/[0.08]">
                    <Eye className="h-3 w-3 text-[#80CAEE]" />
                    <span className="text-[10px] font-black text-white">
                        {(reel.views || 0) >= 1000
                            ? `${((reel.views || 0) / 1000).toFixed(1)}K`
                            : reel.views || 0}
                    </span>
                </div>

                {/* Play indicator */}
                {reel.video_url && (
                    <a
                        href={reel.video_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-7 w-7 rounded-lg bg-black/50 backdrop-blur-md border border-white/[0.08] flex items-center justify-center"
                    >
                        <Play className="h-3 w-3 text-white fill-white" />
                    </a>
                )}
            </div>

            {/* Bottom info */}
            <div className="absolute bottom-0 left-0 right-0 p-3 z-10">
                {/* Creator */}
                <div className="flex items-center gap-2 mb-2">
                    <div className="h-6 w-6 rounded-full border border-[#3C50E0]/60 overflow-hidden shrink-0">
                        {reel.profiles?.avatar_url ? (
                            <img src={reel.profiles.avatar_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                            <div className="h-full w-full bg-[#3C50E0]/30 flex items-center justify-center text-[9px] font-black text-white">
                                {reel.profiles?.full_name?.charAt(0) || "U"}
                            </div>
                        )}
                    </div>
                    <span className="text-[10px] font-black text-white/80 truncate leading-none">
                        {reel.profiles?.full_name || "Unknown"}
                    </span>
                </div>

                {/* Title */}
                <p className="text-[11px] font-bold text-white/90 line-clamp-2 leading-snug mb-2.5">
                    {reel.title}
                </p>

                {/* Delete button */}
                <button
                    onClick={() => onDelete(reel.id)}
                    className="w-full h-8 rounded-xl bg-red-500/20 hover:bg-red-500 border border-red-500/30 text-red-400 hover:text-white flex items-center justify-center gap-1.5 transition-all text-[11px] font-black"
                >
                    <Trash2 className="h-3 w-3" />
                    O'chirish
                </button>
            </div>
        </div>
    );
}
