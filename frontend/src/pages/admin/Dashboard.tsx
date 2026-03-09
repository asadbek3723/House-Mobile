import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
    dashboardService,
    DashboardStats,
    AlertCenterData,
    AuditLogEntry,
    TopSeller,
} from "@/services/api/dashboard";
import { Button } from "@/components/ui/button";
import {
    Users, Activity, DollarSign, AlertTriangle, ShieldCheck, Zap,
    ShieldAlert, BarChart3, UserMinus, BellRing, Clock, Download,
    Server, Database, Cpu, TrendingUp, MessageSquare, Package,
    FileText, Search, Globe, RefreshCw, ArrowRight, Star,
    CheckCircle2, AlertCircle, XCircle, ShoppingCart, Eye,
    MapPin, Flame, Shield, CreditCard, Settings, ChevronRight,
} from "lucide-react";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid,
    Tooltip as RechartsTooltip, ResponsiveContainer,
    ComposedChart, Line, BarChart, Bar,
} from "recharts";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Helmet } from "react-helmet-async";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// ─── Types ────────────────────────────────────────────────────────────────────

type SystemService = { name: string; status: 'ok' | 'warn' | 'down'; latency: number; uptime: number };

// ─── Constants ────────────────────────────────────────────────────────────────

const WEEK_DAYS = ['Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan', 'Yak'];

function generateWeeklyRevenue() {
    return WEEK_DAYS.map((day) => ({
        day,
        gmv: Math.floor(Math.random() * 5000) + 2000,
        revenue: Math.floor(Math.random() * 250) + 100,
    }));
}

function generateFunnelData() {
    return [
        { name: "Ko'rdi", value: 15400, color: "#3B82F6" },
        { name: "Mahsulotga kirdi", value: 8200, color: "#6366F1" },
        { name: "Savatga qo'shdi", value: 3100, color: "#8B5CF6" },
        { name: "Xarid qildi", value: 1250, color: "#10B981" },
    ];
}

