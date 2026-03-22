import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import {
    ShoppingBag, Trash2, Edit, Search, Package,
    Save, X, Loader2, Tag, RefreshCw, Plus,
    CheckCircle, AlertCircle, ChevronRight, Download
} from "lucide-react";
import { AdminPagination, PageSize } from "@/components/admin/AdminPagination";
import { cn, formatCurrencySymbol } from "@/lib/utils";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ExportModal } from "@/components/admin/ExportModal";
import { getExportFilename } from "@/lib/exportUtils";

export default function ProductsList() {
    const [products, setProducts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [stockFilter, setStockFilter] = useState<"all" | "in" | "out">("all");
    const [editingProduct, setEditingProduct] = useState<any>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [exportOpen, setExportOpen] = useState(false);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState<PageSize>(20);

    useEffect(() => { fetchProducts(); }, []);

    const fetchProducts = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from("products")
                .select("*")
                .order("id", { ascending: false });
            if (error) throw error;
            setProducts(data || []);
        } catch (error: any) {
            toast.error("Yuklashda xatolik: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm("Mahsulotni o'chirishni tasdiqlaysizmi?")) return;
        try {
            const { error } = await supabase.from("products").delete().eq("id", id);
            if (error) throw error;
            toast.success("Mahsulot o'chirildi");
            fetchProducts();
        } catch (error: any) {
            toast.error("O'chirishda xatolik: " + error.message);
        }
    };

    const handleSaveEdit = async () => {
        if (!editingProduct) return;
        setIsSaving(true);
        try {
            const { error } = await supabase
                .from("products")
                .update({
                    title: editingProduct.title,
                    price: editingProduct.price,
                    description: editingProduct.description,
                    category: editingProduct.category,
                    in_stock: editingProduct.in_stock,
                })
                .eq("id", editingProduct.id);
            if (error) throw error;
            toast.success("Mahsulot yangilandi");
            setEditingProduct(null);
            fetchProducts();
        } catch (error: any) {
            toast.error("Yangilashda xatolik: " + error.message);
        } finally {
            setIsSaving(false);
        }
    };

    const toggleStock = async (id: string, current: boolean) => {
        try {
            const { error } = await supabase.from("products").update({ in_stock: !current }).eq("id", id);
            if (error) throw error;
            setProducts(prev => prev.map(p => p.id === id ? { ...p, in_stock: !current } : p));
            toast.success(current ? "Tugagan deb belgilandi" : "Sotuvda deb belgilandi");
        } catch (error: any) {
            toast.error("Xatolik: " + error.message);
        }
    };

    const filtered = products.filter(p => {
        const q = searchQuery.toLowerCase();
        const matchSearch = !q || (p.title?.toLowerCase() || "").includes(q)
            || (p.category?.toLowerCase() || "").includes(q)
            || (p.id?.toString() || "").includes(q);
        const matchStock = stockFilter === "all"
            || (stockFilter === "in" && p.in_stock)
            || (stockFilter === "out" && !p.in_stock);
        return matchSearch && matchStock;
    });

    const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);
    const inStockCount = products.filter(p => p.in_stock).length;
    const outStockCount = products.filter(p => !p.in_stock).length;

    const EXPORT_COLUMNS = [
        { key: "id", label: "ID", width: 10 },
        { key: "title", label: "Nomi", width: 28 },
        { key: "category", label: "Kategoriya", width: 18 },
        { key: "price", label: "Narx", width: 14 },
        { key: "currency", label: "Valyuta", width: 10 },
        { key: "views", label: "Ko'rishlar", width: 12 },
        { key: "in_stock", label: "Sotuvda", width: 12 },
        { key: "created_at", label: "Yaratilgan", width: 18 },
    ];

    const exportRows = filtered.map(p => ({
        id: p.id ?? "—",
        title: p.title || "—",
        category: p.category || "—",
        price: p.price ?? 0,
        currency: formatCurrencySymbol?.(p.currency) ?? p.currency ?? "—",
        views: p.views ?? 0,
        in_stock: p.in_stock ? "Ha" : "Yo'q",
        created_at: p.created_at ? new Date(p.created_at).toLocaleDateString("uz-UZ") : "—",
    }));

    return (
        <div className="space-y-4 pb-6">
            <ExportModal
                open={exportOpen}
                onClose={() => setExportOpen(false)}
                title="Mahsulotlar Hisoboti"
                subtitle={`Jami ${filtered.length} ta mahsulot`}
                filename={getExportFilename("mahsulotlar")}
                columns={EXPORT_COLUMNS}
                rows={exportRows}
            />
            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-start justify-between gap-3 mb-5">
                    <div>
                        <div className="flex items-center gap-2 mb-0.5">
                            <ShoppingBag className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                            <h1 className="text-xl font-black text-slate-100 tracking-tight">Mahsulotlar Ombori</h1>
                        </div>
                        <p className="text-slate-500 text-xs">Platformadagi barcha mahsulotlar boshqaruvi</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setExportOpen(true)}
                            className="h-9 px-3 rounded-xl bg-[#3C50E0]/10 hover:bg-[#3C50E0]/20 border border-[#3C50E0]/20 text-[#3C50E0] flex items-center gap-1.5 text-[11px] font-black transition-colors shrink-0"
                        >
                            <Download className="h-3.5 w-3.5" />
                            Eksport
                        </button>
                        <button
                            onClick={fetchProducts}
                            className="h-9 w-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-center transition-colors shrink-0"
                        >
                            <RefreshCw className="h-4 w-4 text-slate-400" />
                        </button>
                    </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-2">
                    <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-1.5 mb-1">
                            <Package className="h-3.5 w-3.5 text-[#3C50E0]" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Jami</span>
                        </div>
                        <p className="text-2xl font-black text-slate-100">{products.length}</p>
                    </div>
                    <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-1.5 mb-1">
                            <CheckCircle className="h-3.5 w-3.5 text-emerald-400" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Sotuvda</span>
                        </div>
                        <p className="text-2xl font-black text-emerald-400">{inStockCount}</p>
                    </div>
                    <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-1.5 mb-1">
                            <AlertCircle className="h-3.5 w-3.5 text-red-400" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Tugagan</span>
                        </div>
                        <p className="text-2xl font-black text-red-400">{outStockCount}</p>
                    </div>
                </div>
            </div>

            {/* Search */}
            <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                    type="text"
                    placeholder="Nomi, kategoriya yoki ID..."
                    value={searchQuery}
                    onChange={e => { setSearchQuery(e.target.value); setPage(1); }}
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#0e1829] border border-white/[0.08] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                />
            </div>

            {/* Stock filter tabs */}
            <div className="flex gap-2">
                {([
                    { key: "all", label: "Barchasi", count: products.length },
                    { key: "in",  label: "Sotuvda",  count: inStockCount },
                    { key: "out", label: "Tugagan",  count: outStockCount },
                ] as const).map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => { setStockFilter(tab.key); setPage(1); }}
                        className={cn(
                            "flex-1 h-9 rounded-xl text-xs font-black transition-all border flex items-center justify-center gap-1.5",
                            stockFilter === tab.key
                                ? "bg-[#3C50E0] border-[#3C50E0] text-white shadow-lg shadow-[#3C50E0]/20"
                                : "bg-white/[0.04] border-white/[0.06] text-slate-500 hover:text-slate-300"
                        )}
                    >
                        {tab.label}
                        <span className={cn(
                            "text-[10px] px-1.5 py-0.5 rounded-full font-black",
                            stockFilter === tab.key ? "bg-white/20" : "bg-white/[0.06]"
                        )}>
                            {tab.count}
                        </span>
                    </button>
                ))}
            </div>

            {/* Product list */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">

                {/* ── LOADING skeleton ── */}
                {loading && (
                    <div className="divide-y divide-white/[0.04]">
                        {Array.from({ length: 6 }).map((_, i) => (
                            <div key={i} className="flex items-center gap-3 p-4 animate-pulse">
                                <div className="h-10 w-10 rounded-lg bg-white/[0.06] shrink-0" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-3 bg-white/[0.06] rounded w-2/5" />
                                    <div className="h-2.5 bg-white/[0.04] rounded w-1/4" />
                                </div>
                                <div className="h-6 w-20 bg-white/[0.04] rounded-full shrink-0" />
                                <div className="h-7 w-16 bg-white/[0.04] rounded-lg shrink-0" />
                            </div>
                        ))}
                    </div>
                )}

                {/* ── EMPTY state ── */}
                {!loading && filtered.length === 0 && (
                    <div className="flex flex-col items-center py-16 gap-3">
                        <div className="h-14 w-14 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                            <Package className="h-7 w-7 text-slate-700" />
                        </div>
                        <p className="text-slate-600 font-bold text-sm">Mahsulotlar topilmadi</p>
                    </div>
                )}

                {!loading && filtered.length > 0 && (
                    <>
                        {/* ══ MOBILE card list ══════════════════════════════════ */}
                        <div className="lg:hidden divide-y divide-white/[0.04]">
                            {paginated.map((p) => (
                                <div key={p.id} className="flex items-center gap-3 px-4 py-3.5">
                                    <div className="h-12 w-12 rounded-xl bg-white/[0.05] border border-white/[0.06] flex items-center justify-center shrink-0">
                                        <ShoppingBag className="h-5 w-5 text-slate-500" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[13px] font-black text-slate-100 truncate">{p.title}</p>
                                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                            <span className="flex items-center gap-1 text-[10px] font-bold text-[#80CAEE]">
                                                <Tag className="h-2.5 w-2.5" />{p.category || "—"}
                                            </span>
                                            <span className="text-[10px] font-black text-slate-300">
                                                {p.price?.toLocaleString()} {formatCurrencySymbol(p.currency || "UZS")}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                            onClick={() => toggleStock(p.id, p.in_stock)}
                                            className={cn(
                                                "h-6 px-2 rounded-full text-[10px] font-black flex items-center gap-1 border transition-colors",
                                                p.in_stock
                                                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20"
                                                    : "bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/20"
                                            )}
                                        >
                                            <div className={cn("h-1.5 w-1.5 rounded-full", p.in_stock ? "bg-emerald-400" : "bg-red-400")} />
                                            {p.in_stock ? "Sotuvda" : "Tugagan"}
                                        </button>
                                        <button onClick={() => setEditingProduct({ ...p })} className="h-8 w-8 rounded-lg bg-white/[0.05] hover:bg-[#3C50E0]/15 hover:text-[#3C50E0] flex items-center justify-center transition-colors text-slate-500">
                                            <Edit className="h-3.5 w-3.5" />
                                        </button>
                                        <button onClick={() => handleDelete(p.id)} className="h-8 w-8 rounded-lg bg-white/[0.05] hover:bg-red-500/15 hover:text-red-400 flex items-center justify-center transition-colors text-slate-500">
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* ══ DESKTOP table ═════════════════════════════════════ */}
                        <div className="hidden lg:block">
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-white/[0.06]">
                                        <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest w-12">#</th>
                                        <th className="text-left px-4 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Mahsulot</th>
                                        <th className="text-left px-4 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest w-40">Kategoriya</th>
                                        <th className="text-left px-4 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest w-36">Narx</th>
                                        <th className="text-center px-4 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest w-32">Holat</th>
                                        <th className="text-right px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest w-28">Amallar</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/[0.04]">
                                    {paginated.map((p, idx) => (
                                        <tr key={p.id} className="group hover:bg-white/[0.02] transition-colors">
                                            {/* # */}
                                            <td className="px-5 py-3.5">
                                                <div className="h-9 w-9 rounded-lg bg-white/[0.04] border border-white/[0.05] flex items-center justify-center">
                                                    <ShoppingBag className="h-4 w-4 text-slate-600" />
                                                </div>
                                            </td>
                                            {/* Name */}
                                            <td className="px-4 py-3.5">
                                                <p className="text-[13px] font-semibold text-slate-100 truncate max-w-[280px]">{p.title}</p>
                                                <p className="text-[11px] text-slate-600 font-mono mt-0.5">{p.id?.slice(0, 8)}…</p>
                                            </td>
                                            {/* Category */}
                                            <td className="px-4 py-3.5">
                                                <span className="flex items-center gap-1.5 text-[12px] font-medium text-[#80CAEE]">
                                                    <Tag className="h-3 w-3 shrink-0" />{p.category || "—"}
                                                </span>
                                            </td>
                                            {/* Price */}
                                            <td className="px-4 py-3.5">
                                                <span className="text-[13px] font-semibold text-slate-200 tabular-nums">
                                                    {p.price?.toLocaleString()}
                                                </span>
                                                <span className="text-[11px] text-slate-600 ml-1">{formatCurrencySymbol(p.currency || "UZS")}</span>
                                            </td>
                                            {/* Stock */}
                                            <td className="px-4 py-3.5 text-center">
                                                <button
                                                    onClick={() => toggleStock(p.id, p.in_stock)}
                                                    className={cn(
                                                        "inline-flex items-center gap-1.5 h-6 px-3 rounded-full text-[11px] font-bold border transition-colors",
                                                        p.in_stock
                                                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20"
                                                            : "bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/20"
                                                    )}
                                                >
                                                    <div className={cn("h-1.5 w-1.5 rounded-full", p.in_stock ? "bg-emerald-400" : "bg-red-400")} />
                                                    {p.in_stock ? "Sotuvda" : "Tugagan"}
                                                </button>
                                            </td>
                                            {/* Actions */}
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button
                                                        onClick={() => setEditingProduct({ ...p })}
                                                        className="h-8 w-8 rounded-lg bg-white/[0.04] hover:bg-[#3C50E0]/15 hover:text-[#3C50E0] flex items-center justify-center transition-colors text-slate-500 border border-white/[0.05]"
                                                        title="Tahrirlash"
                                                    >
                                                        <Edit className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(p.id)}
                                                        className="h-8 w-8 rounded-lg bg-white/[0.04] hover:bg-red-500/15 hover:text-red-400 flex items-center justify-center transition-colors text-slate-500 border border-white/[0.05]"
                                                        title="O'chirish"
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

                        {/* Pagination */}
                        <div className="px-4 lg:px-5">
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

            {/* Edit Dialog */}
            <Dialog open={!!editingProduct} onOpenChange={o => { if (!o) setEditingProduct(null); }}>
                <DialogContent className="w-[calc(100%-2rem)] max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-[#070d1a] border-white/[0.08] p-0 [&>button]:hidden">
                    <DialogHeader className="px-5 pt-5 pb-0">
                        <div className="flex items-center justify-between">
                            <DialogTitle className="text-base font-black text-slate-100">Mahsulotni tahrirlash</DialogTitle>
                            <button
                                onClick={() => setEditingProduct(null)}
                                className="h-7 w-7 rounded-lg bg-white/[0.05] flex items-center justify-center text-slate-400 hover:text-slate-200"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    </DialogHeader>

                    {editingProduct && (
                        <div className="px-5 py-4 space-y-4">
                            {/* Product icon preview */}
                            <div className="flex items-center gap-3 p-3 bg-white/[0.03] rounded-xl border border-white/[0.06]">
                                <div className="h-10 w-10 rounded-xl bg-[#3C50E0]/10 border border-[#3C50E0]/20 flex items-center justify-center shrink-0">
                                    <ShoppingBag className="h-5 w-5 text-[#3C50E0]" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-black text-slate-300 truncate">{editingProduct.title}</p>
                                    <p className="text-[10px] text-slate-600 font-mono">{editingProduct.id?.slice(0, 16)}…</p>
                                </div>
                            </div>

                            {/* Name */}
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Mahsulot nomi</label>
                                <input
                                    value={editingProduct.title}
                                    onChange={e => setEditingProduct({ ...editingProduct, title: e.target.value })}
                                    className="w-full h-10 px-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-100 text-sm focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                                />
                            </div>

                            {/* Price + Category */}
                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Narxi</label>
                                    <input
                                        type="number"
                                        value={editingProduct.price}
                                        onChange={e => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })}
                                        className="w-full h-10 px-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-100 text-sm focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Kategoriya</label>
                                    <input
                                        value={editingProduct.category || ""}
                                        onChange={e => setEditingProduct({ ...editingProduct, category: e.target.value })}
                                        className="w-full h-10 px-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-100 text-sm focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                                    />
                                </div>
                            </div>

                            {/* Stock status */}
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Holati</label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setEditingProduct({ ...editingProduct, in_stock: true })}
                                        className={cn(
                                            "h-10 rounded-xl text-sm font-black border transition-all flex items-center justify-center gap-2",
                                            editingProduct.in_stock
                                                ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                                                : "bg-white/[0.04] border-white/[0.08] text-slate-500 hover:text-slate-300"
                                        )}
                                    >
                                        <CheckCircle className="h-4 w-4" />
                                        Sotuvda
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setEditingProduct({ ...editingProduct, in_stock: false })}
                                        className={cn(
                                            "h-10 rounded-xl text-sm font-black border transition-all flex items-center justify-center gap-2",
                                            !editingProduct.in_stock
                                                ? "bg-red-500/15 border-red-500/30 text-red-400"
                                                : "bg-white/[0.04] border-white/[0.08] text-slate-500 hover:text-slate-300"
                                        )}
                                    >
                                        <AlertCircle className="h-4 w-4" />
                                        Tugagan
                                    </button>
                                </div>
                            </div>

                            {/* Description */}
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Tavsif</label>
                                <textarea
                                    rows={3}
                                    value={editingProduct.description || ""}
                                    onChange={e => setEditingProduct({ ...editingProduct, description: e.target.value })}
                                    className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-100 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                                />
                            </div>
                        </div>
                    )}

                    <div className="px-5 pb-5 flex gap-2">
                        <button
                            onClick={() => setEditingProduct(null)}
                            className="flex-1 h-11 rounded-xl border border-white/[0.08] text-slate-400 text-sm font-bold transition-colors hover:text-slate-200"
                        >
                            Bekor qilish
                        </button>
                        <button
                            onClick={handleSaveEdit}
                            disabled={isSaving}
                            className="flex-1 h-11 rounded-xl bg-[#3C50E0] hover:bg-[#3C50E0]/90 text-white text-sm font-black transition-all shadow-lg shadow-[#3C50E0]/20 disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                            {isSaving
                                ? <Loader2 className="h-4 w-4 animate-spin" />
                                : <Save className="h-4 w-4" />
                            }
                            Saqlash
                        </button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
