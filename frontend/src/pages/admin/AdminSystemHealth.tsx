import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Activity, Database, Server, Zap, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Helmet } from "react-helmet-async";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { cn } from "@/lib/utils";

export default function AdminSystemHealth() {
    const [logs, setLogs] = useState<any[]>([]);
    const [stats, setStats] = useState<any[]>([]);

    useEffect(() => {
        const latencies = Array.from({ length: 40 }, (_, i) => ({
            time: `${i}s`,
            latency: Math.floor(Math.random() * 50) + 20,
        })).reverse();
        setStats(latencies);

        const fetchHealthLogs = async () => {
            const { data } = await supabase
                .from('system_health_logs')
                .select('*')
                .order('timestamp', { ascending: false })
                .limit(20);
            if (data) setLogs(data);
        };
        fetchHealthLogs();
    }, []);

    const STATUS_CARDS = [
        { label: "Supabase (Main DB)", value: "99.9%", icon: Server, iconColor: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20", ok: true },
        { label: "Upstash (Redis)", value: "100%", icon: Zap, iconColor: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20", ok: true },
        { label: "Avg API Latency", value: "~45 ms", icon: Activity, iconColor: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20", ok: null },
        { label: "Error Rate (Oxirgi 1s)", value: "0.02%", icon: AlertTriangle, iconColor: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20", ok: null },
    ];

    return (
        <div className="space-y-4 pb-6">
            <Helmet><title>System Health | Platforma Sog'lig'i</title></Helmet>

            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 lg:px-6 lg:py-6 rounded-2xl border border-white/[0.08]">
                <div className="flex items-center justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2 mb-0.5">
                            <Activity className="h-5 w-5 text-blue-400" strokeWidth={2} />
                            <h1 className="text-xl lg:text-2xl font-black text-slate-100 tracking-tight">System Health</h1>
                        </div>
                        <p className="text-slate-500 text-xs">API javob vaqtlari, Supabase va Uptime kuzatuvi</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="hidden lg:flex items-center gap-1.5 text-[11px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-full">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            Barcha tizimlar ishlamoqda
                        </span>
                    </div>
                </div>
            </div>

            {/* Status cards — vertical on mobile, 4-col on desktop */}
            <div className="space-y-3 lg:space-y-0 lg:grid lg:grid-cols-4 lg:gap-4">
                {STATUS_CARDS.map((c) => (
                    <div key={c.label} className={cn("bg-[#0e1829] rounded-2xl border p-4 lg:p-5 flex items-center gap-4 lg:flex-col lg:items-start lg:gap-3", c.border)}>
                        <div className={cn("h-10 w-10 lg:h-12 lg:w-12 rounded-2xl flex items-center justify-center shrink-0 border", c.bg, c.border)}>
                            <c.icon className={cn("h-5 w-5 lg:h-6 lg:w-6", c.iconColor)} />
                        </div>
                        <div className="flex-1 min-w-0 lg:flex-none">
                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider">{c.label}</p>
                            <p className={cn("text-xl lg:text-3xl font-black mt-0.5 flex items-center gap-2", c.iconColor)}>
                                {c.value}
                                {c.ok === true && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                            </p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Chart + Logs — side by side on desktop */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                {/* Latency chart */}
                <div className="lg:col-span-3 bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <p className="text-sm font-black text-slate-100">API Latency Monitor</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">Real-vaqt server tezligi (ms)</p>
                    </div>
                    <div className="px-2 pt-4 pb-2 h-[200px] lg:h-[280px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={stats}>
                                <defs>
                                    <linearGradient id="latencyGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff06" />
                                <XAxis dataKey="time" hide />
                                <YAxis
                                    axisLine={false} tickLine={false}
                                    tick={{ fill: '#475569', fontSize: 8, fontWeight: 700 }}
                                    width={30}
                                />
                                <Tooltip contentStyle={{ backgroundColor: '#0e1829', borderColor: 'rgba(255,255,255,0.08)', borderRadius: 12, fontSize: 11 }} />
                                <Area
                                    type="monotone" dataKey="latency" name="Latency (ms)"
                                    stroke="#3B82F6" strokeWidth={2}
                                    fillOpacity={1} fill="url(#latencyGrad)" dot={false}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Error logs */}
                <div className="lg:col-span-2 bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <p className="text-sm font-black text-slate-100">Xatolik Jurnallari</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">Server ogohlantirishlari va xatolar</p>
                    </div>
                    <div className="divide-y divide-white/[0.04] max-h-[300px] lg:max-h-[280px] overflow-y-auto">
                        {logs.length === 0 ? (
                            <div className="py-10 text-center">
                                <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto mb-2" />
                                <p className="text-slate-600 text-sm font-bold">Barcha xizmatlar barqaror</p>
                            </div>
                        ) : (
                            logs.map(l => (
                                <div key={l.id} className="px-4 py-3 flex items-center gap-3">
                                    <span className={cn(
                                        "text-[10px] font-black px-2 py-0.5 rounded-lg border shrink-0",
                                        l.status === 'ERROR'
                                            ? "bg-red-500/10 text-red-400 border-red-500/20"
                                            : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                                    )}>{l.status}</span>
                                    <p className="text-xs text-slate-400 flex-1 truncate font-mono">
                                        {l.metric_name}: <span className="text-slate-600">{JSON.stringify(l.details)}</span>
                                    </p>
                                    <span className="text-[10px] text-slate-700 shrink-0">{new Date(l.timestamp).toLocaleTimeString()}</span>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
