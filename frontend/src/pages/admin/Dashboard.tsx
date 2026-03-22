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
    Users, Activity, DollarSign, AlertTriangle,
    ShieldCheck, ShieldAlert, BarChart3, UserMinus, BellRing, Clock, Download,
    Server, Cpu, TrendingUp, MessageSquare, Package,
    FileText, Search, Globe, RefreshCw, ArrowRight, Star,
    AlertCircle, ShoppingCart, Eye, Flame, Shield, CreditCard, ChevronRight,
} from "lucide-react";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid,
    Tooltip as RechartsTooltip, ResponsiveContainer,
    ComposedChart, Line, BarChart, Bar,
} from "recharts";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Helmet } from "react-helmet-async";
import { ExportModal } from "@/components/admin/ExportModal";
import { getExportFilename } from "@/lib/exportUtils";

// ─── Types ─────────────────────────────────────────────────────────────────────

type SystemService = { name: string; status: 'ok' | 'warn' | 'down'; latency: number; uptime: number };

// ─── Sub-components ────────────────────────────────────────────────────────────

function StatusDot({ status }: { status: 'ok' | 'warn' | 'down' }) {
    return (
        <div className={cn(
            "w-2 h-2 rounded-full flex-shrink-0",
            status === 'ok' && "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]",
            status === 'warn' && "bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.6)] animate-pulse",
            status === 'down' && "bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.6)] animate-pulse",
        )} />
    );
}

// Panel wrapper — consistent card style for the dark theme
function Panel({
    children,
    className,
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <div className={cn(
            "rounded-xl border border-white/[0.06] bg-[#0e1829]/70 backdrop-blur-sm",
            className
        )}>
            {children}
        </div>
    );
}

function PanelHeader({ children, className }: { children: React.ReactNode; className?: string }) {
    return (
        <div className={cn("flex items-center justify-between px-5 py-3.5 border-b border-white/[0.05]", className)}>
            {children}
        </div>
    );
}

function PanelTitle({ children }: { children: React.ReactNode }) {
    return (
        <h3 className="text-[13px] font-semibold text-slate-300 flex items-center gap-2">
            {children}
        </h3>
    );
}

function KpiCard({
    title, value, sub, icon: Icon, trend, alert, colorClass,
}: {
    title: string; value: string | number; sub?: string;
    icon: React.ElementType; trend?: number; alert?: boolean; colorClass: string;
}) {
    return (
        <Panel className={cn(
            "relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/30",
            alert && "border-red-500/30"
        )}>
            <div className={cn("absolute top-0 right-0 w-24 h-24 rounded-full blur-2xl -mr-12 -mt-12 opacity-10", colorClass)} />
            <div className="relative p-4">
                <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{title}</span>
                    <div className={cn("h-7 w-7 rounded-lg flex items-center justify-center opacity-80", colorClass)}>
                        <Icon className="h-3.5 w-3.5 text-white" />
                    </div>
                </div>
                <div className={cn(
                    "text-2xl font-bold tracking-tight tabular-nums",
                    alert ? "text-red-400" : "text-slate-100"
                )}>
                    {value}
                </div>
                {(sub || trend !== undefined) && (
                    <div className="flex items-center justify-between mt-2">
                        {sub && <span className="text-[11px] text-slate-600">{sub}</span>}
                        {trend !== undefined && (
                            <span className={cn(
                                "text-[11px] font-semibold",
                                trend >= 0 ? "text-emerald-400" : "text-red-400"
                            )}>
                                {trend >= 0 ? "▲" : "▼"} {Math.abs(trend)}%
                            </span>
                        )}
                    </div>
                )}
            </div>
        </Panel>
    );
}

// ─── Main Component ────────────────────────────────────────────────────────────

