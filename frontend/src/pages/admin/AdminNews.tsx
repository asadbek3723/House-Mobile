import { useState, useEffect } from "react";
import type { FC } from "react";
import { postService, PublicPost } from "@/services/api/posts";
import {
    Newspaper, Trash2, Edit, Search, Save,
    Loader2, Eye, RefreshCw, X, Film, Tag,
    User, Calendar
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AdminPagination, PageSize } from "@/components/admin/AdminPagination";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { uz } from "date-fns/locale";

const AdminNews: FC = () => {
    const [posts, setPosts] = useState<PublicPost[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [editingPost, setEditingPost] = useState<PublicPost | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState<PageSize>(20);

    useEffect(() => { fetchPosts(); }, []);

    const fetchPosts = async () => {
        setLoading(true);
        try {
            const data = await postService.getPosts();
            setPosts(data);
        } catch (error) {
            toast.error("Yangiliklarni yuklashda xatolik: " + (error as Error).message);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm("Yangilikni o'chirishni tasdiqlaysizmi?")) return;
        try {
            await postService.deletePost(id);
            toast.success("Yangilik o'chirildi");
            setPosts(prev => prev.filter(p => p.id !== id));
        } catch (error) {
            toast.error("O'chirishda xatolik: " + (error as Error).message);
        }
    };

    const handleSaveEdit = async () => {
        if (!editingPost) return;
        setIsSaving(true);
        try {
            await postService.updatePost(editingPost.id, {
                title: editingPost.title,
                content: editingPost.content,
                mediaUrl: editingPost.mediaUrl,
                mediaType: editingPost.mediaType,
                category: editingPost.category,
            });
            toast.success("Yangilik yangilandi");
            setEditingPost(null);
            fetchPosts();
        } catch (error) {
            toast.error("Yangilashda xatolik: " + (error as Error).message);
        } finally {
            setIsSaving(false);
        }
    };

    const filtered = posts.filter(p =>
        !searchQuery.trim() ||
        (p.title?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
        (p.content?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
        (p.author?.fullName?.toLowerCase() || "").includes(searchQuery.toLowerCase())
    );

    const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);
    const totalViews = posts.reduce((s, p) => s + (p.views || 0), 0);
    const videoCount = posts.filter(p => p.mediaType === "video").length;

    return (
        <div className="space-y-4 pb-6">
            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-start justify-between gap-3 mb-5">
                    <div>
                        <div className="flex items-center gap-2 mb-0.5">
                            <Newspaper className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                            <h1 className="text-xl font-black text-slate-100 tracking-tight">Yangiliklar Boshqaruvi</h1>
                        </div>
                        <p className="text-slate-500 text-xs">Barcha postlar va yangiliklarni tahrirlash yoki o'chirish</p>
                    </div>
                    <button
                        onClick={fetchPosts}
                        className="h-9 w-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-center transition-colors shrink-0"
                    >
                        <RefreshCw className="h-4 w-4 text-slate-400" />
                    </button>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-2 lg:gap-4">
                    <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-1.5 mb-1">
                            <Newspaper className="h-3.5 w-3.5 text-[#3C50E0]" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Jami</span>
                        </div>
                        <p className="text-2xl font-black text-slate-100">{posts.length}</p>
                    </div>
                    <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-1.5 mb-1">
                            <Eye className="h-3.5 w-3.5 text-emerald-400" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Ko'rishlar</span>
                        </div>
                        <p className="text-2xl font-black text-slate-100">
                            {totalViews >= 1000 ? `${(totalViews / 1000).toFixed(1)}K` : totalViews}
                        </p>
                    </div>
                    <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-1.5 mb-1">
                            <Film className="h-3.5 w-3.5 text-purple-400" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Video</span>
                        </div>
                        <p className="text-2xl font-black text-slate-100">{videoCount}</p>
                    </div>
                </div>
            </div>

            {/* Search */}
            <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                    type="text"
                    placeholder="Sarlavha, mazmun yoki muallif..."
                    value={searchQuery}
                    onChange={e => { setSearchQuery(e.target.value); setPage(1); }}
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#0e1829] border border-white/[0.08] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                />
            </div>

            {/* Posts list */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                {loading ? (
                    <div className="divide-y divide-white/[0.04]">
                        {Array.from({ length: 5 }).map((_, i) => (
                            <div key={i} className="flex gap-3 p-4 animate-pulse">
                                <div className="h-16 w-16 rounded-xl bg-white/[0.06] shrink-0" />
                                <div className="flex-1 space-y-2 pt-1">
                                    <div className="h-3 bg-white/[0.06] rounded w-3/4" />
                                    <div className="h-2.5 bg-white/[0.04] rounded w-1/2" />
                                    <div className="h-2 bg-white/[0.03] rounded w-1/3" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="flex flex-col items-center py-16 gap-3">
                        <div className="h-14 w-14 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                            <Newspaper className="h-7 w-7 text-slate-700" />
                        </div>
                        <p className="text-slate-600 font-bold text-sm">Yangiliklar topilmadi</p>
                    </div>
                ) : (
                    <>
                        {/* Mobile card list */}
                        <div className="divide-y divide-white/[0.04] lg:hidden">
                            {paginated.map(p => (
                                <PostCard
                                    key={p.id}
                                    post={p}
                                    onEdit={() => setEditingPost({ ...p })}
                                    onDelete={() => handleDelete(p.id)}
                                />
                            ))}
                        </div>

                        {/* Desktop table */}
                        <div className="hidden lg:block">
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-white/[0.06]">
                                        <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Sarlavha</th>
                                        <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Muallif</th>
                                        <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Kategoriya</th>
                                        <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Ko'rishlar</th>
                                        <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Sana</th>
                                        <th className="text-right px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Amallar</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/[0.04]">
                                    {paginated.map(p => (
                                        <tr key={p.id} className="group hover:bg-white/[0.02] transition-colors">
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-10 w-10 rounded-xl bg-white/[0.05] border border-white/[0.06] overflow-hidden shrink-0 flex items-center justify-center">
                                                        {p.mediaUrl ? (
                                                            p.mediaType === "video" ? (
                                                                <div className="h-full w-full bg-purple-500/10 flex items-center justify-center">
                                                                    <Film className="h-4 w-4 text-purple-400" />
                                                                </div>
                                                            ) : (
                                                                <img src={p.mediaUrl} alt="" className="h-full w-full object-cover" onError={e => { e.currentTarget.style.display = "none"; }} />
                                                            )
                                                        ) : (
                                                            <Newspaper className="h-4 w-4 text-slate-600" />
                                                        )}
                                                    </div>
                                                    <p className="text-[13px] font-bold text-slate-100 truncate max-w-[240px]">
                                                        {p.title || p.content?.slice(0, 40) || "Sarlavsiz"}
                                                    </p>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <span className="text-[12px] text-slate-500 flex items-center gap-1.5">
                                                    <User className="h-3 w-3" />
                                                    {p.author?.fullName || "—"}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                {p.category ? (
                                                    <span className="text-[10px] font-bold text-[#80CAEE] flex items-center gap-1">
                                                        <Tag className="h-3 w-3" />
                                                        {p.category}
                                                    </span>
                                                ) : <span className="text-slate-700">—</span>}
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <span className="text-[12px] text-slate-500 flex items-center gap-1.5">
                                                    <Eye className="h-3 w-3" />
                                                    {p.views || 0}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <span className="text-[11px] text-slate-600">
                                                    {p.created_at
                                                        ? formatDistanceToNow(new Date(p.created_at), { addSuffix: true, locale: uz })
                                                        : "—"}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center gap-1.5 justify-end">
                                                    <button
                                                        onClick={() => setEditingPost({ ...p })}
                                                        className="h-8 w-8 rounded-lg bg-white/[0.05] hover:bg-[#3C50E0]/15 hover:text-[#3C50E0] flex items-center justify-center transition-colors text-slate-500"
                                                    >
                                                        <Edit className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(p.id)}
                                                        className="h-8 w-8 rounded-lg bg-white/[0.05] hover:bg-red-500/15 hover:text-red-400 flex items-center justify-center transition-colors text-slate-500"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}

                {filtered.length > 0 && (
                    <div className="px-4">
                        <AdminPagination
                            total={filtered.length}
                            page={page}
                            pageSize={pageSize}
                            onPageChange={setPage}
                            onPageSizeChange={s => { setPageSize(s); setPage(1); }}
                        />
                    </div>
                )}
            </div>

            {/* Edit dialog */}
            <Dialog open={!!editingPost} onOpenChange={o => { if (!o) setEditingPost(null); }}>
                <DialogContent className="w-[calc(100%-2rem)] max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-[#070d1a] border-white/[0.08] p-0 [&>button]:hidden">
                    <DialogHeader className="px-5 pt-5 pb-0">
                        <div className="flex items-center justify-between">
                            <DialogTitle className="text-base font-black text-slate-100">Yangilikni tahrirlash</DialogTitle>
                            <button
                                onClick={() => setEditingPost(null)}
                                className="h-7 w-7 rounded-lg bg-white/[0.05] flex items-center justify-center text-slate-400 hover:text-slate-200"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    </DialogHeader>

                    {editingPost && (
                        <div className="px-5 py-4 space-y-4">
                            {/* Preview */}
                            {editingPost.mediaUrl && (
                                <div className="h-36 rounded-xl overflow-hidden border border-white/[0.06] bg-white/[0.03]">
                                    {editingPost.mediaType === "video" ? (
                                        <div className="h-full flex items-center justify-center gap-2">
                                            <Film className="h-6 w-6 text-purple-400" />
                                            <span className="text-xs text-slate-500 font-bold">Video media</span>
                                        </div>
                                    ) : (
                                        <img src={editingPost.mediaUrl} alt="" className="h-full w-full object-cover" />
                                    )}
                                </div>
                            )}

                            {/* Title */}
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Sarlavha</label>
                                <input
                                    value={editingPost.title || ""}
                                    onChange={e => setEditingPost({ ...editingPost, title: e.target.value })}
                                    placeholder="Post sarlavhasi"
                                    className="w-full h-10 px-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-100 text-sm focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                                />
                            </div>

                            {/* Content */}
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Post mazmuni</label>
                                <textarea
                                    rows={5}
                                    value={editingPost.content || ""}
                                    onChange={e => setEditingPost({ ...editingPost, content: e.target.value })}
                                    className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-100 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                                />
                            </div>

                            {/* Media URL */}
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Media URL</label>
                                <input
                                    value={editingPost.mediaUrl || ""}
                                    onChange={e => setEditingPost({ ...editingPost, mediaUrl: e.target.value })}
                                    placeholder="https://example.com/image.jpg"
                                    className="w-full h-10 px-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-100 text-sm focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                                />
                            </div>

                            {/* Media type + Category */}
                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Media turi</label>
                                    <select
                                        value={editingPost.mediaType || "image"}
                                        onChange={e => setEditingPost({ ...editingPost, mediaType: e.target.value as "image" | "video" })}
                                        className="w-full h-10 px-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-100 text-sm focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                                    >
                                        <option value="image" className="bg-[#0e1829]">Rasm</option>
                                        <option value="video" className="bg-[#0e1829]">Video</option>
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Kategoriya</label>
                                    <input
                                        value={editingPost.category || ""}
                                        onChange={e => setEditingPost({ ...editingPost, category: e.target.value })}
                                        placeholder="xabar, yangilik..."
                                        className="w-full h-10 px-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-100 text-sm focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="px-5 pb-5 flex gap-2">
                        <button
                            onClick={() => setEditingPost(null)}
                            className="flex-1 h-11 rounded-xl border border-white/[0.08] text-slate-400 text-sm font-bold hover:text-slate-200 transition-colors"
                        >
                            Bekor qilish
                        </button>
                        <button
                            onClick={handleSaveEdit}
                            disabled={isSaving}
                            className="flex-1 h-11 rounded-xl bg-[#3C50E0] hover:bg-[#3C50E0]/90 text-white text-sm font-black transition-all shadow-lg shadow-[#3C50E0]/20 disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                            Saqlash
                        </button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default AdminNews;

// ── Post card ─────────────────────────────────────────────────────────────────
function PostCard({ post, onEdit, onDelete }: {
    post: PublicPost;
    onEdit: () => void;
    onDelete: () => void;
}) {
    return (
        <div className="p-4 flex gap-3">
            {/* Thumbnail */}
            <div className="h-16 w-16 rounded-xl bg-white/[0.05] border border-white/[0.06] overflow-hidden shrink-0 flex items-center justify-center">
                {post.mediaUrl ? (
                    post.mediaType === "video" ? (
                        <div className="h-full w-full bg-purple-500/10 flex items-center justify-center">
                            <Film className="h-6 w-6 text-purple-400" />
                        </div>
                    ) : (
                        <img
                            src={post.mediaUrl}
                            alt=""
                            className="h-full w-full object-cover"
                            onError={e => { e.currentTarget.style.display = "none"; }}
                        />
                    )
                ) : (
                    <Newspaper className="h-6 w-6 text-slate-600" />
                )}
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
                {/* Title */}
                <p className="text-[13px] font-black text-slate-100 truncate leading-tight mb-1">
                    {post.title || post.content?.slice(0, 40) || "Sarlavsiz"}
                </p>

                {/* Content preview */}
                {post.content && (
                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed mb-2">
                        {post.content}
                    </p>
                )}

                {/* Meta row */}
                <div className="flex items-center gap-3 flex-wrap">
                    {post.author?.fullName && (
                        <span className="flex items-center gap-1 text-[10px] text-slate-600 font-bold">
                            <User className="h-2.5 w-2.5" />
                            {post.author.fullName}
                        </span>
                    )}
                    {post.category && (
                        <span className="flex items-center gap-1 text-[10px] text-[#80CAEE] font-bold">
                            <Tag className="h-2.5 w-2.5" />
                            {post.category}
                        </span>
                    )}
                    <span className="flex items-center gap-1 text-[10px] text-slate-600 font-bold">
                        <Eye className="h-2.5 w-2.5" />
                        {post.views || 0}
                    </span>
                    <span className="flex items-center gap-1 text-[10px] text-slate-600 font-bold">
                        <Calendar className="h-2.5 w-2.5" />
                        {post.created_at
                            ? formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: uz })
                            : "—"}
                    </span>
                </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-1.5 shrink-0 justify-center">
                <button
                    onClick={onEdit}
                    className="h-8 w-8 rounded-lg bg-white/[0.05] hover:bg-[#3C50E0]/15 hover:text-[#3C50E0] flex items-center justify-center transition-colors text-slate-500"
                >
                    <Edit className="h-3.5 w-3.5" />
                </button>
                <button
                    onClick={onDelete}
                    className="h-8 w-8 rounded-lg bg-white/[0.05] hover:bg-red-500/15 hover:text-red-400 flex items-center justify-center transition-colors text-slate-500"
                >
                    <Trash2 className="h-3.5 w-3.5" />
                </button>
            </div>
        </div>
    );
}
