import { useState, useEffect } from "react";
import { dashboardService, DashboardStats } from "@/services/api/dashboard";
import { Button } from "@/components/ui/button";
import {
    Users, Activity, DollarSign, AlertTriangle,
    ShieldCheck, Zap, ArrowRight, ShieldAlert,
    BarChart3, UserMinus, BellRing, Link2Off, Eye
} from "lucide-react";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
    BarChart, Bar, Cell, ComposedChart, Line
} from 'recharts';
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Helmet } from "react-helmet-async";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

export default function Dashboard() {
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [fromCache, setFromCache] = useState(false);

    // Pulse simulation for aesthetic (around active users)
    const [pulseUsers, setPulseUsers] = useState(0);

    // Mock Data for Charts (Since we need 6-week breakdown for detailed analytics)
    const [revenueData, setRevenueData] = useState<any[]>([]);
    const [funnelData, setFunnelData] = useState<any[]>([]);

    useEffect(() => {
        const fetchStats = async () => {
            setLoading(true);
            const res = await dashboardService.getStats();

            if (res.data) {
                setStats(res.data);
                // Base pulse
                setPulseUsers(Math.floor(Math.random() * 50) + 120);
            }
            if (res.error) {
                setErrorMsg(res.error);
            }
            setFromCache(res.fromCache);

            // Generate mock weekly revenue for the chart
            const mockRev = ['Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan', 'Yak'].map((day, i) => ({
                day,
                gmv: Math.floor(Math.random() * 5000) + 2000,
                revenue: Math.floor(Math.random() * 250) + 100
            }));
            setRevenueData(mockRev);

            // Mock Funnel Data
            setFunnelData([
                { name: "Ko'rdi", value: 15400 },
                { name: "Kirdi", value: 8200 },
                { name: "Savatga qo'shdi", value: 3100 },
                { name: "Xarid qildi", value: 1250 }
            ]);

            setLoading(false);
        };

        fetchStats();

        // Pulse interval
        const interval = setInterval(() => {
            setPulseUsers(prev => prev + (Math.random() > 0.5 ? 1 : -1) * Math.floor(Math.random() * 3));
        }, 3000);

        return () => clearInterval(interval);
    }, []);

    if (loading && !stats) {
        return (
            <div className="h-screen flex flex-col items-center justify-center bg-[#0a0f1c] text-slate-200">
                <div className="relative flex items-center justify-center">
                    <Activity className="h-12 w-12 text-blue-500 animate-pulse" />
                    <div className="absolute h-16 w-16 rounded-full border-t-2 border-b-2 border-blue-500 animate-spin"></div>
                </div>
                <p className="mt-4 text-sm font-semibold tracking-wider uppercase text-blue-400">Command Center Yuklanmoqda...</p>
            </div>
        );
    }

    const { today_gmv = 0, today_revenue = 0, today_orders = 0, urgent_alerts = 0, system_status = 'OK' } = stats || {};

    return (
        <div className="min-h-screen bg-[#0a0f1c] text-slate-200 p-2 sm:p-4 md:p-6 lg:p-8 space-y-6">
            <Helmet>
                <title>Command Center - Super App</title>
            </Helmet>

            {/* Error / Cache Notice */}
            {errorMsg && (
                <Alert variant="destructive" className="bg-red-950/50 border border-red-900 text-red-200 backdrop-blur-sm shadow-2xl">
                    <AlertTriangle className="h-4 w-4 text-red-400" />
                    <AlertTitle>Ogohlantirish</AlertTitle>
                    <AlertDescription>
                        {errorMsg} {fromCache && "Eskirgan kesh ma'lumotlari ko'rsatilmoqda."}
                    </AlertDescription>
                </Alert>
            )}

            {/* HUD Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                    <h1 className="text-3xl lg:text-4xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400 drop-shadow-sm">
                        COMMAND CENTER
                    </h1>
                    <div className="flex items-center gap-3 mt-2 text-sm">
                        <Badge variant="outline" className={cn(
                            "shadow-[0_0_10px_rgba(0,0,0,0.5)] border bg-black/40 backdrop-blur-md",
                            system_status === 'OK' ? "border-emerald-500/50 text-emerald-400" : "border-red-500/50 text-red-400"
                        )}>
                            {system_status === 'OK' ? <ShieldCheck className="w-3 h-3 mr-1" /> : <ShieldAlert className="w-3 h-3 mr-1" />}
                            Tizim: {system_status}
                        </Badge>
                        <span className="text-slate-500">|</span>
                        <div className="flex items-center gap-1.5 font-mono text-blue-400 bg-blue-950/30 px-2 py-0.5 rounded border border-blue-900/50 shadow-[0_0_15px_rgba(59,130,246,0.15)]">
                            <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
                            {pulseUsers} Onlayn
                        </div>
                    </div>
                </div>

                <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="bg-slate-900/50 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white">
                        <Download className="w-4 h-4 mr-2" /> Eksport
                    </Button>
                </div>
            </div>

            {/* Top Metrics Row (Glassmorphism Cards) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { title: "Bugungi GMV", value: `$${today_gmv.toLocaleString()}`, icon: DollarSign, color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20" },
                    { title: "Platforma Daromadi", value: `$${today_revenue.toLocaleString()}`, icon: Activity, color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20" },
                    { title: "Yangi Buyurtmalar", value: today_orders.toLocaleString(), icon: Zap, color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20" },
                    { title: "Kritik Arizalar", value: urgent_alerts, icon: AlertTriangle, color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20", alert: urgent_alerts > 0 }
                ].map((m, i) => (
                    <Card key={i} className={cn(
                        "bg-slate-900/40 backdrop-blur-xl border-slate-800 shadow-2xl relative overflow-hidden group hover:bg-slate-900/60 transition-all",
                        m.alert && "animate-pulse border-red-900"
                    )}>
                        <div className={cn("absolute top-0 right-0 w-32 h-32 rounded-full blur-3xl -mr-16 -mt-16 opacity-20 transition-opacity group-hover:opacity-40", m.bg)}></div>
                        <CardContent className="p-6 relative z-10 flex flex-col justify-between h-full">
                            <div className="flex justify-between items-start mb-4">
                                <span className="text-sm font-medium text-slate-400 uppercase tracking-wider">{m.title}</span>
                                <div className={cn("p-2 rounded-lg backdrop-blur-md border border-white/5 shadow-inner", m.bg)}>
                                    <m.icon className={cn("w-5 h-5", m.color)} />
                                </div>
                            </div>
                            <div>
                                <h3 className={cn("text-3xl font-black font-mono tracking-tight", m.alert ? "text-red-400" : "text-white")}>
                                    {m.value}
                                </h3>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Main Graph - Revenue & GMV */}
                <Card className="lg:col-span-2 bg-slate-900/40 backdrop-blur-xl border-slate-800 shadow-2xl">
                    <CardHeader className="border-b border-slate-800/50 pb-4">
                        <CardTitle className="text-lg font-bold text-slate-200">Sotuvlar Dinamikasi</CardTitle>
                        <CardDescription className="text-slate-400">Oxirgi 7 kundagi GMV va Sof Foyda</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6">
                        <div className="h-[300px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={revenueData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="gmvGradient" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                                    <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                                    <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                                    <RechartsTooltip
                                        contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', borderColor: '#334155', borderRadius: '8px', color: '#fff' }}
                                        itemStyle={{ color: '#e2e8f0' }}
                                    />
                                    <Area yAxisId="left" type="monotone" dataKey="gmv" name="GMV ($)" stroke="#3B82F6" strokeWidth={3} fill="url(#gmvGradient)" />
                                    <Line yAxisId="right" type="monotone" dataKey="revenue" name="Daromad ($)" stroke="#10B981" strokeWidth={3} dot={{ r: 4, fill: '#10B981', strokeWidth: 2, stroke: '#0f172a' }} />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>

                {/* Conversion Funnel */}
                <Card className="bg-slate-900/40 backdrop-blur-xl border-slate-800 shadow-2xl flex flex-col">
                    <CardHeader className="border-b border-slate-800/50 pb-4">
                        <CardTitle className="text-lg font-bold text-slate-200">Conversion Funnel</CardTitle>
                        <CardDescription className="text-slate-400">Foydalanuvchi qadami (Bugun)</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6 flex-grow flex flex-col justify-center gap-4">
                        {funnelData.map((step, idx) => {
                            const max = funnelData[0].value;
                            const percent = Math.round((step.value / max) * 100);
                            return (
                                <div key={idx} className="relative">
                                    <div className="flex justify-between items-end mb-1 text-sm">
                                        <span className="text-slate-300 font-medium">{step.name}</span>
                                        <div className="text-right">
                                            <span className="font-mono text-white">{step.value.toLocaleString()}</span>
                                            <span className="text-slate-500 ml-2">({percent}%)</span>
                                        </div>
                                    </div>
                                    <div className="h-4 w-full bg-slate-800/50 rounded-full overflow-hidden border border-slate-700/50 shadow-inner">
                                        <div
                                            className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.5)] transition-all duration-1000"
                                            style={{ width: `${percent}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </CardContent>
                </Card>
            </div>

            {/* Quick Actions Panel */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Button variant="outline" className="h-auto py-4 justify-start bg-slate-900/50 border-slate-700 hover:bg-slate-800 hover:text-white transition-all group">
                    <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 mr-3 group-hover:bg-blue-500 group-hover:text-white transition-colors">
                        <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div className="text-left">
                        <div className="font-semibold">Arizalarni ko'rish</div>
                        <div className="text-xs text-slate-500">Kutilayotgan shikoyatlar</div>
                    </div>
                </Button>

                <Button variant="outline" className="h-auto py-4 justify-start bg-slate-900/50 border-slate-700 hover:bg-slate-800 hover:text-white transition-all group">
                    <div className="p-2 rounded-lg bg-red-500/10 text-red-400 mr-3 group-hover:bg-red-500 group-hover:text-white transition-colors">
                        <UserMinus className="w-5 h-5" />
                    </div>
                    <div className="text-left">
                        <div className="font-semibold">Bloklash Markazi</div>
                        <div className="text-xs text-slate-500">Qoidabuzarlarni boshqarish</div>
                    </div>
                </Button>

                <Button variant="outline" className="h-auto py-4 justify-start bg-slate-900/50 border-slate-700 hover:bg-slate-800 hover:text-white transition-all group">
                    <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400 mr-3 group-hover:bg-amber-500 group-hover:text-white transition-colors">
                        <BellRing className="w-5 h-5" />
                    </div>
                    <div className="text-left">
                        <div className="font-semibold">Push Jo'natish</div>
                        <div className="text-xs text-slate-500">Maxsus bildirishnomalar</div>
                    </div>
                </Button>

                <Button variant="outline" className="h-auto py-4 justify-start bg-slate-900/50 border-slate-700 hover:bg-slate-800 hover:text-white transition-all group">
                    <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 mr-3 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                        <Link2Off className="w-5 h-5" />
                    </div>
                    <div className="text-left">
                        <div className="font-semibold">Log Jurnali</div>
                        <div className="text-xs text-slate-500">Tizimdagi o'zgarishlar tarixi</div>
                    </div>
                </Button>
            </div>

        </div>
    );
}
