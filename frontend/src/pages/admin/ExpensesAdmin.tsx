import { useState } from "react";
import { Helmet } from "react-helmet-async";
import {
    TrendingDown, Cpu, Server, Users, DollarSign, Activity,
    Edit2, Plus, Trash2, Save, X, Loader2, Calendar,
    AlertTriangle, CheckCircle2, BarChart3,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, BarChart, Bar,
    PieChart, Pie, Cell, Legend,
} from "recharts";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
    expensesService,
    ServiceConfig,
} from "@/services/api/expenses";
import { toast } from "sonner";

// ─── Colors ──────────────────────────────────────────────────────────────────

const COLORS = ["#3C50E0", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#06B6D4"];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(n: number, decimals = 2) {
    return n.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    });
}

function fmtK(n: number) {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return n.toString();
}

function serviceTypeBadge(type: string) {
    const map: Record<string, string> = {
        ai: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
        hosting: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
        database: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
        search: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
        other: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
    };
    return map[type] || map.other;
}

// ─── Overview Tab ─────────────────────────────────────────────────────────────

function OverviewTab() {
    const { data: aiToday } = useQuery({
        queryKey: ["ai-today"],
        queryFn: () => expensesService.getAiUsageToday(),
    });

    const { data: aiMonth } = useQuery({
        queryKey: ["ai-month"],
        queryFn: () => expensesService.getAiUsageThisMonth(),
    });

    const { data: monthlyServiceCost } = useQuery({
        queryKey: ["monthly-service-cost"],
        queryFn: () => expensesService.getTotalMonthlyServiceCost(),
    });

    const { data: referralSummary } = useQuery({
        queryKey: ["referral-summary"],
        queryFn: () => expensesService.getReferralExpenseSummary(),
    });

    const { data: aiMonthly = [] } = useQuery({
        queryKey: ["ai-monthly-overview"],
        queryFn: () => expensesService.getAiUsageMonthly(6),
    });

    const totalMonthlyCost = (aiMonth?.total_cost_usd || 0) + (monthlyServiceCost || 0);

    const overviewCards = [
        {
            label: "Bu oylik jami xarajat",
            value: `$${fmt(totalMonthlyCost)}`,
            sub: "AI + Servislar",
            icon: DollarSign,
            color: "text-red-500",
            bg: "bg-red-50 dark:bg-red-900/20",
        },
        {
            label: "AI sarfi (bu oy)",
            value: `$${fmt(aiMonth?.total_cost_usd || 0)}`,
            sub: `${fmtK(aiMonth?.total_tokens || 0)} token`,
            icon: Cpu,
            color: "text-purple-500",
            bg: "bg-purple-50 dark:bg-purple-900/20",
        },
        {
            label: "Servislar (oylik)",
            value: `$${fmt(monthlyServiceCost || 0)}`,
            sub: "Barcha aktiv servislar",
            icon: Server,
            color: "text-blue-500",
            bg: "bg-blue-50 dark:bg-blue-900/20",
        },
        {
            label: "Referal (kutilmoqda)",
            value: `${fmt(referralSummary?.total_pending || 0, 0)} UZS`,
            sub: `${referralSummary?.pending_payouts || 0} so'rov`,
            icon: Users,
            color: "text-amber-500",
            bg: "bg-amber-50 dark:bg-amber-900/20",
        },
    ];

    return (
        <div className="space-y-6">
            {/* Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {overviewCards.map((c) => (
                    <Card key={c.label} className="border dark:border-[#243047]">
                        <CardContent className="p-4">
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1 truncate">{c.label}</p>
                                    <p className="text-lg font-black text-zinc-800 dark:text-white leading-tight truncate">{c.value}</p>
                                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5">{c.sub}</p>
                                </div>
                                <div className={`h-9 w-9 rounded-xl ${c.bg} flex items-center justify-center shrink-0`}>
                                    <c.icon className={`h-4.5 w-4.5 ${c.color}`} />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* 6-month trend chart */}
            <Card className="border dark:border-[#243047]">
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-2">
                        <BarChart3 className="h-4 w-4 text-[#3C50E0]" />
                        6 oylik AI xarajat trendi (USD)
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <ResponsiveContainer width="100%" height={200}>
                        <AreaChart data={aiMonthly}>
                            <defs>
                                <linearGradient id="costGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#3C50E0" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#3C50E0" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} />
                            <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip
                                formatter={(v: number) => [`$${fmt(v)}`, "Xarajat"]}
                                contentStyle={{ fontSize: 12 }}
                            />
                            <Area
                                type="monotone"
                                dataKey="total_cost_usd"
                                stroke="#3C50E0"
                                strokeWidth={2}
                                fill="url(#costGrad)"
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>

            {/* Today quick stats */}
            <Card className="border dark:border-[#243047]">
                <CardContent className="p-4">
                    <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-3 uppercase tracking-wider">Bugungi AI sarfi</p>
                    <div className="grid grid-cols-3 gap-4">
                        {[
                            { label: "So'rovlar", value: aiToday?.request_count || 0 },
                            { label: "Tokenlar", value: fmtK(aiToday?.total_tokens || 0) },
                            { label: "Narx (USD)", value: `$${fmt(aiToday?.total_cost_usd || 0, 4)}` },
                        ].map((s) => (
                            <div key={s.label} className="text-center">
                                <p className="text-xl font-black text-zinc-800 dark:text-white">{s.value}</p>
                                <p className="text-[11px] text-zinc-400">{s.label}</p>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

// ─── AI Tab ───────────────────────────────────────────────────────────────────

function AiTab() {
    const { data: monthly = [], isLoading: loadingMonthly } = useQuery({
        queryKey: ["ai-monthly"],
        queryFn: () => expensesService.getAiUsageMonthly(6),
    });

    const { data: topUsers = [], isLoading: loadingUsers } = useQuery({
        queryKey: ["ai-top-users"],
        queryFn: () => expensesService.getTopAiUsers(10, 30),
    });

    const { data: byIntent = [] } = useQuery({
        queryKey: ["ai-by-intent"],
        queryFn: () => expensesService.getAiUsageByIntent(30),
    });

    const { data: today } = useQuery({
        queryKey: ["ai-today"],
        queryFn: () => expensesService.getAiUsageToday(),
    });

    // Build intent pie data
    const intentData = byIntent.slice(0, 6).map((d, i) => ({
        name: d.intent,
        value: d.total_tokens,
        cost: d.total_cost_usd,
        fill: COLORS[i % COLORS.length],
    }));

    return (
        <div className="space-y-6">
            {/* Today bar */}
            <div className="grid grid-cols-3 gap-4">
                {[
                    { label: "Bugun so'rovlar", value: today?.request_count || 0, icon: Activity, color: "text-blue-500" },
                    { label: "Bugun tokenlar", value: fmtK(today?.total_tokens || 0), icon: Cpu, color: "text-purple-500" },
                    { label: "Bugun (USD)", value: `$${fmt(today?.total_cost_usd || 0, 4)}`, icon: DollarSign, color: "text-green-500" },
                ].map((s) => (
                    <Card key={s.label} className="border dark:border-[#243047]">
                        <CardContent className="p-4 flex items-center gap-3">
                            <s.icon className={`h-5 w-5 ${s.color} shrink-0`} />
                            <div>
                                <p className="text-lg font-black text-zinc-800 dark:text-white">{s.value}</p>
                                <p className="text-[11px] text-zinc-400">{s.label}</p>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Monthly AI cost chart */}
            <Card className="border dark:border-[#243047]">
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold">Oylik AI xarajat (USD)</CardTitle>
                </CardHeader>
                <CardContent>
                    {loadingMonthly ? (
                        <div className="h-48 flex items-center justify-center"><Loader2 className="animate-spin text-[#3C50E0]" /></div>
                    ) : (
                        <ResponsiveContainer width="100%" height={200}>
                            <AreaChart data={monthly}>
                                <defs>
                                    <linearGradient id="aiGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.4} />
                                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                                <YAxis tick={{ fontSize: 11 }} />
                                <Tooltip formatter={(v: number) => [`$${fmt(v)}`, "Xarajat"]} contentStyle={{ fontSize: 12 }} />
                                <Area type="monotone" dataKey="total_cost_usd" stroke="#8B5CF6" strokeWidth={2} fill="url(#aiGrad)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    )}
                </CardContent>
            </Card>

            {/* Intent breakdown + Token chart */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Intent Pie */}
                <Card className="border dark:border-[#243047]">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold">Intent bo'yicha token sarfi</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ResponsiveContainer width="100%" height={200}>
                            <PieChart>
                                <Pie data={intentData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                                    {intentData.map((_, i) => (
                                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip formatter={(v: number) => [fmtK(v), "Token"]} />
                            </PieChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                {/* Monthly token bar */}
                <Card className="border dark:border-[#243047]">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-semibold">Oylik token sarfi</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ResponsiveContainer width="100%" height={200}>
                            <BarChart data={monthly}>
                                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.4} />
                                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                                <YAxis tick={{ fontSize: 11 }} />
                                <Tooltip formatter={(v: number) => [fmtK(v), "Token"]} />
                                <Bar dataKey="total_tokens" fill="#3C50E0" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            </div>

            {/* Top AI users */}
            <Card className="border dark:border-[#243047]">
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold">Top 10 AI foydalanuvchilari (30 kun)</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    {loadingUsers ? (
                        <div className="h-32 flex items-center justify-center"><Loader2 className="animate-spin text-[#3C50E0]" /></div>
                    ) : topUsers.length === 0 ? (
                        <p className="text-sm text-zinc-400 text-center py-8">Ma'lumot yo'q</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b dark:border-[#243047] bg-zinc-50 dark:bg-[#1e2a3a]">
                                        <th className="text-left px-4 py-2.5 text-xs text-zinc-500 font-semibold">#</th>
                                        <th className="text-left px-4 py-2.5 text-xs text-zinc-500 font-semibold">Foydalanuvchi</th>
                                        <th className="text-right px-4 py-2.5 text-xs text-zinc-500 font-semibold">So'rovlar</th>
                                        <th className="text-right px-4 py-2.5 text-xs text-zinc-500 font-semibold">Tokenlar</th>
                                        <th className="text-right px-4 py-2.5 text-xs text-zinc-500 font-semibold">Narx (USD)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {topUsers.map((u, i) => (
                                        <tr key={u.user_id} className="border-b dark:border-[#1e2a3a] hover:bg-zinc-50 dark:hover:bg-[#1e2a3a] transition-colors">
                                            <td className="px-4 py-3 text-zinc-400 font-mono text-xs">{i + 1}</td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    {u.avatar_url ? (
                                                        <img src={u.avatar_url} alt="" className="h-7 w-7 rounded-full object-cover" />
                                                    ) : (
                                                        <div className="h-7 w-7 rounded-full bg-[#3C50E0]/10 flex items-center justify-center text-[10px] font-black text-[#3C50E0]">
                                                            {u.full_name?.charAt(0) || "?"}
                                                        </div>
                                                    )}
                                                    <span className="font-medium text-zinc-700 dark:text-zinc-200 truncate max-w-[140px]">
                                                        {u.full_name || "Anonim"}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono text-xs text-zinc-600 dark:text-zinc-300">{u.request_count}</td>
                                            <td className="px-4 py-3 text-right font-mono text-xs text-zinc-600 dark:text-zinc-300">{fmtK(u.total_tokens)}</td>
                                            <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-red-500">${fmt(u.total_cost_usd, 4)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

// ─── Services Tab ─────────────────────────────────────────────────────────────

const EMPTY_CONFIG: Omit<ServiceConfig, "id" | "updated_at"> = {
    service_name: "",
    service_type: "other",
    monthly_cost_usd: null,
    last_paid_at: null,
    last_paid_amount_usd: null,
    balance_remaining: null,
    balance_currency: "USD",
    expiry_date: null,
    notes: null,
    is_active: true,
};

function ServicesTab() {
    const qc = useQueryClient();
    const [editingConfig, setEditingConfig] = useState<ServiceConfig | null>(null);
    const [addingNew, setAddingNew] = useState(false);
    const [newConfig, setNewConfig] = useState<Omit<ServiceConfig, "id" | "updated_at">>(EMPTY_CONFIG);
    const [editForm, setEditForm] = useState<Partial<ServiceConfig>>({});

    const { data: configs = [], isLoading } = useQuery({
        queryKey: ["service-configs"],
        queryFn: () => expensesService.getServiceConfigs(),
    });

    const { data: totalMonthly } = useQuery({
        queryKey: ["monthly-service-cost"],
        queryFn: () => expensesService.getTotalMonthlyServiceCost(),
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, updates }: { id: string; updates: Partial<ServiceConfig> }) =>
            expensesService.updateServiceConfig(id, updates),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ["service-configs"] });
            qc.invalidateQueries({ queryKey: ["monthly-service-cost"] });
            setEditingConfig(null);
            toast.success("Saqlandi");
        },
        onError: () => toast.error("Xatolik yuz berdi"),
    });

    const addMutation = useMutation({
        mutationFn: (data: Omit<ServiceConfig, "id" | "updated_at">) =>
            expensesService.addServiceConfig(data),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ["service-configs"] });
            qc.invalidateQueries({ queryKey: ["monthly-service-cost"] });
            setAddingNew(false);
            setNewConfig(EMPTY_CONFIG);
            toast.success("Qo'shildi");
        },
        onError: () => toast.error("Xatolik yuz berdi"),
    });

    const deleteMutation = useMutation({
        mutationFn: (id: string) => expensesService.deleteServiceConfig(id),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ["service-configs"] });
            qc.invalidateQueries({ queryKey: ["monthly-service-cost"] });
            toast.success("O'chirildi");
        },
        onError: () => toast.error("Xatolik yuz berdi"),
    });

    function openEdit(cfg: ServiceConfig) {
        setEditingConfig(cfg);
        setEditForm({
            service_name: cfg.service_name,
            service_type: cfg.service_type,
            monthly_cost_usd: cfg.monthly_cost_usd,
            last_paid_at: cfg.last_paid_at,
            last_paid_amount_usd: cfg.last_paid_amount_usd,
            balance_remaining: cfg.balance_remaining,
            balance_currency: cfg.balance_currency,
            expiry_date: cfg.expiry_date,
            notes: cfg.notes,
            is_active: cfg.is_active,
        });
    }

    function expiryStatus(expiry: string | null) {
        if (!expiry) return null;
        const days = Math.ceil((new Date(expiry).getTime() - Date.now()) / 86400000);
        if (days < 0) return { label: "Muddati o'tgan", color: "text-red-500", icon: <AlertTriangle className="h-3.5 w-3.5" /> };
        if (days <= 14) return { label: `${days} kun qoldi`, color: "text-amber-500", icon: <AlertTriangle className="h-3.5 w-3.5" /> };
        return { label: `${days} kun`, color: "text-green-500", icon: <CheckCircle2 className="h-3.5 w-3.5" /> };
    }

    if (isLoading) return (
        <div className="flex items-center justify-center h-48"><Loader2 className="animate-spin text-[#3C50E0]" /></div>
    );

    return (
        <div className="space-y-4">
            {/* Header row */}
            <div className="flex items-center justify-between">
                <div>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                        Jami oylik xarajat:{" "}
                        <span className="font-black text-zinc-800 dark:text-white">${fmt(totalMonthly || 0)}</span>
                    </p>
                </div>
                <Button size="sm" onClick={() => setAddingNew(true)} className="gap-1.5 text-xs">
                    <Plus className="h-3.5 w-3.5" /> Yangi xizmat
                </Button>
            </div>

            {/* Service cards */}
            <div className="space-y-3">
                {configs.map((cfg) => {
                    const expiry = expiryStatus(cfg.expiry_date);
                    const balancePct = cfg.balance_remaining && cfg.last_paid_amount_usd
                        ? Math.min(100, (cfg.balance_remaining / cfg.last_paid_amount_usd) * 100)
                        : null;

                    return (
                        <Card key={cfg.id} className={`border dark:border-[#243047] ${!cfg.is_active ? "opacity-60" : ""}`}>
                            <CardContent className="p-4">
                                <div className="flex items-start gap-3">
                                    {/* Icon */}
                                    <div className="h-10 w-10 rounded-xl bg-zinc-100 dark:bg-[#1e2a3a] flex items-center justify-center shrink-0">
                                        <Server className="h-5 w-5 text-zinc-500" />
                                    </div>

                                    {/* Info */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="font-bold text-zinc-800 dark:text-white">{cfg.service_name}</span>
                                            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${serviceTypeBadge(cfg.service_type)}`}>
                                                {cfg.service_type}
                                            </span>
                                            {!cfg.is_active && (
                                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-zinc-100 text-zinc-500">to'xtatilgan</span>
                                            )}
                                        </div>

                                        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                                            {cfg.monthly_cost_usd != null && (
                                                <span>Oylik: <strong className="text-zinc-700 dark:text-zinc-200">${fmt(cfg.monthly_cost_usd)}</strong></span>
                                            )}
                                            {cfg.last_paid_at && (
                                                <span>Ohirgi to'lov: <strong className="text-zinc-700 dark:text-zinc-200">{cfg.last_paid_at.slice(0, 10)}</strong></span>
                                            )}
                                            {cfg.last_paid_amount_usd != null && (
                                                <span>Miqdor: <strong className="text-zinc-700 dark:text-zinc-200">${fmt(cfg.last_paid_amount_usd)}</strong></span>
                                            )}
                                            {expiry && (
                                                <span className={`flex items-center gap-0.5 ${expiry.color}`}>
                                                    {expiry.icon} {expiry.label}
                                                </span>
                                            )}
                                        </div>

                                        {/* Balance bar */}
                                        {balancePct !== null && (
                                            <div className="mt-2">
                                                <div className="flex justify-between text-[10px] text-zinc-400 mb-0.5">
                                                    <span>Balans: ${fmt(cfg.balance_remaining || 0)} {cfg.balance_currency}</span>
                                                    <span>{balancePct.toFixed(0)}%</span>
                                                </div>
                                                <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-[#1e2a3a] overflow-hidden">
                                                    <div
                                                        className={`h-full rounded-full ${balancePct < 20 ? "bg-red-500" : balancePct < 50 ? "bg-amber-500" : "bg-green-500"}`}
                                                        style={{ width: `${balancePct}%` }}
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        {cfg.notes && (
                                            <p className="mt-1.5 text-[11px] text-zinc-400 italic">{cfg.notes}</p>
                                        )}
                                    </div>

                                    {/* Actions */}
                                    <div className="flex gap-1 shrink-0">
                                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(cfg)}>
                                            <Edit2 className="h-3.5 w-3.5" />
                                        </Button>
                                        <Button
                                            variant="ghost" size="icon"
                                            className="h-7 w-7 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                                            onClick={() => {
                                                if (confirm(`"${cfg.service_name}"ni o'chirishni tasdiqlang`)) {
                                                    deleteMutation.mutate(cfg.id);
                                                }
                                            }}
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            {/* Edit Dialog */}
            <Dialog open={!!editingConfig} onOpenChange={() => setEditingConfig(null)}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Xizmatni tahrirlash</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <Label className="text-xs">Nomi</Label>
                                <Input value={editForm.service_name || ""} onChange={(e) => setEditForm(p => ({ ...p, service_name: e.target.value }))} className="mt-1 h-8 text-sm" />
                            </div>
                            <div>
                                <Label className="text-xs">Turi</Label>
                                <Select value={editForm.service_type} onValueChange={(v) => setEditForm(p => ({ ...p, service_type: v as ServiceConfig["service_type"] }))}>
                                    <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        {["ai", "hosting", "database", "search", "other"].map(t => (
                                            <SelectItem key={t} value={t}>{t}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <Label className="text-xs">Oylik narx (USD)</Label>
                                <Input type="number" value={editForm.monthly_cost_usd ?? ""} onChange={(e) => setEditForm(p => ({ ...p, monthly_cost_usd: e.target.value ? +e.target.value : null }))} className="mt-1 h-8 text-sm" />
                            </div>
                            <div>
                                <Label className="text-xs">Ohirgi to'lov (USD)</Label>
                                <Input type="number" value={editForm.last_paid_amount_usd ?? ""} onChange={(e) => setEditForm(p => ({ ...p, last_paid_amount_usd: e.target.value ? +e.target.value : null }))} className="mt-1 h-8 text-sm" />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <Label className="text-xs">Ohirgi to'lov sanasi</Label>
                                <Input type="date" value={editForm.last_paid_at?.slice(0, 10) || ""} onChange={(e) => setEditForm(p => ({ ...p, last_paid_at: e.target.value || null }))} className="mt-1 h-8 text-sm" />
                            </div>
                            <div>
                                <Label className="text-xs">Tugash sanasi</Label>
                                <Input type="date" value={editForm.expiry_date?.slice(0, 10) || ""} onChange={(e) => setEditForm(p => ({ ...p, expiry_date: e.target.value || null }))} className="mt-1 h-8 text-sm" />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <Label className="text-xs">Qolgan balans</Label>
                                <Input type="number" value={editForm.balance_remaining ?? ""} onChange={(e) => setEditForm(p => ({ ...p, balance_remaining: e.target.value ? +e.target.value : null }))} className="mt-1 h-8 text-sm" />
                            </div>
                            <div>
                                <Label className="text-xs">Balans valyuta</Label>
                                <Input value={editForm.balance_currency || "USD"} onChange={(e) => setEditForm(p => ({ ...p, balance_currency: e.target.value }))} className="mt-1 h-8 text-sm" />
                            </div>
                        </div>
                        <div>
                            <Label className="text-xs">Izoh</Label>
                            <Textarea value={editForm.notes || ""} onChange={(e) => setEditForm(p => ({ ...p, notes: e.target.value || null }))} className="mt-1 text-sm resize-none" rows={2} />
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                            <Button variant="outline" size="sm" onClick={() => setEditingConfig(null)}>Bekor</Button>
                            <Button size="sm" disabled={updateMutation.isPending} onClick={() => updateMutation.mutate({ id: editingConfig!.id, updates: editForm })}>
                                {updateMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                                Saqlash
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Add New Dialog */}
            <Dialog open={addingNew} onOpenChange={setAddingNew}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Yangi xizmat qo'shish</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <Label className="text-xs">Nomi *</Label>
                                <Input value={newConfig.service_name} onChange={(e) => setNewConfig(p => ({ ...p, service_name: e.target.value }))} className="mt-1 h-8 text-sm" placeholder="OpenAI" />
                            </div>
                            <div>
                                <Label className="text-xs">Turi *</Label>
                                <Select value={newConfig.service_type} onValueChange={(v) => setNewConfig(p => ({ ...p, service_type: v as ServiceConfig["service_type"] }))}>
                                    <SelectTrigger className="mt-1 h-8 text-sm"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        {["ai", "hosting", "database", "search", "other"].map(t => (
                                            <SelectItem key={t} value={t}>{t}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <Label className="text-xs">Oylik narx (USD)</Label>
                                <Input type="number" value={newConfig.monthly_cost_usd ?? ""} onChange={(e) => setNewConfig(p => ({ ...p, monthly_cost_usd: e.target.value ? +e.target.value : null }))} className="mt-1 h-8 text-sm" />
                            </div>
                            <div>
                                <Label className="text-xs">Tugash sanasi</Label>
                                <Input type="date" value={newConfig.expiry_date || ""} onChange={(e) => setNewConfig(p => ({ ...p, expiry_date: e.target.value || null }))} className="mt-1 h-8 text-sm" />
                            </div>
                        </div>
                        <div>
                            <Label className="text-xs">Izoh</Label>
                            <Textarea value={newConfig.notes || ""} onChange={(e) => setNewConfig(p => ({ ...p, notes: e.target.value || null }))} className="mt-1 text-sm resize-none" rows={2} />
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                            <Button variant="outline" size="sm" onClick={() => setAddingNew(false)}>Bekor</Button>
                            <Button size="sm" disabled={addMutation.isPending || !newConfig.service_name} onClick={() => addMutation.mutate(newConfig)}>
                                {addMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                                Qo'shish
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}

// ─── Referral Tab ─────────────────────────────────────────────────────────────

function ReferralTab() {
    const { data: summary } = useQuery({
        queryKey: ["referral-summary"],
        queryFn: () => expensesService.getReferralExpenseSummary(),
    });

    const { data: topReferrers = [], isLoading: loadingTop } = useQuery({
        queryKey: ["top-referrers"],
        queryFn: () => expensesService.getTopReferrers(10),
    });

    const { data: monthly = [] } = useQuery({
        queryKey: ["referral-monthly"],
        queryFn: () => expensesService.getReferralMonthly(6),
    });

    const summaryCards = [
        { label: "Jami mining", value: `${fmt(summary?.total_earned || 0, 0)} UZS`, icon: TrendingDown, color: "text-green-500", bg: "bg-green-50 dark:bg-green-900/20" },
        { label: "To'lab berilgan", value: `${fmt(summary?.paid_payouts || 0, 0)} UZS`, icon: CheckCircle2, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-900/20" },
        { label: "Kutilayotgan", value: `${fmt(summary?.pending_payouts || 0, 0)} UZS`, icon: Calendar, color: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-900/20" },
        { label: "Jami taklif", value: `${summary?.total_referrals || 0} kishi`, icon: Users, color: "text-purple-500", bg: "bg-purple-50 dark:bg-purple-900/20" },
        { label: "Faol referallar", value: `${summary?.active_referrals || 0} ta`, icon: Activity, color: "text-cyan-500", bg: "bg-cyan-50 dark:bg-cyan-900/20" },
        { label: "So'rov (pending)", value: `${summary?.pending_payouts || 0} ta`, icon: AlertTriangle, color: "text-red-500", bg: "bg-red-50 dark:bg-red-900/20" },
    ];

    return (
        <div className="space-y-6">
            {/* Summary cards */}
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                {summaryCards.map((c) => (
                    <Card key={c.label} className="border dark:border-[#243047]">
                        <CardContent className="p-3.5">
                            <div className="flex items-center gap-2.5">
                                <div className={`h-8 w-8 rounded-lg ${c.bg} flex items-center justify-center shrink-0`}>
                                    <c.icon className={`h-4 w-4 ${c.color}`} />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400 leading-tight">{c.label}</p>
                                    <p className="text-sm font-black text-zinc-800 dark:text-white truncate">{c.value}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Monthly bar chart */}
            <Card className="border dark:border-[#243047]">
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold">Oylik referal komissiyalari (UZS)</CardTitle>
                </CardHeader>
                <CardContent>
                    <ResponsiveContainer width="100%" height={180}>
                        <BarChart data={monthly}>
                            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.4} />
                            <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip formatter={(v: number) => [`${fmt(v, 0)} UZS`, "Komissiya"]} />
                            <Bar dataKey="total_commission" fill="#10B981" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>

            {/* Top referrers table */}
            <Card className="border dark:border-[#243047]">
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold">Top 10 referral foydalanuvchilar</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    {loadingTop ? (
                        <div className="h-32 flex items-center justify-center"><Loader2 className="animate-spin text-[#3C50E0]" /></div>
                    ) : topReferrers.length === 0 ? (
                        <p className="text-sm text-zinc-400 text-center py-8">Ma'lumot yo'q</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b dark:border-[#243047] bg-zinc-50 dark:bg-[#1e2a3a]">
                                        <th className="text-left px-4 py-2.5 text-xs text-zinc-500 font-semibold">#</th>
                                        <th className="text-left px-4 py-2.5 text-xs text-zinc-500 font-semibold">Foydalanuvchi</th>
                                        <th className="text-right px-4 py-2.5 text-xs text-zinc-500 font-semibold">Jami daromad</th>
                                        <th className="text-right px-4 py-2.5 text-xs text-zinc-500 font-semibold">Sarflangan</th>
                                        <th className="text-right px-4 py-2.5 text-xs text-zinc-500 font-semibold">Balans</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {topReferrers.map((r, i) => (
                                        <tr key={r.user_id} className="border-b dark:border-[#1e2a3a] hover:bg-zinc-50 dark:hover:bg-[#1e2a3a] transition-colors">
                                            <td className="px-4 py-3 text-zinc-400 font-mono text-xs">{i + 1}</td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    {r.profiles?.avatar_url ? (
                                                        <img src={r.profiles.avatar_url} alt="" className="h-7 w-7 rounded-full object-cover" />
                                                    ) : (
                                                        <div className="h-7 w-7 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center text-[10px] font-black text-green-600">
                                                            {r.profiles?.full_name?.charAt(0) || "?"}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="text-xs font-medium text-zinc-700 dark:text-zinc-200">{r.profiles?.full_name || "Anonim"}</p>
                                                        {r.profiles?.username && <p className="text-[10px] text-zinc-400">@{r.profiles.username}</p>}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono text-xs text-green-600 font-semibold">{fmt(r.total_earned, 0)}</td>
                                            <td className="px-4 py-3 text-right font-mono text-xs text-red-500">{fmt(r.total_spent, 0)}</td>
                                            <td className="px-4 py-3 text-right font-mono text-xs text-amber-600 font-semibold">{fmt(r.pending_bonus, 0)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ExpensesAdmin() {
    return (
        <>
            <Helmet>
                <title>Harajatlar — House Admin</title>
            </Helmet>

            <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
                {/* Page Header */}
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-red-50 dark:bg-red-900/20 flex items-center justify-center">
                        <TrendingDown className="h-5 w-5 text-red-500" />
                    </div>
                    <div>
                        <h1 className="text-xl font-black text-zinc-800 dark:text-white">Harajatlar</h1>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">Platform sarflarini boshqarish va monitoring</p>
                    </div>
                </div>

                {/* Tabs */}
                <Tabs defaultValue="overview">
                    <TabsList className="grid grid-cols-4 w-full max-w-lg">
                        <TabsTrigger value="overview" className="text-xs">Umumiy</TabsTrigger>
                        <TabsTrigger value="ai" className="text-xs">AI Sarfi</TabsTrigger>
                        <TabsTrigger value="services" className="text-xs">Servislar</TabsTrigger>
                        <TabsTrigger value="referral" className="text-xs">Referal</TabsTrigger>
                    </TabsList>

                    <div className="mt-5">
                        <TabsContent value="overview"><OverviewTab /></TabsContent>
                        <TabsContent value="ai"><AiTab /></TabsContent>
                        <TabsContent value="services"><ServicesTab /></TabsContent>
                        <TabsContent value="referral"><ReferralTab /></TabsContent>
                    </div>
                </Tabs>
            </div>
        </>
    );
}
