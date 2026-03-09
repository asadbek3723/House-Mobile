import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Download, TrendingUp, DollarSign, ArrowRightLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Helmet } from "react-helmet-async";

export default function AdminFinancial() {
    const [data, setData] = useState<any[]>([]);

    useEffect(() => {
        // In real app, fetch from public.daily_metrics_summary or mv_daily_metrics
        const generateMockFinancialData = () => {
            return Array.from({ length: 30 }, (_, i) => {
                const date = new Date();
                date.setDate(date.getDate() - (29 - i));
                return {
                    date: date.toLocaleDateString(),
                    gmv: Math.floor(Math.random() * 8000) + 2000,
                    revenue: Math.floor(Math.random() * 400) + 100
                };
            });
        };
        setData(generateMockFinancialData());
    }, []);

    const handleExportCSV = () => {
        const headers = ["Sana", "GMV ($)", "Daromad ($)"];
        const rows = data.map(r => [r.date, r.gmv, r.revenue]);
        const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `moliya_hisoboti_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="space-y-6">
            <Helmet><title>Moliyaviy Hisobotlar</title></Helmet>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-slate-100">Moliyaviy Hisobotlar</h1>
                    <p className="text-slate-400">GMV, to'lovlar va daromadlarga doir statistika</p>
                </div>
                <Button onClick={handleExportCSV} className="bg-emerald-600 hover:bg-emerald-700">
                    <Download className="w-4 h-4 mr-2" /> CSV Eksport
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="bg-slate-900 border-slate-800">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-slate-400 flex items-center"><TrendingUp className="w-4 h-4 mr-2" /> Jami Oylik GMV</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-black text-white">$145,200</div>
                    </CardContent>
                </Card>
                <Card className="bg-slate-900 border-slate-800">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-slate-400 flex items-center"><DollarSign className="w-4 h-4 mr-2" /> Sof Komissiya</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-black text-emerald-400">$7,260</div>
                    </CardContent>
                </Card>
                <Card className="bg-slate-900 border-slate-800">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-slate-400 flex items-center"><ArrowRightLeft className="w-4 h-4 mr-2" /> To'lovlar holati</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex gap-4 text-sm mt-2">
                            <div><span className="text-slate-500 block">Kutilmoqda</span><span className="font-bold text-amber-500">$1,200</span></div>
                            <div><span className="text-slate-500 block">Qaytarilgan</span><span className="font-bold text-red-500">$340</span></div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Card className="bg-slate-900 border-slate-800">
                <CardHeader>
                    <CardTitle className="text-white">Oylik Daromad va GMV</CardTitle>
                    <CardDescription>O'tgan 30 kundagi moliyaviy oqim</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="h-[400px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={data}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                <XAxis dataKey="date" tick={{ fill: '#64748b' }} axisLine={false} tickLine={false} />
                                <YAxis yAxisId="left" orientation="left" tick={{ fill: '#64748b' }} axisLine={false} tickLine={false} />
                                <YAxis yAxisId="right" orientation="right" tick={{ fill: '#64748b' }} axisLine={false} tickLine={false} />
                                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff' }} />
                                <Bar yAxisId="left" dataKey="gmv" fill="#3B82F6" name="GMV ($)" radius={[4, 4, 0, 0]} />
                                <Bar yAxisId="right" dataKey="revenue" fill="#10B981" name="Daromad ($)" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
