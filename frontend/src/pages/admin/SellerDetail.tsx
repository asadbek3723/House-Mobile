import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
    ArrowLeft, Store, Package, ShoppingBag, DollarSign,
    FileText, Settings, Ban, CheckCircle, Copy, Check,
    TrendingUp, Loader2
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { format } from "date-fns";
import { uz } from "date-fns/locale";
import { AdminPagination } from "@/components/admin/AdminPagination";

const PAGE_SIZE = 10;

function fmt(n: number) {
    return n.toLocaleString("uz-UZ");
}

const ORDER_STATUS_COLORS: Record<string, string> = {
    pending: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    processing: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    shipped: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
    delivered: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    cancelled: "bg-red-500/10 text-red-400 border-red-500/20",
};

const ORDER_STATUS_LABELS: Record<string, string> = {
    pending: "Kutilmoqda",
    processing: "Jarayonda",
    shipped: "Yetkazilmoqda",
    delivered: "Yetkazildi",
    cancelled: "Bekor qilindi",
};

export default function SellerDetail() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [activeTab, setActiveTab] = useState<"info" | "products" | "orders" | "finance" | "settings">("info");
    const [productPage, setProductPage] = useState(1);
    const [orderPage, setOrderPage] = useState(1);
    const [copied, setCopied] = useState(false);

    const { data: seller, isLoading } = useQuery({
        queryKey: ["admin-seller-detail", id],
        queryFn: async () => {
            const { data, error } = await supabase
                .from("profiles")
                .select("id, full_name, username, phone, avatar_url, updated_at, is_blocked")
                .eq("id", id!)
                .single();
            if (error) throw error;
            return data;
        },
        enabled: !!id,
    });

    const { data: productsData } = useQuery({
        queryKey: ["admin-seller-products", id, productPage],
        queryFn: async () => {
            const from = (productPage - 1) * PAGE_SIZE;
            const to = from + PAGE_SIZE - 1;
            const { data, count, error } = await supabase
                .from("products")
                .select("id, name, price, images, is_published, views_count, category", { count: "exact" })
                .eq("user_id", id!)
                .range(from, to);
            if (error) throw error;
            return { products: data || [], total: count || 0 };
        },
        enabled: !!id && activeTab === "products",
    });

    const { data: ordersData } = useQuery({
        queryKey: ["admin-seller-orders", id, orderPage],
        queryFn: async () => {
            const from = (orderPage - 1) * PAGE_SIZE;
            const to = from + PAGE_SIZE - 1;
            const { data, count, error } = await supabase
                .from("orders")
                .select("id, total_price, status, created_at, buyer_id", { count: "exact" })
                .eq("seller_id", id!)
                .order("created_at", { ascending: false })
                .range(from, to);
            if (error) throw error;
            return { orders: data || [], total: count || 0 };
        },
        enabled: !!id && activeTab === "orders",
    });

    const { data: financeData } = useQuery({
        queryKey: ["admin-seller-finance", id],
        queryFn: async () => {
            const { data: orders } = await supabase
                .from("orders")
                .select("total_price, status")
                .eq("seller_id", id!);
            const allOrders = orders || [];
            const revenue = allOrders
                .filter((o) => o.status === "delivered")
                .reduce((sum, o) => sum + (o.total_price || 0), 0);
            const orderCount = allOrders.length;
            return { revenue, orderCount };
        },
        enabled: !!id && activeTab === "finance",
    });

    const blockMutation = useMutation({
        mutationFn: async (block: boolean) => {
            const { error } = await supabase
                .from("profiles")
                .update({ is_blocked: block })
                .eq("id", id!);
            if (error) throw error;
        },
        onSuccess: (_, block) => {
            toast.success(block ? "Sotuvchi bloklandi" : "Sotuvchi aktivlashtirildi");
            queryClient.invalidateQueries({ queryKey: ["admin-seller-detail", id] });
        },
        onError: () => toast.error("Xatolik yuz berdi"),
    });

    const handleCopyId = () => {
        navigator.clipboard.writeText(id || "");
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-[#070d1a] flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
            </div>
        );
    }

    if (!seller) {
        return (
            <div className="min-h-screen bg-[#070d1a] flex items-center justify-center">
                <p className="text-slate-400">Sotuvchi topilmadi</p>
            </div>
        );
    }

    const tabs = [
        { key: "info", label: "Ma'lumot", icon: Store },
        { key: "products", label: "Mahsulotlar", icon: Package },
        { key: "orders", label: "Buyurtmalar", icon: ShoppingBag },
        { key: "finance", label: "Moliya", icon: DollarSign },
        { key: "settings", label: "Sozlamalar", icon: Settings },
    ] as const;

    return (
        <div className="min-h-screen bg-[#070d1a] text-slate-100 p-4 lg:p-6 space-y-6">
            {/* Back */}
            <button
                onClick={() => navigate("/admin/sellers")}
                className="flex items-center gap-2 text-slate-400 hover:text-slate-200 transition-colors text-sm"
            >
                <ArrowLeft className="h-4 w-4" />
                Sotuvchilar
            </button>

            {/* Hero Card */}
            <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="h-20 w-20 rounded-2xl bg-indigo-500/20 flex items-center justify-center overflow-hidden shrink-0">
                        {seller.avatar_url
                            ? <img src={seller.avatar_url} alt="" className="h-full w-full object-cover" />
                            : <span className="text-indigo-400 font-black text-2xl">{seller.full_name?.charAt(0) || "S"}</span>
                        }
                    </div>
                    <div className="flex-1">
                        <div className="flex items-center gap-3 flex-wrap">
                            <h1 className="text-xl font-black text-slate-100">{seller.full_name || "—"}</h1>
                            <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${seller.is_blocked
                                ? "bg-red-500/10 text-red-400 border-red-500/20"
                                : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                }`}>
                                {seller.is_blocked ? "Bloklangan" : "Aktiv"}
                            </span>
                        </div>
                        <p className="text-slate-400 text-sm mt-0.5">@{seller.username || "—"} · {seller.phone || "—"}</p>
                        <div className="flex items-center gap-2 mt-2">
                            <span className="text-xs text-slate-600 font-mono">{id}</span>
                            <button
                                onClick={handleCopyId}
                                className="text-slate-600 hover:text-slate-400 transition-colors"
                            >
                                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 overflow-x-auto no-scrollbar bg-[#0e1829] border border-white/[0.08] rounded-2xl p-1">
                {tabs.map((tab) => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${activeTab === tab.key
                            ? "bg-indigo-500/20 text-indigo-300"
                            : "text-slate-500 hover:text-slate-300"
                            }`}
                    >
                        <tab.icon className="h-3.5 w-3.5" />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            {activeTab === "info" && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 space-y-4">
                    <h3 className="font-bold text-slate-200">Profil ma'lumotlari</h3>
                    {[
                        { label: "To'liq ism", value: seller.full_name },
                        { label: "Username", value: `@${seller.username}` },
                        { label: "Telefon", value: seller.phone },
                        { label: "Oxirgi yangilanish", value: seller.updated_at ? format(new Date(seller.updated_at), "dd MMM yyyy", { locale: uz }) : "—" },
                    ].map((item) => (
                        <div key={item.label} className="flex items-center justify-between py-2 border-b border-white/[0.04]">
                            <span className="text-slate-500 text-sm">{item.label}</span>
                            <span className="text-slate-200 text-sm font-bold">{item.value || "—"}</span>
                        </div>
                    ))}
                </div>
            )}

            {activeTab === "products" && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                    <div className="p-4 border-b border-white/[0.06]">
                        <h3 className="font-bold text-slate-200">Mahsulotlar</h3>
                    </div>
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-white/[0.06]">
                                {["Mahsulot", "Narxi", "Ko'rishlar", "Holat"].map((h) => (
                                    <th key={h} className="text-left px-4 py-3 text-xs font-bold text-slate-500">{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {(productsData?.products || []).map((p: any) => (
                                <tr key={p.id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            {p.images?.[0] && (
                                                <img src={p.images[0]} alt="" className="h-8 w-8 rounded-lg object-cover" />
                                            )}
                                            <span className="text-sm font-bold text-slate-200 truncate max-w-[200px]">{p.name}</span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-sm text-slate-300">{fmt(p.price || 0)} so'm</td>
                                    <td className="px-4 py-3 text-sm text-slate-400">{fmt(p.views_count || 0)}</td>
                                    <td className="px-4 py-3">
                                        <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${p.is_published
                                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                            : "bg-slate-500/10 text-slate-400 border-slate-500/20"
                                            }`}>
                                            {p.is_published ? "Aktiv" : "Nofaol"}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {(productsData?.total || 0) > PAGE_SIZE && (
                        <div className="p-4">
                            <AdminPagination
                                total={productsData?.total || 0}
                                page={productPage}
                                pageSize={PAGE_SIZE}
                                onPageChange={setProductPage}
                                onPageSizeChange={() => {}}
                            />
                        </div>
                    )}
                </div>
            )}

            {activeTab === "orders" && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                    <div className="p-4 border-b border-white/[0.06]">
                        <h3 className="font-bold text-slate-200">Buyurtmalar</h3>
                    </div>
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-white/[0.06]">
                                {["Buyurtma ID", "Summa", "Sana", "Holat"].map((h) => (
                                    <th key={h} className="text-left px-4 py-3 text-xs font-bold text-slate-500">{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {(ordersData?.orders || []).map((o: any) => (
                                <tr key={o.id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                                    <td className="px-4 py-3 text-xs font-mono text-slate-500">{o.id.slice(0, 8)}…</td>
                                    <td className="px-4 py-3 text-sm font-bold text-slate-200">{fmt(o.total_price || 0)} so'm</td>
                                    <td className="px-4 py-3 text-sm text-slate-400">
                                        {o.created_at ? format(new Date(o.created_at), "dd MMM yyyy", { locale: uz }) : "—"}
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${ORDER_STATUS_COLORS[o.status] || "bg-slate-500/10 text-slate-400 border-slate-500/20"}`}>
                                            {ORDER_STATUS_LABELS[o.status] || o.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {(ordersData?.total || 0) > PAGE_SIZE && (
                        <div className="p-4">
                            <AdminPagination
                                total={ordersData?.total || 0}
                                page={orderPage}
                                pageSize={PAGE_SIZE}
                                onPageChange={setOrderPage}
                                onPageSizeChange={() => {}}
                            />
                        </div>
                    )}
                </div>
            )}

            {activeTab === "finance" && (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4">
                            <p className="text-slate-500 text-xs font-bold mb-2">Jami daromad</p>
                            <p className="text-2xl font-black text-emerald-400">{fmt(financeData?.revenue || 0)} so'm</p>
                        </div>
                        <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4">
                            <p className="text-slate-500 text-xs font-bold mb-2">Jami buyurtmalar</p>
                            <p className="text-2xl font-black text-indigo-400">{fmt(financeData?.orderCount || 0)}</p>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === "settings" && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 space-y-4">
                    <h3 className="font-bold text-slate-200">Sotuvchi sozlamalari</h3>
                    <div className="flex items-center justify-between p-4 bg-white/[0.02] rounded-xl border border-white/[0.04]">
                        <div>
                            <p className="font-bold text-slate-200 text-sm">{seller.is_blocked ? "Aktivlashtirish" : "Bloklash"}</p>
                            <p className="text-slate-500 text-xs mt-0.5">
                                {seller.is_blocked ? "Sotuvchini qayta faollashtirish" : "Sotuvchini vaqtincha bloklash"}
                            </p>
                        </div>
                        <button
                            onClick={() => blockMutation.mutate(!seller.is_blocked)}
                            disabled={blockMutation.isPending}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all border ${seller.is_blocked
                                ? "bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20 text-emerald-400"
                                : "bg-red-500/10 hover:bg-red-500/20 border-red-500/20 text-red-400"
                                }`}
                        >
                            {blockMutation.isPending
                                ? <Loader2 className="h-4 w-4 animate-spin" />
                                : seller.is_blocked
                                    ? <><CheckCircle className="h-4 w-4" /> Aktivlashtirish</>
                                    : <><Ban className="h-4 w-4" /> Bloklash</>
                            }
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
