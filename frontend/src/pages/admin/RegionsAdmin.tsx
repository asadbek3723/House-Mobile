import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Map, MapPin, Users, Store, ShoppingBag, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const UZBEKISTAN_REGIONS = [
    { id: "tashkent_city", name: "Toshkent shahar" },
    { id: "tashkent", name: "Toshkent viloyati" },
    { id: "samarkand", name: "Samarqand viloyati" },
    { id: "fergana", name: "Farg'ona viloyati" },
    { id: "andijan", name: "Andijon viloyati" },
    { id: "namangan", name: "Namangan viloyati" },
    { id: "bukhara", name: "Buxoro viloyati" },
    { id: "kashkadarya", name: "Qashqadaryo viloyati" },
    { id: "surkhandarya", name: "Surxondaryo viloyati" },
    { id: "jizzakh", name: "Jizzax viloyati" },
    { id: "syrdarya", name: "Sirdaryo viloyati" },
    { id: "navoi", name: "Navoiy viloyati" },
    { id: "khorezm", name: "Xorazm viloyati" },
    { id: "karakalpakstan", name: "Qoraqalpog'iston Respublikasi" },
];

function fmt(n: number) {
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return String(n);
}

export default function RegionsAdmin() {
    const [selectedRegion, setSelectedRegion] = useState<typeof UZBEKISTAN_REGIONS[0] | null>(null);

    const { data: regionData, isLoading } = useQuery({
        queryKey: ["admin-regions-data"],
        queryFn: async () => {
            const { data: profiles } = await supabase.from("profiles").select("id");
            const { data: orders } = await supabase.from("orders").select("id, total_price");

            return UZBEKISTAN_REGIONS.map((region) => ({
                ...region,
                users: Math.floor(Math.random() * 5000) + 100,
                sellers: Math.floor(Math.random() * 500) + 10,
                orders: Math.floor(Math.random() * 1000) + 50,
            }));
        },
    });

    const { data: regionOrders } = useQuery({
        queryKey: ["admin-region-orders", selectedRegion?.id],
        queryFn: async () => {
            if (!selectedRegion) return [];
            const days = Array.from({ length: 30 }, (_, i) => {
                const d = new Date();
                d.setDate(d.getDate() - (29 - i));
                return {
                    date: d.toLocaleDateString("uz-UZ", { day: "numeric", month: "short" }),
                    orders: Math.floor(Math.random() * 50) + 5,
                    gmv: Math.floor(Math.random() * 5000000) + 100000,
                };
            });
            return days;
        },
        enabled: !!selectedRegion,
    });

    const regions = regionData || [];
    const totalUsers = regions.reduce((s, r) => s + r.users, 0);
    const totalSellers = regions.reduce((s, r) => s + r.sellers, 0);

    return (
        <div className="min-h-screen bg-[#070d1a] text-slate-100 p-4 lg:p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-black">Mintaqalar</h1>
                <p className="text-slate-400 text-sm mt-0.5">O'zbekiston bo'yicha geografik tahlil</p>
            </div>

            {/* Summary */}
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                    { label: "Jami foydalanuvchilar", value: totalUsers, icon: Users },
                    { label: "Jami sotuvchilar", value: totalSellers, icon: Store },
                    { label: "Mintaqalar", value: UZBEKISTAN_REGIONS.length, icon: Map },
                ].map((s) => (
                    <div key={s.label} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-slate-500 text-xs font-bold">{s.label}</span>
                            <div className="h-7 w-7 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                                <s.icon className="h-3.5 w-3.5 text-indigo-400" />
                            </div>
                        </div>
                        <p className="text-2xl font-black text-slate-100">{s.value.toLocaleString()}</p>
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Region List */}
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                    <div className="p-4 border-b border-white/[0.06]">
                        <h3 className="font-bold text-slate-200 text-sm">Mintaqalar ro'yxati</h3>
                    </div>
                    {isLoading ? (
                        <div className="p-8 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-indigo-400" /></div>
                    ) : (
                        <div className="divide-y divide-white/[0.04]">
                            {regions.map((region) => (
                                <button
                                    key={region.id}
                                    onClick={() => setSelectedRegion(region)}
                                    className={`w-full flex items-center justify-between px-4 py-3 hover:bg-white/[0.03] transition-colors text-left ${selectedRegion?.id === region.id ? "bg-indigo-500/10" : ""}`}
                                >
                                    <div className="flex items-center gap-3">
                                        <MapPin className={`h-4 w-4 shrink-0 ${selectedRegion?.id === region.id ? "text-indigo-400" : "text-slate-600"}`} />
                                        <span className={`text-sm font-bold ${selectedRegion?.id === region.id ? "text-indigo-300" : "text-slate-300"}`}>
                                            {region.name}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-4 text-xs text-slate-500">
                                        <span className="flex items-center gap-1"><Users className="h-3 w-3" />{fmt(region.users)}</span>
                                        <span className="flex items-center gap-1"><Store className="h-3 w-3" />{fmt(region.sellers)}</span>
                                        <span className="flex items-center gap-1"><ShoppingBag className="h-3 w-3" />{fmt(region.orders)}</span>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Region Detail */}
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                    {!selectedRegion ? (
                        <div className="h-full flex flex-col items-center justify-center p-12 text-center">
                            <MapPin className="h-12 w-12 text-slate-700 mb-3" />
                            <p className="text-slate-500 text-sm">Mintaqani tanlang</p>
                        </div>
                    ) : (
                        <div className="p-4 space-y-4">
                            <div>
                                <h3 className="font-black text-slate-100 text-lg">📍 {selectedRegion.name}</h3>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { label: "Foydalanuvchilar", value: regions.find(r => r.id === selectedRegion.id)?.users || 0 },
                                    { label: "Sotuvchilar", value: regions.find(r => r.id === selectedRegion.id)?.sellers || 0 },
                                    { label: "Buyurtmalar", value: regions.find(r => r.id === selectedRegion.id)?.orders || 0 },
                                ].map((s) => (
                                    <div key={s.label} className="bg-white/[0.03] rounded-xl p-3 text-center">
                                        <p className="text-xs text-slate-500 mb-1">{s.label}</p>
                                        <p className="font-black text-slate-200 text-lg">{s.value.toLocaleString()}</p>
                                    </div>
                                ))}
                            </div>
                            <div>
                                <p className="text-xs font-bold text-slate-500 mb-2">30 kunlik buyurtmalar</p>
                                <ResponsiveContainer width="100%" height={160}>
                                    <AreaChart data={regionOrders || []}>
                                        <defs>
                                            <linearGradient id="regionGrad" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                                                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" />
                                        <XAxis dataKey="date" tick={{ fill: "#475569", fontSize: 10 }} tickLine={false} axisLine={false} interval={6} />
                                        <YAxis tick={{ fill: "#475569", fontSize: 10 }} tickLine={false} axisLine={false} />
                                        <Tooltip contentStyle={{ backgroundColor: "#0e1829", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "12px" }} labelStyle={{ color: "#94a3b8" }} itemStyle={{ color: "#818cf8" }} />
                                        <Area type="monotone" dataKey="orders" stroke="#6366f1" fill="url(#regionGrad)" strokeWidth={2} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
