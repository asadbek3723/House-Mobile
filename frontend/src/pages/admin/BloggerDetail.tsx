import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Video, TrendingUp, DollarSign, Wallet, Settings, Ban, CheckCircle, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { format } from "date-fns";
import { uz } from "date-fns/locale";

function fmt(n: number) {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return String(n);
}

export default function BloggerDetail() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [activeTab, setActiveTab] = useState<"stats" | "earnings" | "withdrawals" | "settings">("stats");

    const { data: blogger, isLoading } = useQuery({
        queryKey: ["admin-blogger-detail", id],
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

    const { data: earningsData } = useQuery({
        queryKey: ["admin-blogger-earnings", id],
        queryFn: async () => {
            const { data } = await supabase
                .from("blogger_earnings")
                .select("*")
                .eq("blogger_id", id!)
                .order("created_at", { ascending: false })
                .limit(20);
            return data || [];
        },
        enabled: !!id && activeTab === "earnings",
    });

    const { data: withdrawalsData } = useQuery({
        queryKey: ["admin-blogger-withdrawals", id],
        queryFn: async () => {
            const { data } = await supabase
                .from("withdrawals")
                .select("*")
                .eq("user_id", id!)
                .order("created_at", { ascending: false })
                .limit(20);
            return data || [];
        },
        enabled: !!id && activeTab === "withdrawals",
    });

    const blockMutation = useMutation({
        mutationFn: async (block: boolean) => {
            const { error } = await supabase.from("profiles").update({ is_blocked: block }).eq("id", id!);
            if (error) throw error;
        },
        onSuccess: (_, block) => {
            toast.success(block ? "Blogger bloklandi" : "Blogger aktivlashtirildi");
            queryClient.invalidateQueries({ queryKey: ["admin-blogger-detail", id] });
        },
        onError: () => toast.error("Xatolik"),
    });

    if (isLoading) {
        return <div className="min-h-screen bg-[#070d1a] flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-indigo-400" /></div>;
    }

    if (!blogger) {
        return <div className="min-h-screen bg-[#070d1a] flex items-center justify-center"><p className="text-slate-400">Blogger topilmadi</p></div>;
    }

    const tabs = [
        { key: "stats", label: "Statistika", icon: TrendingUp },
        { key: "earnings", label: "Daromadlar", icon: DollarSign },
        { key: "withdrawals", label: "To'lovlar", icon: Wallet },
        { key: "settings", label: "Sozlamalar", icon: Settings },
    ] as const;

    const STATUS_COLORS: Record<string, string> = {
        pending: "bg-amber-500/10 text-amber-400 border-amber-500/20",
        completed: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
        failed: "bg-red-500/10 text-red-400 border-red-500/20",
        processing: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    };

    return (
        <div className="min-h-screen bg-[#070d1a] text-slate-100 p-4 lg:p-6 space-y-6">
            <button onClick={() => navigate("/admin/bloggers")} className="flex items-center gap-2 text-slate-400 hover:text-slate-200 transition-colors text-sm">
                <ArrowLeft className="h-4 w-4" /> Bloggerlar
            </button>

            {/* Hero */}
            <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="h-20 w-20 rounded-2xl bg-violet-500/20 flex items-center justify-center overflow-hidden shrink-0">
                        {blogger.avatar_url ? <img src={blogger.avatar_url} alt="" className="h-full w-full object-cover" /> : <span className="text-violet-400 font-black text-2xl">{blogger.full_name?.charAt(0) || "B"}</span>}
                    </div>
                    <div className="flex-1">
                        <div className="flex items-center gap-3 flex-wrap">
                            <h1 className="text-xl font-black text-slate-100">{blogger.full_name || "—"}</h1>
                            <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${blogger.is_blocked ? "bg-red-500/10 text-red-400 border-red-500/20" : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"}`}>
                                {blogger.is_blocked ? "Bloklangan" : "Aktiv"}
                            </span>
                        </div>
                        <p className="text-slate-400 text-sm mt-0.5">@{blogger.username || "—"} · {blogger.phone || "—"}</p>
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 overflow-x-auto no-scrollbar bg-[#0e1829] border border-white/[0.08] rounded-2xl p-1">
                {tabs.map((tab) => (
                    <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${activeTab === tab.key ? "bg-indigo-500/20 text-indigo-300" : "text-slate-500 hover:text-slate-300"}`}>
                        <tab.icon className="h-3.5 w-3.5" />{tab.label}
                    </button>
                ))}
            </div>

            {activeTab === "stats" && (
                <div className="grid grid-cols-2 gap-3">
                    {[
                        { label: "Jami ko'rishlar", value: "—" },
                        { label: "Videolar", value: "—" },
                        { label: "O'rtacha ko'rish", value: "—" },
                        { label: "Engagement rate", value: "—" },
                    ].map((s) => (
                        <div key={s.label} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4">
                            <p className="text-slate-500 text-xs font-bold mb-2">{s.label}</p>
                            <p className="text-2xl font-black text-slate-300">{s.value}</p>
                        </div>
                    ))}
                    <div className="col-span-2 bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4">
                        <p className="text-slate-500 text-xs font-bold mb-2">Statistika</p>
                        <p className="text-slate-600 text-sm">Video statistikasi yuklanmoqda...</p>
                    </div>
                </div>
            )}

            {activeTab === "earnings" && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                    <div className="p-4 border-b border-white/[0.06]"><h3 className="font-bold text-slate-200">Daromadlar tarixi</h3></div>
                    {(earningsData || []).length === 0 ? (
                        <div className="p-8 text-center text-slate-600">Daromadlar yo'q</div>
                    ) : (
                        <table className="w-full">
                            <thead><tr className="border-b border-white/[0.06]">
                                {["Sana", "Manba", "Ko'rishlar", "Miqdor"].map((h) => (
                                    <th key={h} className="text-left px-4 py-3 text-xs font-bold text-slate-500">{h}</th>
                                ))}
                            </tr></thead>
                            <tbody>
                                {(earningsData || []).map((e: any) => (
                                    <tr key={e.id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                                        <td className="px-4 py-3 text-xs text-slate-400">{e.created_at ? format(new Date(e.created_at), "dd MMM", { locale: uz }) : "—"}</td>
                                        <td className="px-4 py-3 text-xs text-slate-400">{e.source || "—"}</td>
                                        <td className="px-4 py-3 text-sm text-slate-300">{fmt(e.views || 0)}</td>
                                        <td className="px-4 py-3 text-sm font-bold text-emerald-400">{Number(e.amount || 0).toLocaleString()} so'm</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {activeTab === "withdrawals" && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                    <div className="p-4 border-b border-white/[0.06]"><h3 className="font-bold text-slate-200">To'lovlar tarixi</h3></div>
                    {(withdrawalsData || []).length === 0 ? (
                        <div className="p-8 text-center text-slate-600">To'lovlar yo'q</div>
                    ) : (
                        <table className="w-full">
                            <thead><tr className="border-b border-white/[0.06]">
                                {["Sana", "Miqdor", "Karta", "Holat"].map((h) => (
                                    <th key={h} className="text-left px-4 py-3 text-xs font-bold text-slate-500">{h}</th>
                                ))}
                            </tr></thead>
                            <tbody>
                                {(withdrawalsData || []).map((w: any) => (
                                    <tr key={w.id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                                        <td className="px-4 py-3 text-xs text-slate-400">{w.created_at ? format(new Date(w.created_at), "dd MMM yyyy", { locale: uz }) : "—"}</td>
                                        <td className="px-4 py-3 text-sm font-bold text-slate-200">{Number(w.amount || 0).toLocaleString()} so'm</td>
                                        <td className="px-4 py-3 text-xs font-mono text-slate-500">{w.card_number || "—"}</td>
                                        <td className="px-4 py-3">
                                            <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${STATUS_COLORS[w.status] || "bg-slate-500/10 text-slate-500 border-slate-500/20"}`}>{w.status}</span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {activeTab === "settings" && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 space-y-4">
                    <h3 className="font-bold text-slate-200">Blogger sozlamalari</h3>
                    <div className="flex items-center justify-between p-4 bg-white/[0.02] rounded-xl border border-white/[0.04]">
                        <div>
                            <p className="font-bold text-slate-200 text-sm">{blogger.is_blocked ? "Aktivlashtirish" : "Bloklash"}</p>
                            <p className="text-slate-500 text-xs mt-0.5">{blogger.is_blocked ? "Bloggerni qayta faollashtirish" : "Bloggerni vaqtincha bloklash"}</p>
                        </div>
                        <button
                            onClick={() => blockMutation.mutate(!blogger.is_blocked)}
                            disabled={blockMutation.isPending}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all border ${blogger.is_blocked ? "bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20 text-emerald-400" : "bg-red-500/10 hover:bg-red-500/20 border-red-500/20 text-red-400"}`}
                        >
                            {blockMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : blogger.is_blocked ? <><CheckCircle className="h-4 w-4" /> Aktivlashtirish</> : <><Ban className="h-4 w-4" /> Bloklash</>}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