export default function Dashboard() {
    const navigate = useNavigate();

    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [alerts, setAlerts] = useState<AlertCenterData>({
        pending_applications: 0, pending_support: 0,
        pending_moderation: 0, pending_orders: 0,
    });
    const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
    const [topSellers, setTopSellers] = useState<TopSeller[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [fromCache, setFromCache] = useState(false);
    const [lastRefresh, setLastRefresh] = useState(new Date());
    const [refreshing, setRefreshing] = useState(false);
    const [revenueData, setRevenueData] = useState<any[]>([]);
    const [funnelData, setFunnelData] = useState<any[]>([]);
    const [hourlyData, setHourlyData] = useState<any[]>([]);
    const [pulseUsers, setPulseUsers] = useState(0);
    const [aiCostToday] = useState("—");
    const [exportOpen, setExportOpen] = useState(false);
    const [period, setPeriod] = useState<7 | 30 | 90>(30);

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
            setPulseUsers(r.data?.today_orders ?? 0);
        }
        if (alertsRes.status === 'fulfilled') setAlerts(alertsRes.value);
        if (logsRes.status === 'fulfilled') setAuditLogs(logsRes.value);
        if (sellersRes.status === 'fulfilled') setTopSellers(sellersRes.value);

        const [revRes, funnelRes, hourlyRes] = await Promise.allSettled([
            dashboardService.getWeeklyRevenue(),
            dashboardService.getFunnelData(),
            dashboardService.getHourlyActivity(),
        ]);
        if (revRes.status === 'fulfilled') setRevenueData(revRes.value);
        if (funnelRes.status === 'fulfilled') setFunnelData(funnelRes.value);
        if (hourlyRes.status === 'fulfilled') setHourlyData(hourlyRes.value);
        setLastRefresh(new Date());
        setLoading(false);
        setRefreshing(false);
    }, []);

    useEffect(() => {
        fetchAll();
        const interval = setInterval(() => fetchAll(true), 120_000);
        return () => clearInterval(interval);
    }, [fetchAll]);

    // Loading
    if (loading && !stats) {
        return (
            <div className="h-full flex flex-col items-center justify-center text-slate-400">
                <div className="relative">
                    <Activity className="h-8 w-8 text-indigo-400 animate-pulse" />
                    <div className="absolute inset-0 -m-3 rounded-full border border-indigo-500/30 animate-ping" />
                </div>
                <p className="mt-4 text-[11px] font-semibold text-slate-600 uppercase tracking-[0.3em]">Yuklanmoqda...</p>
            </div>
        );
    }

    const {
        today_gmv = 0, today_revenue = 0, today_orders = 0, urgent_alerts = 0,
    } = stats ?? {};

    const totalAlerts = alerts.pending_applications + alerts.pending_support +
        alerts.pending_moderation + alerts.pending_orders;

    const overallHealth: 'ok' | 'warn' | 'down' = systemServices.some(s => s.status === 'down')
        ? 'down' : systemServices.some(s => s.status === 'warn') ? 'warn' : 'ok';

    const dashboardExportRows = [
        { ko_rsatkich: "Bugungi GMV ($)", qiymat: today_gmv },
        { ko_rsatkich: "Platforma Daromadi ($)", qiymat: today_revenue },
        { ko_rsatkich: "Yangi Buyurtmalar", qiymat: today_orders },
        { ko_rsatkich: "Kutilayotgan Arizalar", qiymat: alerts.pending_applications },
        { ko_rsatkich: "Kutilayotgan Buyurtmalar", qiymat: alerts.pending_orders },
        { ko_rsatkich: "Kutilayotgan Moderatsiya", qiymat: alerts.pending_moderation },
        { ko_rsatkich: "Kritik Ogohlantirishlar", qiymat: urgent_alerts },
    ];

    return (
        <div className="space-y-5">
            <Helmet><title>Dashboard — House Admin</title></Helmet>

            <ExportModal
                open={exportOpen}
                onClose={() => setExportOpen(false)}
                title="Dashboard Hisoboti"
                subtitle="Command Center — asosiy ko'rsatkichlar"
                filename={getExportFilename("dashboard")}
                columns={[
                    { key: "ko_rsatkich", label: "Ko'rsatkich", width: 32 },
                    { key: "qiymat", label: "Qiymat", width: 20 },
                ]}
                rows={dashboardExportRows}
            />

            {/* Error Notice */}
            {errorMsg && (
                <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-[13px]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    {errorMsg}{fromCache && " Kesh ma'lumotlari ko'rsatilmoqda."}
                </div>
            )}

            {/* ══ 1. PAGE HEADER ══════════════════════════════════════════════ */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/[0.05]">
                <div>
                    <div className="flex items-center gap-2.5 mb-1.5">
                        <div className={cn(
                            "h-2 w-2 rounded-full",
                            overallHealth === 'ok' && "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]",
                            overallHealth === 'warn' && "bg-amber-400 animate-pulse shadow-[0_0_8px_rgba(251,191,36,0.7)]",
                            overallHealth === 'down' && "bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.7)]",
                        )} />
                        <span className={cn(
                            "text-[10px] font-bold uppercase tracking-widest",
                            overallHealth === 'ok' ? "text-emerald-500" : overallHealth === 'warn' ? "text-amber-500" : "text-red-500",
                        )}>
                            Tizim {overallHealth === 'ok' ? "sog'lom" : overallHealth === 'warn' ? "ogohlantirish" : "nosoz"}
                        </span>
                    </div>
                    <h1 className="text-2xl font-bold text-slate-100 tracking-tight">Command Center</h1>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-full">
                            <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-pulse" />
                            {pulseUsers} Onlayn
                        </span>
                        <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                            <DollarSign className="h-3 w-3" />{today_gmv.toLocaleString()} GMV
                        </span>
                        {totalAlerts > 0 && (
                            <span className="flex items-center gap-1.5 text-[11px] font-medium text-red-300 bg-red-500/10 border border-red-500/20 px-2.5 py-1 rounded-full animate-pulse">
                                <AlertTriangle className="h-3 w-3" />{totalAlerts} Kutilmoqda
                            </span>
                        )}
                        <span className="text-[11px] text-slate-600 flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {lastRefresh.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                    </div>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0 items-center">
                    {/* Period Filter */}
                    <div className="flex gap-1 bg-white/[0.03] border border-white/[0.06] rounded-lg p-0.5">
                        {([7, 30, 90] as const).map((p) => (
                            <button
                                key={p}
                                onClick={() => setPeriod(p)}
                                className={cn(
                                    "px-3 py-1.5 rounded-md text-[11px] font-bold transition-all",
                                    period === p
                                        ? "bg-indigo-500/20 text-indigo-300"
                                        : "text-slate-500 hover:text-slate-300"
                                )}
                            >
                                {p} kun
                            </button>
                        ))}
                    </div>
                    <Button
                        size="sm" variant="ghost"
                        disabled={refreshing}
                        onClick={() => fetchAll(true)}
                        className="h-8 px-3 text-[12px] text-slate-400 hover:text-slate-200 border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05] gap-1.5"
                    >
                        <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
                        Yangilash
                    </Button>
                    <Button
                        size="sm" variant="ghost"
                        onClick={() => setExportOpen(true)}
                        className="h-8 px-3 text-[12px] text-[#3C50E0] hover:text-[#3C50E0] border border-[#3C50E0]/20 bg-[#3C50E0]/10 hover:bg-[#3C50E0]/20 gap-1.5"
                    >
                        <Download className="h-3.5 w-3.5" />
                        Hisobot
                    </Button>
                </div>
            </div>

            {/* ══ 2. KPI CARDS ═══════════════════════════════════════════════ */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <KpiCard title="Bugungi GMV" value={`$${today_gmv.toLocaleString()}`} sub="Jami savdo hajmi" icon={DollarSign} colorClass="bg-emerald-600" trend={12} />
                <KpiCard title="Platforma Daromad" value={`$${today_revenue.toLocaleString()}`} sub="Komissiya" icon={TrendingUp} colorClass="bg-indigo-600" trend={8} />
                <KpiCard title="Yangi Buyurtmalar" value={today_orders.toLocaleString()} sub="Bugun kelgan" icon={ShoppingCart} colorClass="bg-amber-600" trend={5} />
                <KpiCard title="AI Xizmat" value={`$${aiCostToday}`} sub="Bugungi AI so'rovlar" icon={Cpu} colorClass="bg-violet-600" />
                <KpiCard title="Kritik Arizalar" value={urgent_alerts} sub={urgent_alerts > 0 ? "Zudlik bilan ko'rib chiqing!" : "Hammasi yaxshi"} icon={AlertTriangle} colorClass="bg-red-600" alert={urgent_alerts > 0} />
            </div>

            {/* ══ 3. ALERT CENTER ════════════════════════════════════════════ */}
            <div>
                <div className="flex items-center gap-2 mb-3">
                    <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
                    <h2 className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Alert Center — Kutilayotgan Vazifalar</h2>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                        { count: alerts.pending_applications, label: "Yangi Arizalar", icon: FileText, color: "text-indigo-400", bg: "bg-indigo-500/10", border: "border-indigo-500/20", path: '/admin/applications', urgent: true },
                        { count: alerts.pending_support, label: "Support Ticketlar", icon: MessageSquare, color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20", path: '/admin/support', urgent: true },
                        { count: alerts.pending_moderation, label: "Moderatsiya Navbati", icon: Eye, color: "text-violet-400", bg: "bg-violet-500/10", border: "border-violet-500/20", path: '/admin/content-moderation', urgent: true },
                        { count: alerts.pending_orders, label: "Kutilayotgan Buyurtmalar", icon: Package, color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20", path: '/admin/orders', urgent: false },
                    ].map((a) => (
                        <button
                            key={a.label}
                            onClick={() => navigate(a.path)}
                            className={cn(
                                "flex items-center gap-3 p-3 rounded-xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg w-full text-left",
                                "bg-[#0e1829]/70 backdrop-blur-sm",
                                a.border,
                                a.urgent && a.count > 0 && "border-opacity-50"
                            )}
                        >
                            <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center shrink-0", a.bg)}>
                                <a.icon className={cn("h-4 w-4", a.color)} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className={cn(
                                    "text-xl font-bold tabular-nums leading-tight",
                                    a.urgent && a.count > 0 ? "text-red-400" : "text-slate-200"
                                )}>
                                    {a.count}
                                </div>
                                <div className="text-[11px] text-slate-600 truncate">{a.label}</div>
                            </div>
                            {a.count > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-700 shrink-0" />}
                        </button>
                    ))}
                </div>
            </div>

            {/* ══ 4. CHARTS ══════════════════════════════════════════════════ */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Revenue Chart */}
                <Panel className="lg:col-span-2">
                    <PanelHeader>
                        <PanelTitle>
                            <BarChart3 className="h-3.5 w-3.5 text-indigo-400" />
                            Sotuvlar Dinamikasi
                        </PanelTitle>
                        <div className="flex items-center gap-4">
                            <span className="flex items-center gap-1.5 text-[11px] text-slate-600"><span className="w-3 h-0.5 bg-indigo-500 inline-block rounded-full" />GMV</span>
                            <span className="flex items-center gap-1.5 text-[11px] text-slate-600"><span className="w-3 h-0.5 bg-emerald-400 inline-block rounded-full" />Daromad</span>
                        </div>
                    </PanelHeader>
                    <div className="p-4 h-[240px] lg:h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart data={revenueData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="gmvGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.04)" />
                                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#334155', fontSize: 10 }} />
                                <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fill: '#334155', fontSize: 10 }} />
                                <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fill: '#334155', fontSize: 10 }} />
                                <RechartsTooltip
                                    contentStyle={{ backgroundColor: '#0b1120', borderColor: 'rgba(255,255,255,0.07)', borderRadius: '8px', color: '#e2e8f0', fontSize: 12 }}
                                />
                                <Area yAxisId="left" type="monotone" dataKey="gmv" name="GMV ($)" stroke="#6366f1" strokeWidth={2} fill="url(#gmvGrad)" />
                                <Line yAxisId="right" type="monotone" dataKey="revenue" name="Daromad ($)" stroke="#10b981" strokeWidth={2} dot={{ r: 3, fill: '#10b981', strokeWidth: 1.5, stroke: '#0b1120' }} />
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                </Panel>

                {/* Funnel */}
                <Panel>
                    <PanelHeader>
                        <PanelTitle>
                            <Flame className="h-3.5 w-3.5 text-orange-400" />
                            Conversion Funnel
                        </PanelTitle>
                    </PanelHeader>
                    <div className="p-4 space-y-3">
                        {funnelData.map((step, idx) => {
                            const max = funnelData[0]?.value || 1;
                            const pct = Math.round((step.value / max) * 100);
                            const dropoff = idx > 0 ? Math.round(((funnelData[idx - 1].value - step.value) / funnelData[idx - 1].value) * 100) : null;
                            return (
                                <div key={idx}>
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="text-[12px] text-slate-400">{step.name}</span>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[12px] font-semibold text-slate-300 tabular-nums">{step.value.toLocaleString()}</span>
                                            {dropoff !== null && <span className="text-[10px] text-red-400">-{dropoff}%</span>}
                                        </div>
                                    </div>
                                    <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                                        <div
                                            className="h-full rounded-full transition-all duration-1000"
                                            style={{ width: `${pct}%`, background: `linear-gradient(to right, ${step.color}80, ${step.color})` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </Panel>
            </div>

            {/* ══ 5. SYSTEM HEALTH + TOP SELLERS + HOURLY ════════════════════ */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* System Health */}
                <Panel>
                    <PanelHeader>
                        <PanelTitle><Server className="h-3.5 w-3.5 text-slate-500" />Platforma Sog'lig'i</PanelTitle>
                        <button onClick={() => navigate('/admin/system-health')} className="text-[11px] text-slate-600 hover:text-indigo-400 transition-colors flex items-center gap-1">
                            Batafsil <ArrowRight className="h-3 w-3" />
                        </button>
                    </PanelHeader>
                    <div className="p-4 space-y-3">
                        {systemServices.map((svc) => (
                            <div key={svc.name} className="flex items-center gap-3">
                                <StatusDot status={svc.status} />
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-center">
                                        <span className="text-[12px] text-slate-400 truncate">{svc.name}</span>
                                        <span className="text-[11px] font-mono text-slate-600">{svc.latency}ms</span>
                                    </div>
                                    <div className="h-1 w-full bg-white/5 rounded-full mt-1 overflow-hidden">
                                        <div
                                            className={cn("h-full rounded-full", svc.status === 'ok' && "bg-emerald-500", svc.status === 'warn' && "bg-amber-500", svc.status === 'down' && "bg-red-500")}
                                            style={{ width: `${svc.uptime}%` }}
                                        />
                                    </div>
                                    <span className="text-[10px] text-slate-700">{svc.uptime}% uptime</span>
                                </div>
                            </div>
                        ))}
                        <div className="pt-3 border-t border-white/[0.05] grid grid-cols-3 gap-2 text-center">
                            {[{ label: 'API', val: '24ms' }, { label: 'Errors', val: '0.02%' }, { label: 'RPS', val: '142' }].map(m => (
                                <div key={m.label} className="bg-white/[0.03] rounded-lg p-2">
                                    <div className="text-[12px] font-mono font-bold text-slate-300">{m.val}</div>
                                    <div className="text-[10px] text-slate-600">{m.label}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </Panel>

                {/* Top Sellers */}
                <Panel>
                    <PanelHeader>
                        <PanelTitle><Star className="h-3.5 w-3.5 text-amber-400" />Top Sellerlar</PanelTitle>
                        <button onClick={() => navigate('/admin/users')} className="text-[11px] text-slate-600 hover:text-amber-400 transition-colors flex items-center gap-1">
                            Hammasi <ArrowRight className="h-3 w-3" />
                        </button>
                    </PanelHeader>
                    <div className="p-4 space-y-3">
                        {topSellers.map((seller, i) => (
                            <div key={seller.id} className="flex items-center gap-3">
                                <div className={cn(
                                    "w-5 h-5 rounded flex items-center justify-center text-[10px] font-black shrink-0",
                                    i === 0 && "bg-amber-500/20 text-amber-400",
                                    i === 1 && "bg-slate-500/15 text-slate-400",
                                    i === 2 && "bg-orange-500/15 text-orange-400",
                                    i > 2 && "bg-white/5 text-slate-600",
                                )}>
                                    {i + 1}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="text-[12px] font-medium text-slate-300 truncate">{seller.full_name}</div>
                                    <div className="text-[10px] text-slate-600">{seller.orders_today} buyurtma</div>
                                </div>
                                <div className="text-[12px] font-mono font-semibold text-emerald-400">${seller.gmv_today.toLocaleString()}</div>
                            </div>
                        ))}
                    </div>
                </Panel>

                {/* Hourly Activity */}
                <Panel>
                    <PanelHeader>
                        <PanelTitle><Activity className="h-3.5 w-3.5 text-indigo-400" />Soatlik Faollik</PanelTitle>
                    </PanelHeader>
                    <div className="p-4 h-[200px] lg:h-[260px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={hourlyData} margin={{ top: 0, right: 0, left: -30, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.04)" />
                                <XAxis dataKey="hour" axisLine={false} tickLine={false} tick={{ fill: '#334155', fontSize: 9 }} interval={5} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#334155', fontSize: 9 }} />
                                <RechartsTooltip contentStyle={{ backgroundColor: '#0b1120', borderColor: 'rgba(255,255,255,0.07)', borderRadius: '8px', color: '#e2e8f0', fontSize: 11 }} />
                                <Bar dataKey="users" name="Foydalanuvchilar" fill="#6366f1" radius={[3, 3, 0, 0]} maxBarSize={10} opacity={0.8} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </Panel>
            </div>

            {/* ══ 6. AUDIT LOG ═══════════════════════════════════════════════ */}
            <Panel>
                <PanelHeader>
                    <PanelTitle><Clock className="h-3.5 w-3.5 text-slate-600" />So'nggi Admin Harakatlari</PanelTitle>
                    <button onClick={() => navigate('/admin/audit-log')} className="text-[11px] text-slate-600 hover:text-slate-300 transition-colors flex items-center gap-1">
                        To'liq jurnal <ArrowRight className="h-3 w-3" />
                    </button>
                </PanelHeader>
                <div className="divide-y divide-white/[0.04]">
                    {auditLogs.length > 0 ? auditLogs.map((log) => (
                        <div key={log.id} className="flex items-center gap-3 px-5 py-2.5">
                            <div className="h-6 w-6 rounded bg-indigo-500/10 flex items-center justify-center shrink-0">
                                <ShieldCheck className="h-3 w-3 text-indigo-400" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-[12px] font-medium text-slate-300">
                                        {(log.profiles as any)?.full_name ?? 'Admin'}
                                    </span>
                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-white/10 text-slate-500 bg-transparent">
                                        {log.action}
                                    </Badge>
                                    <span className="text-[11px] text-slate-600">{log.entity_type}</span>
                                </div>
                            </div>
                            <span className="text-[10px] text-slate-700 shrink-0">
                                {new Date(log.created_at).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                        </div>
                    )) : (
                        <div className="py-8 text-center text-slate-700 text-sm">
                            <Clock className="h-8 w-8 mx-auto mb-2 opacity-30" />
                            Hozircha harakatlar yo'q
                        </div>
                    )}
                </div>
            </Panel>

            {/* ══ 7. QUICK ACTIONS ═══════════════════════════════════════════ */}
            <div>
                <div className="flex items-center gap-2 mb-3">
                    <Activity className="h-3.5 w-3.5 text-indigo-400" />
                    <h2 className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Tezkor Harakatlar</h2>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                    {[
                        { label: 'Arizalar', icon: FileText, color: 'text-indigo-400', bg: 'bg-indigo-500/10', border: 'border-indigo-500/15', path: '/admin/applications' },
                        { label: 'Bloklash', icon: UserMinus, color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/15', path: '/admin/users' },
                        { label: 'Push/SMS', icon: BellRing, color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/15', path: '/admin/push-sms' },
                        { label: 'Audit Log', icon: Clock, color: 'text-slate-400', bg: 'bg-slate-500/10', border: 'border-white/[0.06]', path: '/admin/audit-log' },
                        { label: 'Moliya', icon: CreditCard, color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/15', path: '/admin/financial' },
                        { label: 'Tizim', icon: Server, color: 'text-sky-400', bg: 'bg-sky-500/10', border: 'border-sky-500/15', path: '/admin/system-health' },
                        { label: 'Fraud', icon: Shield, color: 'text-rose-400', bg: 'bg-rose-500/10', border: 'border-rose-500/15', path: '/admin/fraud' },
                        { label: 'CRM', icon: Users, color: 'text-violet-400', bg: 'bg-violet-500/10', border: 'border-violet-500/15', path: '/admin/crm' },
                    ].map((a) => (
                        <button
                            key={a.label}
                            onClick={() => navigate(a.path)}
                            className={cn(
                                "flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
                                a.bg, a.border
                            )}
                        >
                            <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center", a.bg)}>
                                <a.icon className={cn("h-4 w-4", a.color)} />
                            </div>
                            <span className="text-[11px] font-medium text-slate-500">{a.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* ══ 8. PLATFORM METRICS ════════════════════════════════════════ */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-2">
                {[
                    { label: 'Jami Foydalanuvchilar', icon: Users, value: '24,871', sub: '+142 bugun', color: 'text-indigo-400' },
                    { label: 'Faol Mahsulotlar', icon: Package, value: '8,320', sub: '+38 yangi', color: 'text-emerald-400' },
                    { label: "Qidiruv So'rovlari", icon: Search, value: '15,492', sub: 'Bugun', color: 'text-violet-400' },
                    { label: 'Geo Qamrov', icon: Globe, value: '14 viloyat', sub: "O'zbekiston", color: 'text-amber-400' },
                ].map((m) => (
                    <Panel key={m.label} className="flex items-center gap-3 p-3 hover:-translate-y-0.5 transition-transform duration-200">
                        <div className="h-8 w-8 rounded-lg bg-white/[0.03] flex items-center justify-center shrink-0">
                            <m.icon className={cn("h-4 w-4", m.color)} />
                        </div>
                        <div className="min-w-0">
                            <div className="text-[14px] font-bold text-slate-200 tabular-nums">{m.value}</div>
                            <div className="text-[10px] text-slate-600 truncate">{m.label}</div>
                            <div className="text-[10px] text-slate-700">{m.sub}</div>
                        </div>
                    </Panel>
                ))}
            </div>
        </div>
    );
}
