import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Search, AlertCircle, TrendingUp, SearchX } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Helmet } from "react-helmet-async";

export default function AdminSearchAnalytics() {
    const [topSearches, setTopSearches] = useState<any[]>([]);
    const [contentGaps, setContentGaps] = useState<any[]>([]);

    useEffect(() => {
        // In a real app, fetches from search logs table. Mocking for demonstration.
        setTopSearches([
            { term: "iPhone 15 Pro Max", count: 12450, trend: "+12%" },
            { term: "Samsung S24 Ultra", count: 8300, trend: "+5%" },
            { term: "AirPods Pro 2", count: 6200, trend: "-2%" },
            { term: "MacBook Pro M3", count: 4100, trend: "+20%" },
            { term: "Redmi Note 13", count: 3800, trend: "+1%" }
        ]);

        setContentGaps([
            { term: "Playstation 6", count: 450, lastSearched: new Date().toISOString() },
            { term: "Google Pixel 8a bo'lib to'lash", count: 310, lastSearched: new Date().toISOString() },
            { term: "Dyson fen arzon", count: 280, lastSearched: new Date().toISOString() },
            { term: "Nvidia RTX 5090", count: 150, lastSearched: new Date().toISOString() }
        ]);
    }, []);

    return (
        <div className="space-y-6">
            <Helmet><title>Qidiruv Analitikasi</title></Helmet>

            <div>
                <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Search className="text-blue-500 w-8 h-8" /> Qidiruv Analitikasi
                </h1>
                <p className="text-slate-500 dark:text-slate-400">Foydalanuvchilar nimani qidirmoqda va nima topa olmayapti?</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2"><TrendingUp className="text-emerald-500 w-5 h-5" /> Eng ko'p qidirilgan so'rovlar</CardTitle>
                        <CardDescription>Oxirgi 30 kundagi TOP 50</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            {topSearches.map((item, idx) => (
                                <div key={idx} className="flex items-center justify-between p-3 bg-slate-100 dark:bg-slate-800/20 rounded-lg border border-slate-200 dark:border-slate-700/30">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-500 dark:text-slate-400">{idx + 1}</div>
                                        <span className="font-semibold text-slate-800 dark:text-slate-200">{item.term}</span>
                                    </div>
                                    <div className="flex items-center gap-4 text-sm">
                                        <span className="text-slate-500 dark:text-slate-400">{item.count.toLocaleString()} marta</span>
                                        <Badge variant="outline" className={item.trend.startsWith('+') ? 'text-emerald-400 border-emerald-500/30' : 'text-red-400 border-red-500/30'}>{item.trend}</Badge>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                <Card className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2"><SearchX className="text-amber-500 w-5 h-5" /> Topilmagan Natijalar (Content Gap)</CardTitle>
                        <CardDescription>Qaysi mahsulotlarni sotuvchilar qo'shishi kerak?</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            {contentGaps.map((item, idx) => (
                                <div key={idx} className="flex items-center justify-between p-3 bg-slate-100 dark:bg-slate-800/20 rounded-lg border border-slate-200 dark:border-slate-700/30">
                                    <div className="flex items-center gap-3">
                                        <AlertCircle className="w-5 h-5 text-amber-500" />
                                        <span className="font-semibold text-slate-800 dark:text-slate-200">{item.term}</span>
                                    </div>
                                    <div className="flex items-center gap-4 text-sm">
                                        <span className="text-amber-400/80">{item.count.toLocaleString()} ta urinish</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
