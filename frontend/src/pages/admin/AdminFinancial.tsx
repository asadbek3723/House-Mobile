import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import {
    Download, TrendingUp, DollarSign, Clock,
    RotateCcw, BarChart2, Percent, RefreshCw, Loader2
} from "lucide-react";
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, AreaChart, Area
} from "recharts";
import { Helmet } from "react-helmet-async";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { ExportModal } from "@/components/admin/ExportModal";
import { getExportFilename } from "@/lib/exportUtils";

// ── Types ────────────────────────────────────────────────────────────────────
interface DayData {
    date: string;       // display label "12 may"
    rawDate: string;    // "2024-05-12"
    gmv: number;
    revenue: number;
}

interface FinancialStats {
    totalGmv: number;
    totalRevenue: number;
    pending: number;
    refunded: number;
    orderCount: number;
    commissionRate: number;
}

// ── Custom tooltip ────────────────────────────────────────────────────────────
const ChartTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="bg-[#0e1829] border border-white/[0.08] rounded-xl px-3 py-2.5 shadow-xl text-xs">
            <p className="text-slate-500 font-bold mb-1.5">{label}</p>
            {payload.map((p: any) => (
                <div key={p.name} className="flex items-center gap-2 mb-0.5">
                    <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                    <span className="text-slate-400">{p.name}:</span>
                    <span className="font-black text-slate-100">
                        {p.value?.toLocaleString("uz-UZ")} so'm
                    </span>
                </div>
            ))}
        </div>
    );
};

// ── Helpers ───────────────────────────────────────────────────────────────────
const COMMISSION_RATE = 0.05; // 5% — matches get_superapp_dashboard_stats RPC

