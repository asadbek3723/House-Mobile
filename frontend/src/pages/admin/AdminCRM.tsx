import { useState, useEffect } from "react";
import { Users, MapPin, UserCheck, UserMinus, ShieldCheck } from "lucide-react";
import { Helmet } from "react-helmet-async";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { cn } from "@/lib/utils";

export default function AdminCRM() {
    const [segments, setSegments] = useState<any[]>([]);
    const [geoData, setGeoData] = useState<any[]>([]);

    useEffect(() => {
        setSegments([
            { name: "Yangi Mijozlar", icon: Users, count: 4200, percent: "18%", color: "text-blue-400", bg: "bg-blue-500/10" },
            { name: "Faol Mijozlar", icon: UserCheck, count: 12500, percent: "54%", color: "text-emerald-400", bg: "bg-emerald-500/10" },
            { name: "VIP (Juda Faol)", icon: ShieldCheck, count: 1800, percent: "8%", color: "text-purple-400", bg: "bg-purple-500/10" },
            { name: "Yo'qotish xavfi bor", icon: UserMinus, count: 4800, percent: "20%", color: "text-amber-400", bg: "bg-amber-500/10" },
        ]);
        setGeoData([
            { region: "Toshkent sh.", users: 8500 },
            { region: "Samarqand v.", users: 3200 },
            { region: "Farg'ona v.", users: 2800 },
            { region: "Andijon v.", users: 2400 },
            { region: "Namangan v.", users: 2100 },
            { region: "Buxoro v.", users: 1500 },
            { region: "Qashqadaryo v.", users: 1300 },
            { region: "Surxondaryo v.", users: 950 },
        ]);
    }, []);

    return (
        <div className="space-y-4 pb-6">
            <Helmet><title>CRM va User Segment - Admin</title></Helmet>

            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-center gap-2 mb-0.5">
                    <Users className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                    <h1 className="text-xl font-black text-slate-100 tracking-tight">CRM & User Segmentation</h1>
                </div>
                <p className="text-slate-500 text-xs">Foydalanuvchilar holati, retention va geo-analiz</p>
            </div>

            {/* Segments — 2-col mobile, 4-col desktop */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
                {segments.map((seg, idx) => (
                    <div key={idx} className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-4 lg:p-5">
                        <div className="flex items-start justify-between mb-3">
                            <div className={cn("h-9 w-9 rounded-xl flex items-center justify-center", seg.bg)}>
                                <seg.icon className={cn("h-4.5 w-4.5", seg.color)} />
                            </div>
                            <span className="text-[10px] font-black text-slate-500 bg-white/[0.04] border border-white/[0.06] px-2 py-0.5 rounded-lg">
                                {seg.percent}
                            </span>
                        </div>
                        <p className="text-2xl lg:text-3xl font-black text-slate-100 leading-none mb-1">
                            {seg.count.toLocaleString()}
                        </p>
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider leading-tight">
                            {seg.name}
                        </p>
                    </div>
                ))}
            </div>

            {/* Geo Chart + Retention — side by side on desktop */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                {/* Geo Chart */}
                <div className="lg:col-span-3 bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-emerald-400" />
                            <p className="text-sm font-black text-slate-100">Geo Analitika</p>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">Viloyatlar kesimida faol foydalanuvchilar soni</p>
                    </div>
                    <div className="px-2 py-4 h-[260px] lg:h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={geoData} layout="vertical" margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#ffffff06" />
                                <XAxis
                                    type="number"
                                    tick={{ fill: '#475569', fontSize: 9, fontWeight: 700 }}
                                    axisLine={false} tickLine={false}
                                />
                                <YAxis
                                    dataKey="region" type="category"
                                    tick={{ fill: '#64748b', fontSize: 9, fontWeight: 700 }}
                                    axisLine={false} tickLine={false} width={80}
                                />
                                <Tooltip
                                    contentStyle={{ backgroundColor: '#0e1829', borderColor: 'rgba(255,255,255,0.08)', borderRadius: 12, fontSize: 11 }}
                                    cursor={{ fill: 'rgba(255,255,255,0.02)' }}
                                />
                                <Bar dataKey="users" radius={[0, 4, 4, 0]}>
                                    {geoData.map((_, index) => (
                                        <Cell key={`cell-${index}`} fill={index === 0 ? '#3C50E0' : '#1e2a3a'} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Retention */}
                <div className="lg:col-span-2 bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <p className="text-sm font-black text-slate-100">Retention Ko'rsatkichi</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">Oylik aktivlik guruhlari kesimida</p>
                    </div>
                    <div className="p-4 lg:p-5 space-y-5">
                        {[
                            { label: "1-oy (Yangi foydalanuvchilar qaytishi)", pct: 42, colorBar: "bg-emerald-500", colorText: "text-emerald-400" },
                            { label: "3-oy (Doimiy mijozga aylanishi)", pct: 28, colorBar: "bg-blue-500", colorText: "text-blue-400" },
                            { label: "6-oy (Sodiq mijozlar)", pct: 15, colorBar: "bg-purple-500", colorText: "text-purple-400" },
                        ].map((r, i) => (
                            <div key={i}>
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs font-bold text-slate-400 flex-1 mr-3 leading-snug">{r.label}</span>
                                    <span className={cn("text-lg font-black shrink-0", r.colorText)}>{r.pct}%</span>
                                </div>
                                <div className="h-2 bg-white/[0.04] rounded-full overflow-hidden">
                                    <div className={cn("h-full rounded-full transition-all", r.colorBar)} style={{ width: `${r.pct}%` }} />
                                </div>
                            </div>
                        ))}
                        <p className="text-[10px] text-slate-600 text-center bg-white/[0.02] p-3 rounded-xl border border-white/[0.04] mt-2">
                            Statistika kunlik cron funksiyalar tomonidan hisoblanadi.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
