import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Zap, Plus, X, Loader2, Square, Search } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { format } from "date-fns";
import { uz } from "date-fns/locale";

function Countdown({ endsAt }: { endsAt: string }) {
    const [time, setTime] = useState("");

    useEffect(() => {
        const update = () => {
            const diff = new Date(endsAt).getTime() - Date.now();
            if (diff <= 0) { setTime("Tugadi"); return; }
            const h = Math.floor(diff / 3600000);
            const m = Math.floor((diff % 3600000) / 60000);
            const s = Math.floor((diff % 60000) / 1000);
            setTime(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`);
        };
        update();
        const id = setInterval(update, 1000);
        return () => clearInterval(id);
    }, [endsAt]);

    return <span className="font-mono font-black text-emerald-400 text-2xl">{time}</span>;
}

const STATUS_COLORS: Record<string, string> = {
    scheduled: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    active: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    ended: "bg-slate-500/10 text-slate-400 border-slate-500/20",
    cancelled: "bg-red-500/10 text-red-400 border-red-500/20",
};

const STATUS_LABELS: Record<string, string> = {
    scheduled: "Rejalashtirilgan",
    active: "Aktiv",
    ended: "Tugagan",
    cancelled: "Bekor qilingan",
};

function getSaleStatus(sale: any): string {
    if (!sale.is_active) return "cancelled";
    const now = new Date();
    const starts = new Date(sale.starts_at);
    const ends = new Date(sale.ends_at);
    if (now < starts) return "scheduled";
    if (now > ends) return "ended";
    return "active";
}

export default function FlashSalesAdmin() {
    const queryClient = useQueryClient();
    const [showCreate, setShowCreate] = useState(false);
    const [productSearch, setProductSearch] = useState("");
    const [selectedProducts, setSelectedProducts] = useState<any[]>([]);
    const [form, setForm] = useState({
        title: "",
        description: "",
        discount_pct: 20,
        starts_at: new Date().toISOString().slice(0, 16),
        ends_at: "",
    });

    const { data: sales = [], isLoading } = useQuery({
        queryKey: ["admin-flash-sales"],
        queryFn: async () => {
            const { data, error } = await supabase
                .from("flash_sales")
                .select("*")
                .order("created_at", { ascending: false });
            if (error) throw error;
            return data || [];
        },
    });

    const { data: productResults = [] } = useQuery({
        queryKey: ["admin-product-search", productSearch],
        queryFn: async () => {
            if (!productSearch.trim()) return [];
            const { data } = await supabase
                .from("products")
                .select("id, name, price, images")
                .ilike("name", `%${productSearch}%`)
                .limit(10);
            return data || [];
        },
        enabled: productSearch.length > 1,
    });

    const createMutation = useMutation({
        mutationFn: async () => {
            const user = (await supabase.auth.getUser()).data.user;
            const { data: sale, error } = await supabase
                .from("flash_sales")
                .insert([{
                    title: form.title,
                    description: form.description,
                    discount_pct: form.discount_pct,
                    starts_at: form.starts_at,
                    ends_at: form.ends_at,
                    is_active: true,
                    created_by: user?.id,
                }])
                .select()
                .single();
            if (error) throw error;

            if (selectedProducts.length > 0) {
                const { error: pe } = await supabase.from("flash_sale_products").insert(
                    selectedProducts.map((p) => ({
                        flash_sale_id: sale.id,
                        product_id: p.id,
                        original_price: p.price,
                        sale_price: p.price * (1 - form.discount_pct / 100),
                    }))
                );
                if (pe) throw pe;
            }
        },
        onSuccess: () => {
            toast.success("Flash savdo yaratildi");
            queryClient.invalidateQueries({ queryKey: ["admin-flash-sales"] });
            setShowCreate(false);
            setSelectedProducts([]);
            setForm({ title: "", description: "", discount_pct: 20, starts_at: new Date().toISOString().slice(0, 16), ends_at: "" });
        },
        onError: (e: Error) => toast.error(e.message),
    });

    const stopMutation = useMutation({
        mutationFn: async (id: string) => {
            const { error } = await supabase.from("flash_sales").update({ is_active: false }).eq("id", id);
            if (error) throw error;
        },
        onSuccess: () => {
            toast.success("Flash savdo to'xtatildi");
            queryClient.invalidateQueries({ queryKey: ["admin-flash-sales"] });
        },
        onError: () => toast.error("Xatolik"),
    });

    const activeSale = sales.find((s: any) => getSaleStatus(s) === "active");

    const addProduct = (p: any) => {
        if (!selectedProducts.find((sp) => sp.id === p.id)) {
            setSelectedProducts([...selectedProducts, p]);
        }
        setProductSearch("");
    };

    const removeProduct = (id: string) => {
        setSelectedProducts(selectedProducts.filter((p) => p.id !== id));
    };

    return (
        <div className="min-h-screen bg-[#070d1a] text-slate-100 p-4 lg:p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-black">Flash savdolar</h1>
                    <p className="text-slate-400 text-sm mt-0.5">Vaqtinchalik chegirma aksiyalarini boshqarish</p>
                </div>
                <button
                    onClick={() => setShowCreate(!showCreate)}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 rounded-xl text-sm font-bold text-indigo-300 transition-all"
                >
                    <Plus className="h-4 w-4" />
                    Yaratish
                </button>
            </div>

            {/* Active Banner */}
            {activeSale && (
                <div className="bg-gradient-to-br from-emerald-950/50 to-[#0e1829] border border-emerald-500/20 rounded-2xl p-6">
                    <div className="flex items-start justify-between flex-wrap gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                                <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest">Hozir aktiv</span>
                            </div>
                            <h2 className="text-xl font-black text-slate-100">{activeSale.title}</h2>
                            <p className="text-slate-400 text-sm mt-1">{activeSale.discount_pct}% chegirma</p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs text-slate-500 mb-1">Tugashiga qoldi</p>
                            <Countdown endsAt={activeSale.ends_at} />
                            <button
                                onClick={() => stopMutation.mutate(activeSale.id)}
                                disabled={stopMutation.isPending}
                                className="mt-3 flex items-center gap-2 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-xl text-xs font-bold text-red-400 transition-all"
                            >
                                <Square className="h-3 w-3" />
                                To'xtatish
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Create Form */}
            {showCreate && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="font-bold text-slate-200">Yangi flash savdo</h3>
                        <button onClick={() => setShowCreate(false)} className="text-slate-500 hover:text-slate-300">
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2">
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Sarlavha *</label>
                            <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" placeholder="Flash savdo nomi..." />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Chegirma foizi (%) *</label>
                            <input type="number" min={1} max={90} value={form.discount_pct} onChange={(e) => setForm({ ...form, discount_pct: Number(e.target.value) })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                        </div>
                        <div />
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Boshlanish *</label>
                            <input type="datetime-local" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Tugash *</label>
                            <input type="datetime-local" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                        </div>
                    </div>

                    {/* Product Search */}
                    <div>
                        <label className="text-xs font-bold text-slate-500 mb-1 block">Mahsulotlar qo'shish</label>
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                            <input
                                type="text"
                                value={productSearch}
                                onChange={(e) => setProductSearch(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50"
                                placeholder="Mahsulot qidirish..."
                            />
                        </div>
                        {productResults.length > 0 && (
                            <div className="mt-1 bg-[#070d1a] border border-white/[0.08] rounded-xl overflow-hidden">
                                {productResults.map((p: any) => (
                                    <button
                                        key={p.id}
                                        onClick={() => addProduct(p)}
                                        className="w-full flex items-center gap-3 px-3 py-2 hover:bg-white/[0.04] transition-colors text-left"
                                    >
                                        {p.images?.[0] && <img src={p.images[0]} alt="" className="h-8 w-8 rounded-lg object-cover" />}
                                        <div>
                                            <p className="text-sm font-bold text-slate-200">{p.name}</p>
                                            <p className="text-xs text-slate-500">
                                                {Number(p.price).toLocaleString()} → <span className="text-emerald-400">{Math.round(p.price * (1 - form.discount_pct / 100)).toLocaleString()}</span> so'm
                                            </p>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                        {selectedProducts.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-2">
                                {selectedProducts.map((p) => (
                                    <span key={p.id} className="flex items-center gap-1.5 px-2 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-lg text-xs font-bold text-indigo-400">
                                        {p.name}
                                        <button onClick={() => removeProduct(p.id)}><X className="h-3 w-3" /></button>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    <button
                        onClick={() => createMutation.mutate()}
                        disabled={createMutation.isPending || !form.title || !form.ends_at}
                        className="w-full py-3 bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 rounded-xl text-sm font-bold text-indigo-300 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                        Flash savdo yaratish
                    </button>
                </div>
            )}

            {/* Sales List */}
            <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                <div className="p-4 border-b border-white/[0.06]">
                    <h3 className="font-bold text-slate-200">Barcha flash savdolar</h3>
                </div>
                {isLoading ? (
                    <div className="p-8 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-indigo-400" /></div>
                ) : sales.length === 0 ? (
                    <div className="p-8 text-center text-slate-600">Flash savdolar yo'q</div>
                ) : (
                    <table className="w-full hidden lg:table">
                        <thead>
                            <tr className="border-b border-white/[0.06]">
                                {["#", "Nomi", "Chegirma", "Boshlanish", "Tugash", "Holat", "Amallar"].map((h) => (
                                    <th key={h} className="text-left px-4 py-3 text-xs font-bold text-slate-500">{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {sales.map((sale: any, i: number) => {
                                const status = getSaleStatus(sale);
                                return (
                                    <tr key={sale.id} className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors">
                                        <td className="px-4 py-3 text-slate-600 text-xs">{i + 1}</td>
                                        <td className="px-4 py-3 text-sm font-bold text-slate-200">{sale.title}</td>
                                        <td className="px-4 py-3 text-sm font-bold text-emerald-400">{sale.discount_pct}%</td>
                                        <td className="px-4 py-3 text-xs text-slate-400">{format(new Date(sale.starts_at), "dd MMM HH:mm", { locale: uz })}</td>
                                        <td className="px-4 py-3 text-xs text-slate-400">{format(new Date(sale.ends_at), "dd MMM HH:mm", { locale: uz })}</td>
                                        <td className="px-4 py-3">
                                            <span className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-bold border w-fit ${STATUS_COLORS[status]}`}>
                                                {status === "active" && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />}
                                                {STATUS_LABELS[status]}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            {status === "active" && (
                                                <button
                                                    onClick={() => stopMutation.mutate(sale.id)}
                                                    className="flex items-center gap-1 px-2 py-1 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-lg text-xs font-bold text-red-400 transition-all"
                                                >
                                                    <Square className="h-3 w-3" />
                                                    To'xtatish
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
                {/* Mobile */}
                <div className="lg:hidden divide-y divide-white/[0.04]">
                    {sales.map((sale: any) => {
                        const status = getSaleStatus(sale);
                        return (
                            <div key={sale.id} className="p-4 space-y-2">
                                <div className="flex items-center justify-between">
                                    <p className="font-bold text-slate-200 text-sm">{sale.title}</p>
                                    <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${STATUS_COLORS[status]}`}>{STATUS_LABELS[status]}</span>
                                </div>
                                <p className="text-xs text-slate-500">{sale.discount_pct}% chegirma</p>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
