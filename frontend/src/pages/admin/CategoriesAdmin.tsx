import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tag, Plus, Trash2, Edit2, Check, X, Loader2, ChevronRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

interface Category {
    id: string;
    name_uz: string;
    name_ru?: string;
    name_en?: string;
    slug: string;
    parent_id?: string | null;
    icon?: string;
    commission: number;
    sort_order: number;
    is_active: boolean;
    product_count: number;
}

function slugify(s: string) {
    return s.toLowerCase().replace(/\s+/g, "-").replace(/[^\w-]/g, "");
}

export default function CategoriesAdmin() {
    const queryClient = useQueryClient();
    const [selected, setSelected] = useState<Category | null>(null);
    const [isCreating, setIsCreating] = useState(false);
    const [deleteModal, setDeleteModal] = useState<{ cat: Category; action: "delete_products" | "uncategorize" } | null>(null);

    const [form, setForm] = useState({
        name_uz: "",
        name_ru: "",
        name_en: "",
        slug: "",
        icon: "",
        commission: 10,
        sort_order: 0,
        is_active: true,
        parent_id: null as string | null,
    });

    const { data: categories = [], isLoading } = useQuery({
        queryKey: ["admin-categories"],
        queryFn: async () => {
            const { data, error } = await supabase
                .from("categories")
                .select("*")
                .order("sort_order");
            if (error) throw error;
            return (data || []) as Category[];
        },
    });

    const saveMutation = useMutation({
        mutationFn: async () => {
            if (selected && !isCreating) {
                const { error } = await supabase
                    .from("categories")
                    .update({ ...form })
                    .eq("id", selected.id);
                if (error) throw error;
            } else {
                const { error } = await supabase
                    .from("categories")
                    .insert([{ ...form }]);
                if (error) throw error;
            }
        },
        onSuccess: () => {
            toast.success(isCreating ? "Kategoriya yaratildi" : "Kategoriya yangilandi");
            queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
            setIsCreating(false);
            setSelected(null);
        },
        onError: (e: Error) => toast.error(e.message),
    });

    const toggleMutation = useMutation({
        mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
            const { error } = await supabase
                .from("categories")
                .update({ is_active })
                .eq("id", id);
            if (error) throw error;
        },
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-categories"] }),
        onError: () => toast.error("Xatolik yuz berdi"),
    });

    const deleteMutation = useMutation({
        mutationFn: async ({ id, action }: { id: string; action: string }) => {
            const { error } = await supabase.rpc("delete_category_with_action", {
                p_category_id: id,
                p_action: action,
            });
            if (error) throw error;
        },
        onSuccess: () => {
            toast.success("Kategoriya o'chirildi");
            queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
            setDeleteModal(null);
            setSelected(null);
        },
        onError: (e: Error) => toast.error(e.message),
    });

    const openEdit = (cat: Category) => {
        setIsCreating(false);
        setSelected(cat);
        setForm({
            name_uz: cat.name_uz,
            name_ru: cat.name_ru || "",
            name_en: cat.name_en || "",
            slug: cat.slug,
            icon: cat.icon || "",
            commission: cat.commission,
            sort_order: cat.sort_order,
            is_active: cat.is_active,
            parent_id: cat.parent_id || null,
        });
    };

    const openCreate = () => {
        setSelected(null);
        setIsCreating(true);
        setForm({ name_uz: "", name_ru: "", name_en: "", slug: "", icon: "", commission: 10, sort_order: 0, is_active: true, parent_id: null });
    };

    const roots = categories.filter((c) => !c.parent_id);
    const children = (parentId: string) => categories.filter((c) => c.parent_id === parentId);
    const showForm = selected !== null || isCreating;

    return (
        <div className="min-h-screen bg-[#070d1a] text-slate-100 p-4 lg:p-6">
            <div className="mb-6 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-black text-slate-100">Kategoriyalar</h1>
                    <p className="text-slate-400 text-sm mt-0.5">Mahsulot kategoriyalarini boshqarish</p>
                </div>
                <button
                    onClick={openCreate}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 rounded-xl text-sm font-bold text-indigo-300 transition-all"
                >
                    <Plus className="h-4 w-4" />
                    Yangi kategoriya
                </button>
            </div>

            <div className="flex flex-col lg:flex-row gap-4">
                {/* Left: Tree */}
                <div className="lg:w-1/2 bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                    <div className="p-4 border-b border-white/[0.06]">
                        <p className="font-bold text-slate-200 text-sm">Kategoriyalar daraxti</p>
                    </div>
                    {isLoading ? (
                        <div className="p-6 flex items-center justify-center">
                            <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
                        </div>
                    ) : roots.length === 0 ? (
                        <div className="p-8 text-center text-slate-600">Kategoriyalar yo'q</div>
                    ) : (
                        <ul className="divide-y divide-white/[0.04]">
                            {roots.map((cat) => (
                                <li key={cat.id}>
                                    <div
                                        className={`flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-white/[0.03] transition-colors ${selected?.id === cat.id ? "bg-indigo-500/10" : ""}`}
                                        onClick={() => openEdit(cat)}
                                    >
                                        <span className="text-xl w-8 text-center">{cat.icon || "📦"}</span>
                                        <div className="flex-1">
                                            <p className="text-sm font-bold text-slate-200">{cat.name_uz}</p>
                                            <p className="text-xs text-slate-500">{cat.product_count || 0} mahsulot · {cat.commission}% komissiya</p>
                                        </div>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); toggleMutation.mutate({ id: cat.id, is_active: !cat.is_active }); }}
                                            className={`p-1 rounded-md transition-all ${cat.is_active ? "text-emerald-400" : "text-slate-600"}`}
                                        >
                                            {cat.is_active ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                                        </button>
                                        <ChevronRight className="h-3.5 w-3.5 text-slate-600" />
                                    </div>
                                    {/* Children */}
                                    {children(cat.id).map((child) => (
                                        <div
                                            key={child.id}
                                            className={`flex items-center gap-3 pl-12 pr-4 py-2.5 cursor-pointer hover:bg-white/[0.03] transition-colors border-t border-white/[0.03] ${selected?.id === child.id ? "bg-indigo-500/10" : ""}`}
                                            onClick={() => openEdit(child)}
                                        >
                                            <span className="text-sm w-6 text-center">{child.icon || "•"}</span>
                                            <div className="flex-1">
                                                <p className="text-xs font-bold text-slate-300">{child.name_uz}</p>
                                                <p className="text-[10px] text-slate-600">{child.product_count || 0} mahsulot</p>
                                            </div>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); toggleMutation.mutate({ id: child.id, is_active: !child.is_active }); }}
                                                className={`p-1 rounded-md transition-all ${child.is_active ? "text-emerald-400" : "text-slate-600"}`}
                                            >
                                                {child.is_active ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                                            </button>
                                        </div>
                                    ))}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {/* Right: Form */}
                {showForm && (
                    <div className="lg:w-1/2 bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-bold text-slate-200">{isCreating ? "Yangi kategoriya" : "Kategoriyani tahrirlash"}</h3>
                            {!isCreating && selected && (
                                <button
                                    onClick={() => setDeleteModal({ cat: selected, action: "uncategorize" })}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-lg text-xs font-bold text-red-400 transition-all"
                                >
                                    <Trash2 className="h-3 w-3" />
                                    O'chirish
                                </button>
                            )}
                        </div>

                        <div className="space-y-3">
                            <div>
                                <label className="text-xs font-bold text-slate-500 mb-1 block">Nomi (O'zbekcha) *</label>
                                <input
                                    type="text"
                                    value={form.name_uz}
                                    onChange={(e) => setForm({ ...form, name_uz: e.target.value, slug: slugify(e.target.value) })}
                                    className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50"
                                    placeholder="Kategoriya nomi..."
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-slate-500 mb-1 block">Ruscha</label>
                                    <input type="text" value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })}
                                        className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" placeholder="Ruscha..." />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-500 mb-1 block">Inglizcha</label>
                                    <input type="text" value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })}
                                        className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" placeholder="English..." />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-slate-500 mb-1 block">Slug</label>
                                    <input type="text" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })}
                                        className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 font-mono focus:outline-none focus:border-indigo-500/50" placeholder="slug-here..." />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-500 mb-1 block">Emoji/icon</label>
                                    <input type="text" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })}
                                        className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-center focus:outline-none focus:border-indigo-500/50" placeholder="📦" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-bold text-slate-500 mb-1 block">Komissiya (%)</label>
                                    <input type="number" min={0} max={100} value={form.commission} onChange={(e) => setForm({ ...form, commission: Number(e.target.value) })}
                                        className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-500 mb-1 block">Tartib raqami</label>
                                    <input type="number" min={0} value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}
                                        className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-500 mb-1 block">Yuqori kategoriya (ixtiyoriy)</label>
                                <select
                                    value={form.parent_id || ""}
                                    onChange={(e) => setForm({ ...form, parent_id: e.target.value || null })}
                                    className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50"
                                >
                                    <option value="">Asosiy kategoriya</option>
                                    {roots.filter(r => r.id !== selected?.id).map((r) => (
                                        <option key={r.id} value={r.id}>{r.name_uz}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setForm({ ...form, is_active: !form.is_active })}
                                    className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${form.is_active ? "bg-emerald-500" : "bg-slate-700"}`}
                                >
                                    <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${form.is_active ? "translate-x-5" : "translate-x-1"}`} />
                                </button>
                                <span className="text-sm text-slate-300">Faol</span>
                            </div>
                        </div>

                        <div className="flex gap-2 pt-2">
                            <button
                                onClick={() => { setSelected(null); setIsCreating(false); }}
                                className="flex-1 py-2.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] rounded-xl text-sm font-bold text-slate-400 transition-all"
                            >
                                Bekor qilish
                            </button>
                            <button
                                onClick={() => saveMutation.mutate()}
                                disabled={saveMutation.isPending || !form.name_uz}
                                className="flex-1 py-2.5 bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 rounded-xl text-sm font-bold text-indigo-300 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {saveMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                Saqlash
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Delete Modal */}
            {deleteModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
                    <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 max-w-md w-full space-y-4">
                        <h3 className="font-black text-slate-100">Kategoriyani o'chirish</h3>
                        <p className="text-slate-400 text-sm">
                            <span className="font-bold text-slate-200">"{deleteModal.cat.name_uz}"</span> kategoriyasini o'chirishda mahsulotlar nima bo'lsin?
                        </p>
                        <div className="space-y-2">
                            {[
                                { action: "delete_products" as const, label: "Barcha mahsulotlarni o'chirish", color: "red" },
                                { action: "uncategorize" as const, label: "Mahsulotlarni kategoriyasiz qoldirish", color: "amber" },
                            ].map((opt) => (
                                <button
                                    key={opt.action}
                                    onClick={() => deleteMutation.mutate({ id: deleteModal.cat.id, action: opt.action })}
                                    disabled={deleteMutation.isPending}
                                    className={`w-full py-3 rounded-xl text-sm font-bold border transition-all ${opt.color === "red"
                                        ? "bg-red-500/10 hover:bg-red-500/20 border-red-500/20 text-red-400"
                                        : "bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/20 text-amber-400"
                                        }`}
                                >
                                    {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : opt.label}
                                </button>
                            ))}
                        </div>
                        <button
                            onClick={() => setDeleteModal(null)}
                            className="w-full py-2.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] rounded-xl text-sm font-bold text-slate-400 transition-all"
                        >
                            Bekor qilish
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