function fmtMoney(val: number): string {
    if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}B`;
    if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
    if (val >= 1_000) return `${(val / 1_000).toFixed(0)}K`;
    return val.toLocaleString("uz-UZ");
}

function dayLabel(isoDate: string): string {
    const d = new Date(isoDate);
    return d.toLocaleDateString("uz-UZ", { month: "short", day: "numeric" });
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function AdminFinancial() {
    const [stats, setStats] = useState<FinancialStats | null>(null);
    const [chartData, setChartData] = useState<DayData[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeChart, setActiveChart] = useState<"bar" | "area">("bar");
    const [exportOpen, setExportOpen] = useState(false);

    useEffect(() => { loadAll(); }, []);

    async function loadAll() {
        setLoading(true);
        try {
            await Promise.all([loadStats(), loadChartData()]);
        } catch (e: any) {
            toast.error("Ma'lumotlarni yuklashda xatolik: " + e.message);
        } finally {
            setLoading(false);
        }
    }

    // ── Stats: aggregate from orders table (last 30 days) ───────────────────
    async function loadStats() {
        const since = new Date();
        since.setDate(since.getDate() - 30);
        const sinceIso = since.toISOString();

        const { data, error } = await supabase
            .from("orders")
            .select("total_amount, status")
            .gte("created_at", sinceIso);

        if (error) throw error;

        const orders = data || [];
        let gmv = 0, revenue = 0, pending = 0, refunded = 0;

        for (const o of orders) {
            const amt = Number(o.total_amount) || 0;
            if (o.status === "REFUNDED") {
                refunded += amt;
            } else {
                gmv += amt;
                revenue += amt * COMMISSION_RATE;
            }
            if (o.status === "CREATED" || o.status === "PAID") {
                pending += amt;
            }
        }

        setStats({
            totalGmv: gmv,
            totalRevenue: Math.round(revenue),
            pending,
            refunded,
            orderCount: orders.length,
            commissionRate: gmv > 0 ? Math.round((revenue / gmv) * 100 * 10) / 10 : COMMISSION_RATE * 100,
        });
    }

    // ── Chart: try daily_metrics_summary, fallback to orders aggregation ─────
    async function loadChartData() {
        const since = new Date();
        since.setDate(since.getDate() - 29);
        const sinceDate = since.toISOString().split("T")[0];

        // 1. Try daily_metrics_summary (materialized view)
        const { data: daily, error: dErr } = await supabase
            .from("daily_metrics_summary")
            .select("date, total_gmv, platform_revenue")
            .gte("date", sinceDate)
            .order("date", { ascending: true });

        if (!dErr && daily && daily.length > 0) {
            setChartData(daily.map((r: any) => ({
                date: dayLabel(r.date),
                rawDate: r.date,
                gmv: Number(r.total_gmv) || 0,
                revenue: Number(r.platform_revenue) || 0,
            })));
            return;
        }

        // 2. Fallback: aggregate from orders by date
        const { data: orders, error: oErr } = await supabase
            .from("orders")
            .select("total_amount, status, created_at")
            .gte("created_at", since.toISOString())
            .neq("status", "REFUNDED")
            .order("created_at", { ascending: true });

        if (oErr) throw oErr;

        // Group by date
        const map: Record<string, { gmv: number; revenue: number }> = {};
        for (let i = 0; i < 30; i++) {
            const d = new Date();
            d.setDate(d.getDate() - (29 - i));
            const key = d.toISOString().split("T")[0];
            map[key] = { gmv: 0, revenue: 0 };
        }

        for (const o of orders || []) {
            const key = o.created_at?.split("T")[0];
            if (key && map[key] !== undefined) {
                const amt = Number(o.total_amount) || 0;
                map[key].gmv += amt;
                map[key].revenue += amt * COMMISSION_RATE;
            }
        }

        setChartData(
            Object.entries(map).map(([rawDate, vals]) => ({
                date: dayLabel(rawDate),
                rawDate,
                gmv: Math.round(vals.gmv),
                revenue: Math.round(vals.revenue),
            }))
        );
    }

    // ── Export columns ────────────────────────────────────────────────────────
    const EXPORT_COLUMNS = [
        { key: "rawDate", label: "Sana" },
        { key: "gmv",     label: "GMV (so'm)" },
        { key: "revenue", label: "Daromad (so'm)" },
    ];

    // ── Render ────────────────────────────────────────────────────────────────
    if (loading) {
        return (
            <div className="space-y-4 pb-6">
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-5 animate-pulse">
                    <div className="h-6 w-52 bg-white/[0.06] rounded-lg mb-2" />
                    <div className="h-3 w-72 bg-white/[0.04] rounded mb-5" />
                    <div className="h-10 bg-white/[0.04] rounded-xl" />
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="bg-[#0e1829] rounded-2xl border border-white/[0.06] h-24 animate-pulse" />
                    ))}
                </div>
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] h-72 animate-pulse" />
            </div>
        );
    }

    const s = stats!;
    const last7 = chartData.slice(-7).reverse();
    const max7Gmv = Math.max(...last7.map(d => d.gmv), 1);

    const STAT_CARDS = [
        {
            label: "Jami GMV",
            value: fmtMoney(s.totalGmv),
            sub: `${s.orderCount} ta buyurtma · 30 kun`,
            Icon: TrendingUp,
            color: "#3C50E0",
            accent: "from-[#3C50E0]/10",
        },
        {
            label: "Sof Komissiya",
            value: fmtMoney(s.totalRevenue),
            sub: `${s.commissionRate}% stavka`,
            Icon: DollarSign,
            color: "#10B981",
            accent: "from-emerald-500/10",
        },
        {
            label: "Kutilayotgan",
            value: fmtMoney(s.pending),
            sub: "To'lanmagan buyurtmalar",
            Icon: Clock,
            color: "#F59E0B",
            accent: "from-amber-500/10",
        },
        {
            label: "Qaytarilgan",
            value: fmtMoney(s.refunded),
            sub: "Refund summasi",
            Icon: RotateCcw,
            color: "#EF4444",
            accent: "from-red-500/10",
        },
    ];

    return (
        <div className="space-y-4 pb-6">
            <Helmet><title>Moliyaviy Hisobotlar | Admin</title></Helmet>
            <ExportModal
                open={exportOpen}
                onClose={() => setExportOpen(false)}
                title="Moliyaviy Hisobot"
                subtitle={`So'nggi 30 kun · ${chartData.length} ta yozuv`}
                filename={getExportFilename("moliya")}
                columns={EXPORT_COLUMNS}
                rows={chartData}
            />

            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                        <div className="flex items-center gap-2 mb-0.5">
                            <BarChart2 className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                            <h1 className="text-xl font-black text-slate-100 tracking-tight">Moliyaviy Hisobotlar</h1>
                        </div>
                        <p className="text-slate-500 text-xs">GMV, to'lovlar va daromadlar · So'nggi 30 kun</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            onClick={loadAll}
                            className="h-9 w-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-center transition-colors"
                        >
                            <RefreshCw className="h-4 w-4 text-slate-400" />
                        </button>
                        <button
                            onClick={() => setExportOpen(true)}
                            disabled={chartData.length === 0}
                            className="h-9 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] text-slate-400 text-[11px] font-black flex items-center gap-1.5 transition-colors disabled:opacity-40"
                        >
                            <Download className="h-3.5 w-3.5" />
                            Eksport
                        </button>
                    </div>
                </div>

                {/* Commission rate highlight */}
                <div className="flex items-center gap-3 bg-white/[0.03] rounded-xl px-3 py-2.5 border border-white/[0.05]">
                    <div className="h-9 w-9 rounded-xl bg-[#3C50E0]/10 border border-[#3C50E0]/20 flex items-center justify-center shrink-0">
                        <Percent className="h-4 w-4 text-[#3C50E0]" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Platform komissiyasi</p>
                        <p className="text-sm font-black text-slate-100">
                            {s.commissionRate}%
                            <span className="text-slate-500 font-medium text-xs ml-1.5">
                                · {fmtMoney(s.totalRevenue)} so'm tushum
                            </span>
                        </p>
                    </div>
                    <div className="text-right shrink-0">
                        <p className="text-[10px] text-slate-600 font-bold">GMV</p>
                        <p className="text-xs font-black text-slate-300">{fmtMoney(s.totalGmv)}</p>
                    </div>
                </div>
            </div>

            {/* Stats 2×2 → 4-col on desktop */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
                {STAT_CARDS.map(({ label, value, sub, Icon, color, accent }) => (
                    <div key={label} className={cn("relative bg-[#0e1829] rounded-2xl border border-white/[0.08] p-4 overflow-hidden")}>
                        <div className={cn("absolute inset-0 bg-gradient-to-br opacity-60 to-transparent", accent)} />
                        <div className="relative z-10">
                            <div className="flex items-center gap-1.5 mb-3">
                                <div
                                    className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
                                    style={{ backgroundColor: color + "20", border: `1px solid ${color}30` }}
                                >
                                    <Icon className="h-3.5 w-3.5" style={{ color }} strokeWidth={2.5} />
                                </div>
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider leading-tight">{label}</span>
                            </div>
                            <p className="text-xl font-black text-slate-100 mb-1 leading-none">{value}</p>
                            <p className="text-[10px] text-slate-600 font-medium leading-tight">{sub}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Chart */}
            {chartData.length > 0 && (
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 pt-4 pb-3 border-b border-white/[0.04]">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <p className="text-sm font-black text-slate-100">Oylik GMV va Daromad</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">So'nggi 30 kun · so'm</p>
                            </div>
                            <div className="flex bg-white/[0.04] rounded-xl p-0.5 border border-white/[0.06] shrink-0">
                                {(["bar", "area"] as const).map(type => (
                                    <button
                                        key={type}
                                        onClick={() => setActiveChart(type)}
                                        className={cn(
                                            "h-7 px-3 rounded-[10px] text-[10px] font-black transition-all",
                                            activeChart === type ? "bg-[#3C50E0] text-white" : "text-slate-500 hover:text-slate-300"
                                        )}
                                    >
                                        {type === "bar" ? "Ustun" : "Area"}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="flex items-center gap-4 mt-3">
                            <span className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                                <span className="h-2 w-2 rounded-sm bg-[#3C50E0] inline-block" />GMV
                            </span>
                            <span className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                                <span className="h-2 w-2 rounded-sm bg-[#10B981] inline-block" />Daromad
                            </span>
                        </div>
                    </div>

                    <div className="px-2 pt-4 pb-2 h-[240px] lg:h-[320px]">
                        <ResponsiveContainer width="100%" height="100%">
                            {activeChart === "bar" ? (
                                <BarChart data={chartData} barGap={2} barCategoryGap="30%">
                                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff06" vertical={false} />
                                    <XAxis
                                        dataKey="date"
                                        tick={{ fill: "#475569", fontSize: 8, fontWeight: 700 }}
                                        axisLine={false} tickLine={false}
                                        interval={Math.floor(chartData.length / 6)}
                                    />
                                    <YAxis
                                        yAxisId="left" orientation="left"
                                        tick={{ fill: "#475569", fontSize: 8, fontWeight: 700 }}
                                        axisLine={false} tickLine={false}
                                        tickFormatter={v => fmtMoney(v)}
                                        width={40}
                                    />
                                    <YAxis
                                        yAxisId="right" orientation="right"
                                        tick={{ fill: "#475569", fontSize: 8, fontWeight: 700 }}
                                        axisLine={false} tickLine={false}
                                        tickFormatter={v => fmtMoney(v)}
                                        width={40}
                                    />
                                    <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.02)" }} />
                                    <Bar yAxisId="left" dataKey="gmv" fill="#3C50E0" name="GMV" radius={[3, 3, 0, 0]} />
                                    <Bar yAxisId="right" dataKey="revenue" fill="#10B981" name="Daromad" radius={[3, 3, 0, 0]} />
                                </BarChart>
                            ) : (
                                <AreaChart data={chartData}>
                                    <defs>
                                        <linearGradient id="gmvGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#3C50E0" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#3C50E0" stopOpacity={0} />
                                        </linearGradient>
                                        <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff06" vertical={false} />
                                    <XAxis
                                        dataKey="date"
                                        tick={{ fill: "#475569", fontSize: 8, fontWeight: 700 }}
                                        axisLine={false} tickLine={false}
                                        interval={Math.floor(chartData.length / 6)}
                                    />
                                    <YAxis
                                        tick={{ fill: "#475569", fontSize: 8, fontWeight: 700 }}
                                        axisLine={false} tickLine={false}
                                        tickFormatter={v => fmtMoney(v)}
                                        width={40}
                                    />
                                    <Tooltip content={<ChartTooltip />} />
                                    <Area type="monotone" dataKey="gmv" stroke="#3C50E0" strokeWidth={2} fill="url(#gmvGrad)" name="GMV" dot={false} />
                                    <Area type="monotone" dataKey="revenue" stroke="#10B981" strokeWidth={2} fill="url(#revGrad)" name="Daromad" dot={false} />
                                </AreaChart>
                            )}
                        </ResponsiveContainer>
                    </div>
                </div>
            )}

            {/* Last 7 days table */}
            {last7.length > 0 && (
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04] flex items-center justify-between">
                        <div>
                            <p className="text-sm font-black text-slate-100">So'nggi 7 kun</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Kunlik batafsil ko'rsatkichlar</p>
                        </div>
                        <div className="flex items-center gap-4 text-[10px] font-black text-slate-600 uppercase tracking-wider">
                            <span>GMV</span>
                            <span>Daromad</span>
                            <span>%</span>
                        </div>
                    </div>
                    <div className="divide-y divide-white/[0.04]">
                        {last7.map((d, i) => {
                            const rate = d.gmv > 0 ? ((d.revenue / d.gmv) * 100).toFixed(1) : "0";
                            const pct = (d.gmv / max7Gmv) * 100;
                            return (
                                <div key={i} className="px-4 py-3">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-[11px] font-black text-slate-400">{d.date}</span>
                                        <div className="flex items-center gap-4">
                                            <span className="text-[11px] font-black text-[#80CAEE]">{fmtMoney(d.gmv)}</span>
                                            <span className="text-[11px] font-black text-emerald-400">{fmtMoney(d.revenue)}</span>
                                            <span className="text-[10px] text-slate-600 font-bold w-8 text-right">{rate}%</span>
                                        </div>
                                    </div>
                                    <div className="h-1 bg-white/[0.04] rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-[#3C50E0] to-[#3C50E0]/50 rounded-full"
                                            style={{ width: `${Math.max(pct, 2)}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    {/* Totals row */}
                    <div className="px-4 py-3.5 border-t border-white/[0.06] bg-white/[0.02] flex items-center justify-between">
                        <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Jami (30 kun)</span>
                        <div className="flex items-center gap-4">
                            <span className="text-[12px] font-black text-[#80CAEE]">{fmtMoney(s.totalGmv)}</span>
                            <span className="text-[12px] font-black text-emerald-400">{fmtMoney(s.totalRevenue)}</span>
                            <span className="text-[10px] text-slate-500 font-bold w-8 text-right">{s.commissionRate}%</span>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