function generateHourlyActivity() {
    return Array.from({ length: 24 }, (_, i) => ({
        hour: `${i.toString().padStart(2, '0')}:00`,
        users: Math.floor(Math.random() * 300) + 50,
    }));
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatusDot({ status }: { status: 'ok' | 'warn' | 'down' }) {
    return (
        <div className={cn(
            "w-2.5 h-2.5 rounded-full flex-shrink-0",
            status === 'ok' && "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]",
            status === 'warn' && "bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)] animate-pulse",
            status === 'down' && "bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.8)] animate-pulse",
        )} />
    );
}

function KpiCard({
    title, value, sub, icon: Icon, color, bg, border, alert, trend,
}: {
    title: string; value: string | number; sub?: string;
    icon: React.ElementType; color: string; bg: string; border: string;
    alert?: boolean; trend?: number;
}) {
    return (
        <Card className={cn(
            "bg-white dark:bg-slate-900/50 backdrop-blur-xl border shadow-2xl relative overflow-hidden group hover:bg-white dark:bg-slate-900/70 transition-all duration-300",
            border,
            alert && "animate-pulse border-red-700/60",
        )}>
            <div className={cn("absolute top-0 right-0 w-32 h-32 rounded-full blur-3xl -mr-16 -mt-16 opacity-20 transition-opacity group-hover:opacity-40", bg)} />
            <CardContent className="p-5 relative z-10">
                <div className="flex justify-between items-start mb-3">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest leading-tight">{title}</span>
                    <div className={cn("p-2 rounded-lg backdrop-blur-md border border-white/5 shadow-inner", bg)}>
                        <Icon className={cn("w-4 h-4", color)} />
                    </div>
                </div>
                <h3 className={cn("text-2xl xl:text-3xl font-black font-mono tracking-tight", alert ? "text-red-400" : "text-slate-900 dark:text-white")}>
                    {value}
                </h3>
                {(sub || trend !== undefined) && (
                    <div className="flex items-center justify-between mt-2">
                        {sub && <span className="text-xs text-slate-500">{sub}</span>}
                        {trend !== undefined && (
                            <span className={cn("text-xs font-semibold", trend >= 0 ? "text-emerald-400" : "text-red-400")}>
                                {trend >= 0 ? "▲" : "▼"} {Math.abs(trend)}%
                            </span>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

function AlertCard({
    count, label, icon: Icon, color, bg, border, urgent, onClick,
}: {
    count: number; label: string; icon: React.ElementType;
    color: string; bg: string; border: string; urgent?: boolean; onClick?: () => void;
}) {
    return (
        <button
            onClick={onClick}
            className={cn(
                "flex items-center gap-3 p-4 rounded-xl border backdrop-blur-xl transition-all duration-200 hover:scale-[1.02] w-full text-left",
                "bg-white dark:bg-slate-900/50 shadow-xl hover:bg-white dark:bg-slate-900/80",
                border,
                urgent && count > 0 && "animate-pulse",
            )}
        >
            <div className={cn("p-2 rounded-lg flex-shrink-0", bg)}>
                <Icon className={cn("w-5 h-5", color)} />
            </div>
            <div className="flex-1 min-w-0">
                <div className={cn("text-2xl font-black font-mono", urgent && count > 0 ? "text-red-400" : "text-slate-900 dark:text-white")}>
                    {count}
                </div>
                <div className="text-xs text-slate-500 truncate">{label}</div>
            </div>
            {count > 0 && (
                <ChevronRight className="w-4 h-4 text-slate-600 flex-shrink-0" />
            )}
        </button>
    );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Dashboard() {
    const navigate = useNavigate();

    // Core data
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [alerts, setAlerts] = useState<AlertCenterData>({
        pending_applications: 0, pending_support: 0,
        pending_moderation: 0, pending_orders: 0,
    });
    const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
    const [topSellers, setTopSellers] = useState<TopSeller[]>([]);

    // UI state
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [fromCache, setFromCache] = useState(false);
    const [lastRefresh, setLastRefresh] = useState(new Date());
    const [refreshing, setRefreshing] = useState(false);

    // Chart data
    const [revenueData, setRevenueData] = useState<any[]>([]);
    const [funnelData, setFunnelData] = useState<any[]>([]);
    const [hourlyData, setHourlyData] = useState<any[]>([]);

    // Live pulse
    const [pulseUsers, setPulseUsers] = useState(0);
    const [aiCostToday] = useState((Math.random() * 1.5 + 0.4).toFixed(2));

    // System health
    const [systemServices] = useState<SystemService[]>([
        { name: 'Supabase DB', status: 'ok', latency: 18, uptime: 99.98 },
        { name: 'House-AI', status: 'ok', latency: 124, uptime: 99.72 },
        { name: 'Redis Cache', status: 'ok', latency: 4, uptime: 100 },
        { name: 'CDN / Media', status: 'warn', latency: 210, uptime: 98.4 },
    ]);

    const fetchAll = useCallback(async (silent = false) => {
        if (!silent) setLoading(true);
        else setRefreshing(true);

        const [statsRes, alertsRes, logsRes, sellersRes] = await Promise.allSettled([
            dashboardService.getStats(),
            dashboardService.getAlertCenterData(),
            dashboardService.getRecentAuditLogs(),
            dashboardService.getTopSellers(),
        ]);

        if (statsRes.status === 'fulfilled') {
            const r = statsRes.value;
            if (r.data) setStats(r.data);
            if (r.error) setErrorMsg(r.error);
            setFromCache(r.fromCache);
            setPulseUsers(Math.floor(Math.random() * 50) + 120);
        }

        if (alertsRes.status === 'fulfilled') setAlerts(alertsRes.value);
        if (logsRes.status === 'fulfilled') setAuditLogs(logsRes.value);
        if (sellersRes.status === 'fulfilled') setTopSellers(sellersRes.value);

        setRevenueData(generateWeeklyRevenue());
        setFunnelData(generateFunnelData());
        setHourlyData(generateHourlyActivity());
        setLastRefresh(new Date());

        setLoading(false);
        setRefreshing(false);
    }, []);

    useEffect(() => {
        fetchAll();

        // Live pulse jitter
        const pulseInterval = setInterval(() => {
            setPulseUsers(p => Math.max(80, p + (Math.random() > 0.5 ? 1 : -1) * Math.floor(Math.random() * 4)));
        }, 3000);

        // Auto-refresh every 2 minutes
        const refreshInterval = setInterval(() => fetchAll(true), 120_000);

        return () => {
            clearInterval(pulseInterval);
            clearInterval(refreshInterval);
        };
    }, [fetchAll]);

    // ── Loading screen ──────────────────────────────────────────────────────
    if (loading && !stats) {
        return (
            <div className="h-screen flex flex-col items-center justify-center bg-zinc-50 dark:bg-[#070c18] text-slate-800 dark:text-slate-200">
                <div className="relative flex items-center justify-center">
                    <Activity className="h-10 w-10 text-blue-500 animate-pulse" />
                    <div className="absolute h-16 w-16 rounded-full border-t-2 border-b-2 border-blue-500 animate-spin" />
                    <div className="absolute h-20 w-20 rounded-full border border-blue-900/60 animate-spin" style={{ animationDuration: '3s' }} />
                </div>
                <p className="mt-5 text-xs font-bold tracking-[0.3em] uppercase text-blue-400">
                    Command Center Yuklanmoqda...
                </p>
            </div>
        );
    }

    const {
        today_gmv = 0, today_revenue = 0,
        today_orders = 0, urgent_alerts = 0,
        system_status = 'OK',
    } = stats ?? {};

    const totalAlerts = alerts.pending_applications + alerts.pending_support +
        alerts.pending_moderation + alerts.pending_orders;

    const overallHealth: 'ok' | 'warn' | 'down' = systemServices.some(s => s.status === 'down')
        ? 'down'
        : systemServices.some(s => s.status === 'warn')
            ? 'warn'
            : 'ok';

    // ── Render ──────────────────────────────────────────────────────────────
    return (
        <div className="min-h-screen bg-zinc-50 dark:bg-[#070c18] text-slate-800 dark:text-slate-200 p-3 sm:p-4 md:p-6 space-y-5">
            <Helmet><title>Command Center — Super App</title></Helmet>

            {/* ── Error Notice ── */}
            {errorMsg && (
                <Alert variant="destructive" className="bg-red-950/40 border border-red-900/60 text-red-200 backdrop-blur-sm">
                    <AlertTriangle className="h-4 w-4 text-red-400" />
                    <AlertTitle className="font-bold">Ogohlantirish</AlertTitle>
                    <AlertDescription>
                        {errorMsg}{fromCache && " Eskirgan kesh ma'lumotlari ko'rsatilmoqda."}
                    </AlertDescription>
                </Alert>
            )}

            {/* ════════════════════════════════════════════════════════════════
                1. HUD HEADER — Status bar + title
            ════════════════════════════════════════════════════════════════ */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-200 dark:border-slate-800/80 pb-4">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <div className={cn(
                            "w-3 h-3 rounded-full",
                            overallHealth === 'ok' && "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]",
                            overallHealth === 'warn' && "bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.8)] animate-pulse",
                            overallHealth === 'down' && "bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.8)] animate-pulse",
                        )} />
                        <span className={cn(
                            "text-xs font-bold uppercase tracking-widest",
                            overallHealth === 'ok' ? "text-emerald-400" : overallHealth === 'warn' ? "text-amber-400" : "text-red-400",
                        )}>
                            Tizim {overallHealth === 'ok' ? 'sog\'lom' : overallHealth === 'warn' ? 'ogohlantiruv' : 'nosoz'}
                        </span>
                    </div>
                    <h1 className="text-3xl lg:text-4xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-400 to-emerald-400">
                        COMMAND CENTER
                    </h1>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                        {/* Live online badge */}
                        <div className="flex items-center gap-1.5 text-sm font-mono text-blue-300 bg-blue-950/40 px-3 py-1 rounded-full border border-blue-800/50 shadow-[0_0_12px_rgba(59,130,246,0.15)]">
                            <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                            {pulseUsers} Onlayn
                        </div>
                        {/* Today GMV */}
                        <div className="flex items-center gap-1.5 text-sm font-mono text-emerald-300 bg-emerald-950/30 px-3 py-1 rounded-full border border-emerald-800/40">
                            <DollarSign className="w-3.5 h-3.5" />
                            ${today_gmv.toLocaleString()} GMV
                        </div>
                        {/* AI cost */}
                        <div className="flex items-center gap-1.5 text-sm font-mono text-purple-300 bg-purple-950/30 px-3 py-1 rounded-full border border-purple-800/40">
                            <Cpu className="w-3.5 h-3.5" />
                            AI: ${aiCostToday}
                        </div>
                        {/* Alerts badge */}
                        {totalAlerts > 0 && (
                            <div className="flex items-center gap-1.5 text-sm font-mono text-red-300 bg-red-950/30 px-3 py-1 rounded-full border border-red-800/40 animate-pulse">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                {totalAlerts} Kutmoqda
                            </div>
                        )}
                        {/* Last refresh */}
                        <div className="flex items-center gap-1 text-xs text-slate-600">
                            <Clock className="w-3 h-3" />
                            {lastRefresh.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                    </div>
                </div>

                <div className="flex gap-2 flex-wrap">
                    <Button
                        size="sm" variant="outline"
                        disabled={refreshing}
                        onClick={() => fetchAll(true)}
                        className="bg-white dark:bg-slate-900/50 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:bg-slate-800 hover:text-slate-900 dark:text-white gap-2"
                    >
                        <RefreshCw className={cn("w-3.5 h-3.5", refreshing && "animate-spin")} />
                        Yangilash
                    </Button>
                    <Button
                        size="sm" variant="outline"
                        onClick={() => navigate('/admin/financial')}
                        className="bg-white dark:bg-slate-900/50 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:bg-slate-800 hover:text-slate-900 dark:text-white gap-2"
                    >
                        <Download className="w-3.5 h-3.5" />
                        Moliya Hisobot
                    </Button>
                </div>
            </div>

            {/* ════════════════════════════════════════════════════════════════
                2. KPI METRICS — 5 cards
            ════════════════════════════════════════════════════════════════ */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <KpiCard
                    title="Bugungi GMV"
                    value={`$${today_gmv.toLocaleString()}`}
                    sub="Jami savdo hajmi"
                    icon={DollarSign}
                    color="text-emerald-400" bg="bg-emerald-500/10" border="border-emerald-500/20"
                    trend={12}
                />
                <KpiCard
                    title="Platforma Daromad"
                    value={`$${today_revenue.toLocaleString()}`}
                    sub="Komissiya & to'lovlar"
                    icon={TrendingUp}
                    color="text-blue-400" bg="bg-blue-500/10" border="border-blue-500/20"
                    trend={8}
                />
                <KpiCard
                    title="Yangi Buyurtmalar"
                    value={today_orders.toLocaleString()}
                    sub="Bugun kelgan"
                    icon={ShoppingCart}
                    color="text-amber-400" bg="bg-amber-500/10" border="border-amber-500/20"
                    trend={5}
                />
                <KpiCard
                    title="AI Xizmat Narxi"
                    value={`$${aiCostToday}`}
                    sub="Bugungi AI so'rovlar"
                    icon={Cpu}
                    color="text-purple-400" bg="bg-purple-500/10" border="border-purple-500/20"
                />
                <KpiCard
                    title="Kritik Arizalar"
                    value={urgent_alerts}
                    sub={urgent_alerts > 0 ? "Zudlik bilan ko'rib chiqing!" : "Hamma yaxshi"}
                    icon={AlertTriangle}
                    color="text-red-400" bg="bg-red-500/10" border="border-red-500/20"
                    alert={urgent_alerts > 0}
                />
            </div>

            {/* ════════════════════════════════════════════════════════════════
                3. ALERT CENTER — Pending counts
            ════════════════════════════════════════════════════════════════ */}
            <div>
                <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-500" />
                    Alert Center — Kutilayotgan Vazifalar
                </h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <AlertCard
                        count={alerts.pending_applications} label="Yangi Arizalar"
                        icon={FileText} color="text-blue-400" bg="bg-blue-500/15" border="border-blue-500/25"
                        urgent onClick={() => navigate('/admin/applications')}
                    />
                    <AlertCard
                        count={alerts.pending_support} label="Ochiq Support Ticketlar"
                        icon={MessageSquare} color="text-amber-400" bg="bg-amber-500/15" border="border-amber-500/25"
                        urgent onClick={() => navigate('/admin/support')}
                    />
                    <AlertCard
                        count={alerts.pending_moderation} label="Moderatsiya Navbati"
                        icon={Eye} color="text-purple-400" bg="bg-purple-500/15" border="border-purple-500/25"
                        urgent onClick={() => navigate('/admin/content-moderation')}
                    />
                    <AlertCard
                        count={alerts.pending_orders} label="Kutilayotgan Buyurtmalar"
                        icon={Package} color="text-emerald-400" bg="bg-emerald-500/15" border="border-emerald-500/25"
                        onClick={() => navigate('/admin/orders')}
                    />
                </div>
            </div>

            {/* ════════════════════════════════════════════════════════════════
                4. MAIN CHARTS — Revenue + Funnel
            ════════════════════════════════════════════════════════════════ */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

                {/* GMV / Revenue 7-day chart */}
                <Card className="lg:col-span-2 bg-white dark:bg-slate-900/40 backdrop-blur-xl border-slate-200 dark:border-slate-200 dark:border-slate-800/80 shadow-2xl">
                    <CardHeader className="border-b border-slate-200 dark:border-slate-200 dark:border-slate-800/50 pb-3">
                        <div className="flex items-center justify-between">
                            <div>
                                <CardTitle className="text-base font-bold text-slate-800 dark:text-slate-200">Sotuvlar Dinamikasi</CardTitle>
                                <CardDescription className="text-slate-500 text-xs mt-0.5">Oxirgi 7 kun — GMV va Sof Foyda</CardDescription>
                            </div>
                            <div className="flex items-center gap-4 text-xs text-slate-500">
                                <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-blue-500 inline-block rounded" />GMV</span>
                                <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-emerald-400 inline-block rounded" />Daromad</span>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="pt-5">
                        <div className="h-[260px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={revenueData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="gmvGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 11 }} />
                                    <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 11 }} />
                                    <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 11 }} />
                                    <RechartsTooltip
                                        contentStyle={{ backgroundColor: 'rgba(10, 15, 28, 0.95)', borderColor: '#1e293b', borderRadius: '10px', color: '#f1f5f9' }}
                                        itemStyle={{ color: '#cbd5e1', fontSize: 12 }}
                                    />
                                    <Area yAxisId="left" type="monotone" dataKey="gmv" name="GMV ($)" stroke="#3B82F6" strokeWidth={2.5} fill="url(#gmvGrad)" />
                                    <Line yAxisId="right" type="monotone" dataKey="revenue" name="Daromad ($)" stroke="#10B981" strokeWidth={2.5}
                                        dot={{ r: 3.5, fill: '#10B981', strokeWidth: 2, stroke: '#070c18' }} />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>

                {/* Conversion Funnel */}
                <Card className="bg-white dark:bg-slate-900/40 backdrop-blur-xl border-slate-200 dark:border-slate-200 dark:border-slate-800/80 shadow-2xl flex flex-col">
                    <CardHeader className="border-b border-slate-200 dark:border-slate-200 dark:border-slate-800/50 pb-3">
                        <CardTitle className="text-base font-bold text-slate-800 dark:text-slate-200">Conversion Funnel</CardTitle>
                        <CardDescription className="text-slate-500 text-xs mt-0.5">Foydalanuvchi qadami (Bugun)</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-5 flex-grow flex flex-col justify-center gap-3">
                        {funnelData.map((step, idx) => {
                            const max = funnelData[0].value;
                            const pct = Math.round((step.value / max) * 100);
                            const dropoff = idx > 0 ? Math.round(((funnelData[idx - 1].value - step.value) / funnelData[idx - 1].value) * 100) : null;
                            return (
                                <div key={idx}>
                                    <div className="flex justify-between items-end mb-1 text-sm">
                                        <span className="text-slate-700 dark:text-slate-300 font-medium text-xs">{step.name}</span>
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-slate-900 dark:text-white text-xs">{step.value.toLocaleString()}</span>
                                            {dropoff !== null && (
                                                <span className="text-red-400 text-xs">-{dropoff}%</span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="h-3 w-full bg-slate-200 dark:bg-slate-100 dark:bg-slate-800/60 rounded-full overflow-hidden border border-slate-200 dark:border-slate-300 dark:border-slate-700/30">
                                        <div
                                            className="h-full rounded-full transition-all duration-1000"
                                            style={{
                                                width: `${pct}%`,
                                                background: `linear-gradient(to right, ${step.color}cc, ${step.color})`,
                                                boxShadow: `0 0 8px ${step.color}60`,
                                            }}
                                        />
                                    </div>
                                    <div className="text-right text-xs text-slate-600 mt-0.5">{pct}%</div>
                                </div>
                            );
                        })}
                    </CardContent>
                </Card>
            </div>

            {/* ════════════════════════════════════════════════════════════════
                5. SYSTEM HEALTH + TOP SELLERS + HOURLY ACTIVITY
            ════════════════════════════════════════════════════════════════ */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

                {/* System Health */}
                <Card className="bg-white dark:bg-slate-900/40 backdrop-blur-xl border-slate-200 dark:border-slate-200 dark:border-slate-800/80 shadow-2xl">
                    <CardHeader className="border-b border-slate-200 dark:border-slate-200 dark:border-slate-800/50 pb-3">
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                <Server className="w-4 h-4 text-blue-400" />
                                Platforma Sog'lig'i
                            </CardTitle>
                            <button
                                onClick={() => navigate('/admin/system-health')}
                                className="text-xs text-slate-500 hover:text-blue-400 transition-colors flex items-center gap-1"
                            >
                                Batafsil <ArrowRight className="w-3 h-3" />
                            </button>
                        </div>
                    </CardHeader>
                    <CardContent className="pt-4 space-y-3">
                        {systemServices.map((svc) => (
                            <div key={svc.name} className="flex items-center gap-3">
                                <StatusDot status={svc.status} />
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">{svc.name}</span>
                                        <span className="text-xs font-mono text-slate-500">{svc.latency}ms</span>
                                    </div>
                                    <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full mt-1 overflow-hidden">
                                        <div
                                            className={cn(
                                                "h-full rounded-full transition-all",
                                                svc.status === 'ok' && "bg-emerald-500",
                                                svc.status === 'warn' && "bg-amber-500",
                                                svc.status === 'down' && "bg-red-500",
                                            )}
                                            style={{ width: `${svc.uptime}%` }}
                                        />
                                    </div>
                                    <span className="text-[10px] text-slate-600">{svc.uptime}% uptime</span>
                                </div>
                            </div>
                        ))}
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-200 dark:border-slate-800/50">
                            <div className="grid grid-cols-3 gap-2 text-center">
                                {[
                                    { label: 'API', val: '24ms', ok: true },
                                    { label: 'Error rate', val: '0.02%', ok: true },
                                    { label: 'RPS', val: '142', ok: true },
                                ].map(m => (
                                    <div key={m.label} className="bg-slate-100 dark:bg-slate-100 dark:bg-slate-800/40 rounded-lg p-2">
                                        <div className="text-xs font-mono font-bold text-slate-900 dark:text-white">{m.val}</div>
                                        <div className="text-[10px] text-slate-500">{m.label}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Top Sellers */}
                <Card className="bg-white dark:bg-slate-900/40 backdrop-blur-xl border-slate-200 dark:border-slate-200 dark:border-slate-800/80 shadow-2xl">
                    <CardHeader className="border-b border-slate-200 dark:border-slate-200 dark:border-slate-800/50 pb-3">
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                <Star className="w-4 h-4 text-amber-400" />
                                Top Sellerlar (Bugun)
                            </CardTitle>
                            <button
                                onClick={() => navigate('/admin/users')}
                                className="text-xs text-slate-500 hover:text-amber-400 transition-colors flex items-center gap-1"
                            >
                                Hammasi <ArrowRight className="w-3 h-3" />
                            </button>
                        </div>
                    </CardHeader>
                    <CardContent className="pt-4 space-y-3">
                        {topSellers.map((seller, i) => (
                            <div key={seller.id} className="flex items-center gap-3">
                                <div className={cn(
                                    "w-6 h-6 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0",
                                    i === 0 && "bg-amber-500/20 text-amber-400",
                                    i === 1 && "bg-slate-400/15 text-slate-700 dark:text-slate-300",
                                    i === 2 && "bg-orange-500/15 text-orange-400",
                                    i > 2 && "bg-slate-700/50 text-slate-500",
                                )}>
                                    {i + 1}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">{seller.full_name}</div>
                                    <div className="text-[10px] text-slate-500">{seller.orders_today} buyurtma</div>
                                </div>
                                <div className="text-xs font-mono font-bold text-emerald-400">
                                    ${seller.gmv_today.toLocaleString()}
                                </div>
                            </div>
                        ))}
                    </CardContent>
                </Card>

                {/* Hourly Activity Chart */}
                <Card className="bg-white dark:bg-slate-900/40 backdrop-blur-xl border-slate-200 dark:border-slate-200 dark:border-slate-800/80 shadow-2xl">
                    <CardHeader className="border-b border-slate-200 dark:border-slate-200 dark:border-slate-800/50 pb-3">
                        <CardTitle className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                            <Activity className="w-4 h-4 text-blue-400" />
                            Soatlik Faollik (Bugun)
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4">
                        <div className="h-[200px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={hourlyData} margin={{ top: 0, right: 0, left: -30, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                                    <XAxis
                                        dataKey="hour"
                                        axisLine={false} tickLine={false}
                                        tick={{ fill: '#475569', fontSize: 9 }}
                                        interval={5}
                                    />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 9 }} />
                                    <RechartsTooltip
                                        contentStyle={{ backgroundColor: 'rgba(10,15,28,0.95)', borderColor: '#1e293b', borderRadius: '8px', color: '#f1f5f9' }}
                                        itemStyle={{ fontSize: 11 }}
                                    />
                                    <Bar dataKey="users" name="Foydalanuvchilar" fill="#3B82F6" radius={[3, 3, 0, 0]} maxBarSize={12} opacity={0.8} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* ════════════════════════════════════════════════════════════════
                6. RECENT AUDIT LOG
            ════════════════════════════════════════════════════════════════ */}
            <Card className="bg-white dark:bg-slate-900/40 backdrop-blur-xl border-slate-200 dark:border-slate-200 dark:border-slate-800/80 shadow-2xl">
                <CardHeader className="border-b border-slate-200 dark:border-slate-200 dark:border-slate-800/50 pb-3">
                    <div className="flex items-center justify-between">
                        <CardTitle className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                            <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                            So'nggi Admin Harakatlari
                        </CardTitle>
                        <button
                            onClick={() => navigate('/admin/audit-log')}
                            className="text-xs text-slate-500 hover:text-slate-900 dark:text-white transition-colors flex items-center gap-1"
                        >
                            To'liq jurnal <ArrowRight className="w-3 h-3" />
                        </button>
                    </div>
                </CardHeader>
                <CardContent className="pt-3">
                    {auditLogs.length > 0 ? (
                        <div className="space-y-0 divide-y divide-slate-800/50">
                            {auditLogs.map((log) => (
                                <div key={log.id} className="flex items-start gap-3 py-2.5">
                                    <div className="p-1.5 rounded-md bg-slate-200 dark:bg-slate-100 dark:bg-slate-800/60 mt-0.5">
                                        <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                                {(log.profiles as any)?.full_name ?? 'Admin'}
                                            </span>
                                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                                                {log.action}
                                            </Badge>
                                            <span className="text-xs text-slate-500">{log.entity_type}</span>
                                        </div>
                                    </div>
                                    <span className="text-[10px] text-slate-600 flex-shrink-0">
                                        {new Date(log.created_at).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-8 text-slate-600 text-sm">
                            <Clock className="w-8 h-8 mx-auto mb-2 opacity-30" />
                            Hozircha harakatlar yo'q
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* ════════════════════════════════════════════════════════════════
                7. QUICK ACTIONS — 8 navigation shortcuts
            ════════════════════════════════════════════════════════════════ */}
            <div>
                <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-yellow-500" />
                    Tezkor Harakatlar
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                    {[
                        { label: 'Arizalar', sub: 'Seller/Blogger', icon: FileText, color: 'text-blue-400', bg: 'bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/20', path: '/admin/applications' },
                        { label: 'Bloklash', sub: 'Qoidabuzarlar', icon: UserMinus, color: 'text-red-400', bg: 'bg-red-500/10 hover:bg-red-500/20 border-red-500/20', path: '/admin/users' },
                        { label: 'Push/SMS', sub: 'Bildirishnomalar', icon: BellRing, color: 'text-amber-400', bg: 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/20', path: '/admin/push-sms' },
                        { label: 'Audit Log', sub: 'Admin tarixi', icon: Clock, color: 'text-slate-700 dark:text-slate-300', bg: 'bg-slate-500/10 hover:bg-slate-500/20 border-slate-500/20', path: '/admin/audit-log' },
                        { label: 'Moliya', sub: 'GMV & daromad', icon: CreditCard, color: 'text-emerald-400', bg: 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20', path: '/admin/financial' },
                        { label: 'Tizim', sub: 'System Health', icon: Server, color: 'text-cyan-400', bg: 'bg-cyan-500/10 hover:bg-cyan-500/20 border-cyan-500/20', path: '/admin/system-health' },
                        { label: 'Fraud', sub: 'Xavfsizlik', icon: Shield, color: 'text-rose-400', bg: 'bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/20', path: '/admin/fraud' },
                        { label: 'CRM', sub: 'Segmentatsiya', icon: Users, color: 'text-indigo-400', bg: 'bg-indigo-500/10 hover:bg-indigo-500/20 border-indigo-500/20', path: '/admin/crm' },
                    ].map((action) => (
                        <button
                            key={action.label}
                            onClick={() => navigate(action.path)}
                            className={cn(
                                "flex flex-col items-center justify-center gap-2 p-3 rounded-xl border backdrop-blur-xl transition-all duration-200 hover:scale-[1.03] hover:shadow-lg text-center",
                                "bg-white dark:bg-slate-900/50", action.bg,
                            )}
                        >
                            <div className={cn("p-2 rounded-lg bg-white/5")}>
                                <action.icon className={cn("w-5 h-5", action.color)} />
                            </div>
                            <div>
                                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{action.label}</div>
                                <div className="text-[10px] text-slate-500 leading-tight">{action.sub}</div>
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            {/* ════════════════════════════════════════════════════════════════
                8. PLATFORM METRICS FOOTER ROW
            ════════════════════════════════════════════════════════════════ */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-4">
                {[
                    { label: 'Jami Foydalanuvchilar', icon: Users, value: '24,871', sub: '+142 bugun', color: 'text-blue-400' },
                    { label: 'Faol Mahsulotlar', icon: Package, value: '8,320', sub: '+38 yangi', color: 'text-emerald-400' },
                    { label: 'Qidiruv So\'rovlari', icon: Search, value: '15,492', sub: 'Bugun', color: 'text-purple-400' },
                    { label: 'Geo Qamrov', icon: Globe, value: '14 viloyat', sub: 'O\'zbekiston bo\'ylab', color: 'text-amber-400' },
                ].map((m) => (
                    <div
                        key={m.label}
                        className="flex items-center gap-3 bg-white dark:bg-slate-900/30 border border-slate-200 dark:border-slate-200 dark:border-slate-800/60 rounded-xl p-3 backdrop-blur-xl"
                    >
                        <div className="p-2 rounded-lg bg-slate-200 dark:bg-slate-100 dark:bg-slate-800/60">
                            <m.icon className={cn("w-4 h-4", m.color)} />
                        </div>
                        <div className="min-w-0">
                            <div className="text-sm font-black font-mono text-slate-900 dark:text-white">{m.value}</div>
                            <div className="text-[10px] text-slate-500 truncate">{m.label}</div>
                            <div className="text-[10px] text-slate-600">{m.sub}</div>
                        </div>
                    </div>
                ))}
            </div>

        </div>
    );
}
