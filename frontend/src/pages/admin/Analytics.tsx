import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { BarChart3, TrendingUp, Users, ShoppingBag, Eye, Loader2, Download } from "lucide-react";
import { ExportModal } from "@/components/admin/ExportModal";
import { getExportFilename } from "@/lib/exportUtils";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, BarChart, Bar, Cell, PieChart, Pie
} from 'recharts';
import { cn } from "@/lib/utils";

const COLORS = ['#3C50E0', '#80CAEE', '#10B981', '#FFB81C', '#E11D48', '#6366F1'];

export default function Analytics() {
    const [loading, setLoading] = useState(true);
    const [exportOpen, setExportOpen] = useState(false);
    const [trafficData, setTrafficData] = useState<any[]>([]);
    const [categoryDistribution, setCategoryDistribution] = useState<any[]>([]);
    const [metrics, setMetrics] = useState({
        totalViews: 0,
        totalUsers: 0,
        totalProducts: 0,
        conversionRate: 0,
        avgSession: 0
    });

    useEffect(() => { fetchAnalytics(); }, []);

    const fetchAnalytics = async () => {
        setLoading(true);
        try {
            const [
                { data: products },
                { count: usersCount },
                { count: ordersCount }
            ] = await Promise.all([
                supabase.from('products').select('views, category, created_at'),
                supabase.from('profiles').select('*', { count: 'exact', head: true }),
                supabase.from('orders').select('*', { count: 'exact', head: true })
            ]);

            if (products) {
                const views = products.reduce((acc, p) => acc + (p.views || 0), 0);
                const convRate = views > 0 ? parseFloat(((ordersCount || 0) / views * 100).toFixed(1)) : 0;
                setMetrics(prev => ({
                    ...prev,
                    totalViews: views,
                    totalUsers: usersCount || 0,
                    totalProducts: products.length,
                    conversionRate: convRate,
                }));

                const counts: Record<string, number> = {};
                products.forEach(p => {
                    const cat = p.category || 'Other';
                    counts[cat] = (counts[cat] || 0) + 1;
                });
                setCategoryDistribution(
                    Object.entries(counts).map(([name, value]) => ({ name, value }))
                        .sort((a, b) => b.value - a.value).slice(0, 6)
                );

                const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                const last7Days: Record<string, { views: number, products: number }> = {};
                const now = new Date();
                for (let i = 6; i >= 0; i--) {
                    const d = new Date(now);
                    d.setDate(now.getDate() - i);
                    last7Days[days[d.getDay()]] = { views: 0, products: 0 };
                }
                products.forEach(p => {
                    const pDate = new Date(p.created_at);
                    const dayLabel = days[pDate.getDay()];
                    if (last7Days[dayLabel]) {
                        last7Days[dayLabel].views += p.views || 0;
                        last7Days[dayLabel].products += 1;
                    }
                });
                setTrafficData(Object.entries(last7Days).map(([name, vals]) => ({
                    name,
                    views: vals.views,
                    products: vals.products * 100
                })));
            }
        } catch (error) {
            // handled
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="h-[80vh] flex flex-col items-center justify-center gap-3">
                <Loader2 className="h-8 w-8 text-[#3C50E0] animate-spin" />
                <p className="text-slate-600 font-bold text-sm">Analyzing Metrics...</p>
            </div>
        );
    }

    const METRIC_CARDS = [
        {
            icon: Eye, label: "Total Views", value: metrics.totalViews.toLocaleString(),
            color: "#3C50E0", badge: "Live", badgeCls: "text-emerald-400",
        },
        {
            icon: ShoppingBag, label: "Total Items", value: metrics.totalProducts.toString(),
            color: "#10B981", badge: `+${metrics.totalProducts}`, badgeCls: "text-emerald-400",
        },
        {
            icon: Users, label: "Total Users", value: metrics.totalUsers.toString(),
            color: "#F59E0B", badge: "Active", badgeCls: "text-blue-400",
        },
    ];

    const analyticsExportRows = [
        { ko_rsatkich: "Jami Ko'rishlar", qiymat: metrics.totalViews },
        { ko_rsatkich: "Jami Mahsulotlar", qiymat: metrics.totalProducts },
        { ko_rsatkich: "Jami Foydalanuvchilar", qiymat: metrics.totalUsers },
        { ko_rsatkich: "Konversiya darajasi (%)", qiymat: metrics.conversionRate },
    ];

    return (
        <div className="space-y-4 pb-6">
            <ExportModal
                open={exportOpen}
                onClose={() => setExportOpen(false)}
                title="Analitika Hisoboti"
                subtitle="Platforma ko'rsatkichlari"
                filename={getExportFilename("analitika")}
                columns={[
                    { key: "ko_rsatkich", label: "Ko'rsatkich", width: 30 },
                    { key: "qiymat", label: "Qiymat", width: 20 },
                ]}
                rows={analyticsExportRows}
            />
            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-center justify-between gap-3 mb-0.5">
                    <div className="flex items-center gap-2">
                        <BarChart3 className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                        <h1 className="text-xl font-black text-slate-100 tracking-tight">Analitika Markazi</h1>
                    </div>
                    <button
                        onClick={() => setExportOpen(true)}
                        className="h-9 px-3 rounded-xl bg-[#3C50E0]/10 hover:bg-[#3C50E0]/20 border border-[#3C50E0]/20 text-[#3C50E0] flex items-center gap-1.5 text-[11px] font-black transition-colors shrink-0"
                    >
                        <Download className="h-3.5 w-3.5" />
                        Eksport
                    </button>
                </div>
                <p className="text-slate-500 text-xs">Platforma rivojlanishi va foydalanuvchi faolligi ko'rsatkichlari</p>
            </div>

            {/* Metric Cards */}
            <div className="grid grid-cols-3 gap-3">
                {METRIC_CARDS.map(({ icon: Icon, label, value, color, badge, badgeCls }) => (
                    <div key={label} className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-3">
                        <div className="flex items-center justify-between mb-2">
                            <div className="h-8 w-8 rounded-xl flex items-center justify-center" style={{ backgroundColor: color + "20" }}>
                                <Icon className="h-4 w-4" style={{ color }} />
                            </div>
                            <span className={cn("text-[9px] font-black flex items-center gap-1", badgeCls)}>
                                {badge}
                                {badge === "Live" && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                            </span>
                        </div>
                        <p className="text-lg font-black text-slate-100 leading-none">{value}</p>
                        <p className="text-[9px] font-bold text-slate-600 uppercase tracking-wider mt-0.5">{label}</p>
                    </div>
                ))}
            </div>

            {/* Traffic + Category — side by side on desktop */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Traffic Overview Chart */}
                <div className="lg:col-span-2 bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <div className="flex items-center gap-2">
                            <TrendingUp className="h-4 w-4 text-[#3C50E0]" />
                            <p className="text-sm font-black text-slate-100">Traffic Overview</p>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">So'nggi 7 kunlik ko'rishlar</p>
                    </div>
                    <div className="px-2 pt-4 pb-2 h-[200px] lg:h-[280px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={trafficData}>
                                <defs>
                                    <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3C50E0" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#3C50E0" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff06" />
                                <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fill: '#475569', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} width={28} />
                                <Tooltip contentStyle={{ backgroundColor: '#0e1829', borderColor: 'rgba(255,255,255,0.08)', borderRadius: 12, fontSize: 11 }} />
                                <Area type="monotone" dataKey="views" name="Ko'rishlar" stroke="#3C50E0" strokeWidth={2} fill="url(#viewsGrad)" dot={false} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Category Distribution */}
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <p className="text-sm font-black text-slate-100">Category Distribution</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">Kategoriyalar bo'yicha mahsulot taqsimoti</p>
                    </div>
                    <div className="p-4 flex flex-col items-center gap-4">
                        <div className="h-[160px] w-[160px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={categoryDistribution}
                                        cx="50%" cy="50%"
                                        innerRadius={40} outerRadius={70}
                                        paddingAngle={4}
                                        dataKey="value"
                                    >
                                        {categoryDistribution.map((_, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip contentStyle={{ backgroundColor: '#0e1829', borderColor: 'rgba(255,255,255,0.08)', borderRadius: 12, fontSize: 11 }} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="w-full space-y-2">
                            {categoryDistribution.map((c, i) => (
                                <div key={i} className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5">
                                        <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                                        <span className="text-[10px] font-bold text-slate-500 uppercase truncate max-w-[100px]">{c.name}</span>
                                    </div>
                                    <span className="text-xs font-black text-slate-300">
                                        {metrics.totalProducts > 0 ? Math.round((c.value / metrics.totalProducts) * 100) : 0}%
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Sales Goal Performance */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04]">
                    <p className="text-sm font-black text-slate-100">Sales Goal Performance</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Kunlik savdo maqsadlari</p>
                </div>
                <div className="px-2 pt-4 pb-2 h-[180px] lg:h-[240px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={trafficData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff06" />
                            <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fill: '#475569', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} width={28} />
                            <Tooltip contentStyle={{ backgroundColor: '#0e1829', borderColor: 'rgba(255,255,255,0.08)', borderRadius: 12, fontSize: 11 }} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                            <Bar dataKey="products" name="Mahsulotlar" radius={[4, 4, 0, 0]}>
                                {trafficData.map((_, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[0]} fillOpacity={index === 4 ? 1 : 0.3} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
}
