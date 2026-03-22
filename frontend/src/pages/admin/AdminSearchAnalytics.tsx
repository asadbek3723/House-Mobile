import { useState, useEffect } from "react";
import { Search, AlertCircle, TrendingUp, SearchX } from "lucide-react";
import { Helmet } from "react-helmet-async";
import { cn } from "@/lib/utils";

export default function AdminSearchAnalytics() {
    const [topSearches, setTopSearches] = useState<any[]>([]);
    const [contentGaps, setContentGaps] = useState<any[]>([]);

    useEffect(() => {
        setTopSearches([
            { term: "iPhone 15 Pro Max", count: 12450, trend: "+12%" },
            { term: "Samsung S24 Ultra", count: 8300, trend: "+5%" },
            { term: "AirPods Pro 2", count: 6200, trend: "-2%" },
            { term: "MacBook Pro M3", count: 4100, trend: "+20%" },
            { term: "Redmi Note 13", count: 3800, trend: "+1%" },
        ]);
        setContentGaps([
            { term: "Playstation 6", count: 450 },
            { term: "Google Pixel 8a bo'lib to'lash", count: 310 },
            { term: "Dyson fen arzon", count: 280 },
            { term: "Nvidia RTX 5090", count: 150 },
        ]);
    }, []);

    return (
        <div className="space-y-4 pb-6">
            <Helmet><title>Qidiruv Analitikasi</title></Helmet>

            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-center gap-2 mb-0.5">
                    <Search className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                    <h1 className="text-xl font-black text-slate-100 tracking-tight">Qidiruv Analitikasi</h1>
                </div>
                <p className="text-slate-500 text-xs">Foydalanuvchilar nimani qidirmoqda va nima topa olmayapti?</p>
            </div>

            {/* Two panels — stacked on mobile, side-by-side on desktop */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Top Searches */}
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <div className="flex items-center gap-2">
                            <TrendingUp className="h-4 w-4 text-emerald-400" />
                            <p className="text-sm font-black text-slate-100">Eng ko'p qidirilgan so'rovlar</p>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">Oxirgi 30 kundagi TOP 50</p>
                    </div>
                    <div className="divide-y divide-white/[0.04]">
                        {topSearches.map((item, idx) => (
                            <div key={idx} className="flex items-center gap-3 px-4 py-3.5">
                                <span className={cn(
                                    "h-7 w-7 rounded-lg flex items-center justify-center text-[11px] font-black shrink-0",
                                    idx === 0 ? "bg-amber-500/20 text-amber-400" :
                                    idx === 1 ? "bg-slate-400/10 text-slate-400" :
                                    idx === 2 ? "bg-orange-500/10 text-orange-400" :
                                    "bg-white/[0.04] text-slate-600"
                                )}>{idx + 1}</span>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-black text-slate-200 truncate">{item.term}</p>
                                    <p className="text-[11px] text-slate-600">{item.count.toLocaleString()} marta</p>
                                </div>
                                <span className={cn(
                                    "text-[11px] font-black px-2 py-0.5 rounded-lg border shrink-0",
                                    item.trend.startsWith('+')
                                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                        : "bg-red-500/10 text-red-400 border-red-500/20"
                                )}>{item.trend}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Content Gaps */}
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <div className="flex items-center gap-2">
                            <SearchX className="h-4 w-4 text-amber-400" />
                            <p className="text-sm font-black text-slate-100">Topilmagan Natijalar</p>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">Qaysi mahsulotlarni sotuvchilar qo'shishi kerak?</p>
                    </div>
                    <div className="divide-y divide-white/[0.04]">
                        {contentGaps.map((item, idx) => (
                            <div key={idx} className="flex items-center gap-3 px-4 py-3.5">
                                <div className="h-8 w-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                                    <AlertCircle className="h-4 w-4 text-amber-400" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-black text-slate-200 truncate">{item.term}</p>
                                    <p className="text-[11px] text-slate-600">Topilmagan natija</p>
                                </div>
                                <span className="text-[11px] font-black text-amber-400 shrink-0 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-lg">
                                    {item.count.toLocaleString()} urinish
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
