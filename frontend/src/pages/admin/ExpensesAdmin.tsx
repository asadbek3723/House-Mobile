import { useState } from "react";
import { Helmet } from "react-helmet-async";
import {
    TrendingDown, Cpu, Server, Users, DollarSign, Activity,
    Edit2, Plus, Trash2, Save, Loader2, Calendar,
    AlertTriangle, CheckCircle2, BarChart3, X,
} from "lucide-react";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, BarChart, Bar,
    PieChart, Pie, Cell,
} from "recharts";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { expensesService, ServiceConfig } from "@/services/api/expenses";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const COLORS = ["#3C50E0", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#06B6D4"];

function fmt(n: number, decimals = 2) {
    return n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
function fmtK(n: number) {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return n.toString();
}

const inputCls = "w-full h-10 rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40 placeholder-slate-600";
const selectCls = "w-full h-10 rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40";

const SERVICE_TYPE_COLORS: Record<string, string> = {
    ai: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    hosting: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    database: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    search: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    other: "bg-white/[0.04] text-slate-400 border-white/[0.08]",
};

// ─── Overview Tab ─────────────────────────────────────────────────────────────

function OverviewTab() {
    const { data: aiToday } = useQuery({ queryKey: ["ai-today"], queryFn: () => expensesService.getAiUsageToday() });
    const { data: aiMonth } = useQuery({ queryKey: ["ai-month"], queryFn: () => expensesService.getAiUsageThisMonth() });
    const { data: monthlyServiceCost } = useQuery({ queryKey: ["monthly-service-cost"], queryFn: () => expensesService.getTotalMonthlyServiceCost() });
    const { data: referralSummary } = useQuery({ queryKey: ["referral-summary"], queryFn: () => expensesService.getReferralExpenseSummary() });
    const { data: aiMonthly = [] } = useQuery({ queryKey: ["ai-monthly-overview"], queryFn: () => expensesService.getAiUsageMonthly(6) });

    const totalMonthlyCost = (aiMonth?.total_cost_usd || 0) + (monthlyServiceCost || 0);

    const cards = [
        { label: "Bu oylik jami", value: `$${fmt(totalMonthlyCost)}`, sub: "AI + Servislar", Icon: DollarSign, color: "#EF4444" },
        { label: "AI sarfi (bu oy)", value: `$${fmt(aiMonth?.total_cost_usd || 0)}`, sub: `${fmtK(aiMonth?.total_tokens || 0)} token`, Icon: Cpu, color: "#8B5CF6" },
        { label: "Servislar (oylik)", value: `$${fmt(monthlyServiceCost || 0)}`, sub: "Aktiv servislar", Icon: Server, color: "#3B82F6" },
        { label: "Referal (kutilmoqda)", value: `${fmt(referralSummary?.total_pending || 0, 0)} UZS`, sub: `${referralSummary?.pending_payouts || 0} so'rov`, Icon: Users, color: "#F59E0B" },
    ];

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
                {cards.map(({ label, value, sub, Icon, color }) => (
                    <div key={label} className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-3.5">
                        <div className="h-8 w-8 rounded-xl flex items-center justify-center mb-2.5" style={{ backgroundColor: color + "20" }}>
                            <Icon className="h-4 w-4" style={{ color }} />
                        </div>
                        <p className="text-base font-black text-slate-100 leading-tight truncate">{value}</p>
                        <p className="text-[10px] text-slate-600 mt-0.5">{sub}</p>
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-wider mt-0.5">{label}</p>
                    </div>
                ))}
            </div>

            {/* 6-month trend */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04]">
                    <div className="flex items-center gap-2">
                        <BarChart3 className="h-4 w-4 text-[#3C50E0]" />
                        <p className="text-sm font-black text-slate-100">6 oylik AI xarajat trendi</p>
                    </div>
                </div>
                <div className="px-2 pt-4 pb-2 h-[180px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={aiMonthly}>
                            <defs>
                                <linearGradient id="costGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#3C50E0" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#3C50E0" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff06" />
                            <XAxis dataKey="month" tick={{ fill: '#475569', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fill: '#475569', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} width={36} />
                            <Tooltip formatter={(v: number) => [`$${fmt(v)}`, "Xarajat"]} contentStyle={{ backgroundColor: '#0e1829', borderColor: 'rgba(255,255,255,0.08)', borderRadius: 12, fontSize: 11 }} />
                            <Area type="monotone" dataKey="total_cost_usd" stroke="#3C50E0" strokeWidth={2} fill="url(#costGrad)" dot={false} />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Today quick stats */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-4">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-3">Bugungi AI sarfi</p>
                <div className="grid grid-cols-3 gap-3">
                    {[
                        { label: "So'rovlar", value: aiToday?.request_count || 0 },
                        { label: "Tokenlar", value: fmtK(aiToday?.total_tokens || 0) },
                        { label: "Narx (USD)", value: `$${fmt(aiToday?.total_cost_usd || 0, 4)}` },
                    ].map((s) => (
                        <div key={s.label} className="text-center">
                            <p className="text-lg font-black text-slate-100">{s.value}</p>
                            <p className="text-[10px] text-slate-500">{s.label}</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

// ─── AI Tab ───────────────────────────────────────────────────────────────────

function AiTab() {
    const { data: monthly = [], isLoading: loadingMonthly } = useQuery({ queryKey: ["ai-monthly"], queryFn: () => expensesService.getAiUsageMonthly(6) });
    const { data: topUsers = [], isLoading: loadingUsers } = useQuery({ queryKey: ["ai-top-users"], queryFn: () => expensesService.getTopAiUsers(10, 30) });
    const { data: byIntent = [] } = useQuery({ queryKey: ["ai-by-intent"], queryFn: () => expensesService.getAiUsageByIntent(30) });
    const { data: today } = useQuery({ queryKey: ["ai-today"], queryFn: () => expensesService.getAiUsageToday() });

    const intentData = byIntent.slice(0, 6).map((d, i) => ({
        name: d.intent, value: d.total_tokens, cost: d.total_cost_usd, fill: COLORS[i % COLORS.length],
    }));

    return (
        <div className="space-y-4">
            {/* Today 3-col */}
            <div className="grid grid-cols-3 gap-3">
                {[
                    { label: "So'rovlar", value: today?.request_count || 0, color: "#3B82F6" },
                    { label: "Tokenlar", value: fmtK(today?.total_tokens || 0), color: "#8B5CF6" },
                    { label: "USD", value: `$${fmt(today?.total_cost_usd || 0, 4)}`, color: "#10B981" },
                ].map((s) => (
                    <div key={s.label} className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-3 text-center">
                        <p className="text-base font-black leading-none" style={{ color: s.color }}>{s.value}</p>
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-wider mt-1">{s.label}</p>
                    </div>
                ))}
            </div>

            {/* Monthly AI cost */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04]">
                    <p className="text-sm font-black text-slate-100">Oylik AI xarajat (USD)</p>
                </div>
                {loadingMonthly ? (
                    <div className="h-40 flex items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-[#3C50E0]" />
                    </div>
                ) : (
                    <div className="px-2 pt-4 pb-2 h-[180px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={monthly}>
                                <defs>
                                    <linearGradient id="aiGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff06" />
                                <XAxis dataKey="month" tick={{ fill: '#475569', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fill: '#475569', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} width={36} />
                                <Tooltip formatter={(v: number) => [`$${fmt(v)}`, "Xarajat"]} contentStyle={{ backgroundColor: '#0e1829', borderColor: 'rgba(255,255,255,0.08)', borderRadius: 12, fontSize: 11 }} />
                                <Area type="monotone" dataKey="total_cost_usd" stroke="#8B5CF6" strokeWidth={2} fill="url(#aiGrad)" dot={false} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                )}
            </div>

            {/* Intent pie */}
            {intentData.length > 0 && (
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <p className="text-sm font-black text-slate-100">Intent bo'yicha token sarfi</p>
                    </div>
                    <div className="p-4 flex items-center gap-4">
                        <div className="h-[130px] w-[130px] shrink-0">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={intentData} dataKey="value" cx="50%" cy="50%" outerRadius={55} innerRadius={30}>
                                        {intentData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                    </Pie>
                                    <Tooltip formatter={(v: number) => [fmtK(v), "Token"]} contentStyle={{ backgroundColor: '#0e1829', borderColor: 'rgba(255,255,255,0.08)', borderRadius: 12, fontSize: 11 }} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="flex-1 space-y-1.5">
                            {intentData.map((d, i) => (
                                <div key={i} className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5">
                                        <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                                        <span className="text-[10px] font-bold text-slate-500 uppercase truncate max-w-[80px]">{d.name}</span>
                                    </div>
                                    <span className="text-[10px] font-black text-slate-300">{fmtK(d.value)}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Monthly token bar */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04]">
                    <p className="text-sm font-black text-slate-100">Oylik token sarfi</p>
                </div>
                <div className="px-2 pt-4 pb-2 h-[160px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={monthly}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff06" />
                            <XAxis dataKey="month" tick={{ fill: '#475569', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fill: '#475569', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} width={36} />
                            <Tooltip formatter={(v: number) => [fmtK(v), "Token"]} contentStyle={{ backgroundColor: '#0e1829', borderColor: 'rgba(255,255,255,0.08)', borderRadius: 12, fontSize: 11 }} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                            <Bar dataKey="total_tokens" fill="#3C50E0" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Top users list */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04]">
                    <p className="text-sm font-black text-slate-100">Top 10 AI foydalanuvchilari (30 kun)</p>
                </div>
                {loadingUsers ? (
                    <div className="h-32 flex items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-[#3C50E0]" />
                    </div>
                ) : topUsers.length === 0 ? (
                    <div className="py-12 text-center">
                        <p className="text-slate-600 text-sm font-bold">Ma'lumot yo'q</p>
                    </div>
                ) : (
                    <div className="divide-y divide-white/[0.04]">
                        {topUsers.map((u, i) => (
                            <div key={u.user_id} className="flex items-center gap-3 px-4 py-3">
                                <span className={cn(
                                    "h-6 w-6 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0",
                                    i === 0 ? "bg-amber-500/20 text-amber-400" :
                                    i === 1 ? "bg-slate-400/10 text-slate-400" :
                                    i === 2 ? "bg-orange-500/10 text-orange-400" :
                                    "bg-white/[0.04] text-slate-600"
                                )}>{i + 1}</span>
                                <div className="h-7 w-7 rounded-full bg-[#3C50E0]/10 border border-[#3C50E0]/20 flex items-center justify-center shrink-0 overflow-hidden">
                                    {u.avatar_url
                                        ? <img src={u.avatar_url} alt="" className="h-full w-full object-cover" />
                                        : <span className="text-[9px] font-black text-[#3C50E0]">{u.full_name?.charAt(0) || "?"}</span>
                                    }
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-black text-slate-200 truncate">{u.full_name || "Anonim"}</p>
                                    <p className="text-[10px] text-slate-600">{u.request_count} ta so'rov • {fmtK(u.total_tokens)} token</p>
                                </div>
                                <span className="text-xs font-black text-red-400 shrink-0">${fmt(u.total_cost_usd, 4)}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

// ─── Services Tab ─────────────────────────────────────────────────────────────

const EMPTY_CONFIG: Omit<ServiceConfig, "id" | "updated_at"> = {
    service_name: "", service_type: "other", monthly_cost_usd: null,
    last_paid_at: null, last_paid_amount_usd: null, balance_remaining: null,
    balance_currency: "USD", expiry_date: null, notes: null, is_active: true,
};

type ServiceFormData = Omit<ServiceConfig, "id" | "updated_at">;

function ServiceFormFields({ form, setForm }: { form: Partial<ServiceFormData>; setForm: (fn: (p: any) => any) => void }) {
    return (
        <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
                <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Nomi</label>
                    <input value={(form as any).service_name || ""} onChange={e => setForm(p => ({ ...p, service_name: e.target.value }))} placeholder="OpenAI" className={inputCls} />
                </div>
                <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Turi</label>
                    <select value={(form as any).service_type || "other"} onChange={e => setForm(p => ({ ...p, service_type: e.target.value }))} className={selectCls}>
                        {["ai", "hosting", "database", "search", "other"].map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
                <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Oylik narx (USD)</label>
                    <input type="number" value={(form as any).monthly_cost_usd ?? ""} onChange={e => setForm(p => ({ ...p, monthly_cost_usd: e.target.value ? +e.target.value : null }))} className={inputCls} />
                </div>
                <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Ohirgi to'lov (USD)</label>
                    <input type="number" value={(form as any).last_paid_amount_usd ?? ""} onChange={e => setForm(p => ({ ...p, last_paid_amount_usd: e.target.value ? +e.target.value : null }))} className={inputCls} />
                </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
                <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">To'lov sanasi</label>
                    <input type="date" value={(form as any).last_paid_at?.slice(0, 10) || ""} onChange={e => setForm(p => ({ ...p, last_paid_at: e.target.value || null }))} className={inputCls} />
                </div>
                <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Tugash sanasi</label>
                    <input type="date" value={(form as any).expiry_date?.slice(0, 10) || ""} onChange={e => setForm(p => ({ ...p, expiry_date: e.target.value || null }))} className={inputCls} />
                </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
                <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Qolgan balans</label>
                    <input type="number" value={(form as any).balance_remaining ?? ""} onChange={e => setForm(p => ({ ...p, balance_remaining: e.target.value ? +e.target.value : null }))} className={inputCls} />
                </div>
                <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Valyuta</label>
                    <input value={(form as any).balance_currency || "USD"} onChange={e => setForm(p => ({ ...p, balance_currency: e.target.value }))} className={inputCls} />
                </div>
            </div>
            <div>
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Izoh</label>
                <textarea value={(form as any).notes || ""} onChange={e => setForm(p => ({ ...p, notes: e.target.value || null }))} rows={2} className="w-full rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40 placeholder-slate-600 resize-none" />
            </div>
        </div>
    );
}

function ServicesTab() {
    const qc = useQueryClient();
    const [editingConfig, setEditingConfig] = useState<ServiceConfig | null>(null);
    const [addingNew, setAddingNew] = useState(false);
    const [newConfig, setNewConfig] = useState<ServiceFormData>(EMPTY_CONFIG);
    const [editForm, setEditForm] = useState<Partial<ServiceConfig>>({});

    const { data: configs = [], isLoading } = useQuery({ queryKey: ["service-configs"], queryFn: () => expensesService.getServiceConfigs() });
    const { data: totalMonthly } = useQuery({ queryKey: ["monthly-service-cost"], queryFn: () => expensesService.getTotalMonthlyServiceCost() });

    const updateMutation = useMutation({
        mutationFn: ({ id, updates }: { id: string; updates: Partial<ServiceConfig> }) => expensesService.updateServiceConfig(id, updates),
        onSuccess: () => { qc.invalidateQueries({ queryKey: ["service-configs"] }); qc.invalidateQueries({ queryKey: ["monthly-service-cost"] }); setEditingConfig(null); toast.success("Saqlandi"); },
        onError: () => toast.error("Xatolik yuz berdi"),
    });
    const addMutation = useMutation({
        mutationFn: (data: ServiceFormData) => expensesService.addServiceConfig(data),
        onSuccess: () => { qc.invalidateQueries({ queryKey: ["service-configs"] }); qc.invalidateQueries({ queryKey: ["monthly-service-cost"] }); setAddingNew(false); setNewConfig(EMPTY_CONFIG); toast.success("Qo'shildi"); },
        onError: () => toast.error("Xatolik yuz berdi"),
    });
    const deleteMutation = useMutation({
        mutationFn: (id: string) => expensesService.deleteServiceConfig(id),
        onSuccess: () => { qc.invalidateQueries({ queryKey: ["service-configs"] }); qc.invalidateQueries({ queryKey: ["monthly-service-cost"] }); toast.success("O'chirildi"); },
        onError: () => toast.error("Xatolik yuz berdi"),
    });

    function openEdit(cfg: ServiceConfig) {
        setEditingConfig(cfg);
        setEditForm({ service_name: cfg.service_name, service_type: cfg.service_type, monthly_cost_usd: cfg.monthly_cost_usd, last_paid_at: cfg.last_paid_at, last_paid_amount_usd: cfg.last_paid_amount_usd, balance_remaining: cfg.balance_remaining, balance_currency: cfg.balance_currency, expiry_date: cfg.expiry_date, notes: cfg.notes, is_active: cfg.is_active });
    }
    function expiryStatus(expiry: string | null) {
        if (!expiry) return null;
        const days = Math.ceil((new Date(expiry).getTime() - Date.now()) / 86400000);
        if (days < 0) return { label: "Muddati o'tgan", cls: "text-red-400", Icon: AlertTriangle };
        if (days <= 14) return { label: `${days} kun qoldi`, cls: "text-amber-400", Icon: AlertTriangle };
        return { label: `${days} kun`, cls: "text-emerald-400", Icon: CheckCircle2 };
    }

    if (isLoading) return <div className="h-48 flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-[#3C50E0]" /></div>;

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <p className="text-sm text-slate-500">
                    Jami oylik: <span className="font-black text-slate-100">${fmt(totalMonthly || 0)}</span>
                </p>
                <button
                    onClick={() => setAddingNew(true)}
                    className="h-9 px-4 rounded-xl bg-[#3C50E0] text-white text-xs font-black flex items-center gap-1.5"
                >
                    <Plus className="h-3.5 w-3.5" /> Yangi xizmat
                </button>
            </div>

            <div className="space-y-3">
                {configs.map((cfg) => {
                    const expiry = expiryStatus(cfg.expiry_date);
                    const balancePct = cfg.balance_remaining && cfg.last_paid_amount_usd
                        ? Math.min(100, (cfg.balance_remaining / cfg.last_paid_amount_usd) * 100) : null;
                    return (
                        <div key={cfg.id} className={cn("bg-[#0e1829] rounded-2xl border border-white/[0.08] p-4", !cfg.is_active && "opacity-60")}>
                            <div className="flex items-start gap-3">
                                <div className="h-9 w-9 rounded-xl bg-white/[0.04] flex items-center justify-center shrink-0">
                                    <Server className="h-4 w-4 text-slate-500" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap mb-1">
                                        <span className="text-sm font-black text-slate-100">{cfg.service_name}</span>
                                        <span className={cn("text-[9px] font-black px-1.5 py-0.5 rounded-md border", SERVICE_TYPE_COLORS[cfg.service_type] || SERVICE_TYPE_COLORS.other)}>
                                            {cfg.service_type}
                                        </span>
                                        {!cfg.is_active && (
                                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-white/[0.04] text-slate-600 border border-white/[0.06]">to'xtatilgan</span>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-500">
                                        {cfg.monthly_cost_usd != null && <span>Oylik: <strong className="text-slate-300">${fmt(cfg.monthly_cost_usd)}</strong></span>}
                                        {cfg.last_paid_at && <span>To'lov: <strong className="text-slate-300">{cfg.last_paid_at.slice(0, 10)}</strong></span>}
                                        {expiry && (
                                            <span className={cn("flex items-center gap-0.5", expiry.cls)}>
                                                <expiry.Icon className="h-3 w-3" /> {expiry.label}
                                            </span>
                                        )}
                                    </div>
                                    {balancePct !== null && (
                                        <div className="mt-2">
                                            <div className="flex justify-between text-[9px] text-slate-600 mb-0.5">
                                                <span>Balans: ${fmt(cfg.balance_remaining || 0)} {cfg.balance_currency}</span>
                                                <span>{balancePct.toFixed(0)}%</span>
                                            </div>
                                            <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                                                <div className={cn("h-full rounded-full", balancePct < 20 ? "bg-red-500" : balancePct < 50 ? "bg-amber-500" : "bg-emerald-500")} style={{ width: `${balancePct}%` }} />
                                            </div>
                                        </div>
                                    )}
                                    {cfg.notes && <p className="mt-1.5 text-[10px] text-slate-600 italic">{cfg.notes}</p>}
                                </div>
                                <div className="flex gap-1 shrink-0">
                                    <button onClick={() => openEdit(cfg)} className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-300 hover:bg-white/[0.06] transition-all">
                                        <Edit2 className="h-3.5 w-3.5" />
                                    </button>
                                    <button onClick={() => { if (confirm(`"${cfg.service_name}"ni o'chirishni tasdiqlang`)) deleteMutation.mutate(cfg.id); }} className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-all">
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Edit bottom sheet */}
            {editingConfig && (
                <div className="fixed inset-0 z-50 flex items-end" onClick={() => setEditingConfig(null)}>
                    <div className="absolute inset-0 bg-black/60" />
                    <div className="relative w-full bg-[#0e1829] rounded-t-3xl p-5 max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-4">
                            <p className="text-base font-black text-slate-100">Xizmatni tahrirlash</p>
                            <button onClick={() => setEditingConfig(null)} className="h-8 w-8 rounded-xl bg-white/[0.06] flex items-center justify-center"><X className="h-4 w-4 text-slate-400" /></button>
                        </div>
                        <ServiceFormFields form={editForm} setForm={setEditForm} />
                        <div className="flex gap-3 mt-4">
                            <button onClick={() => setEditingConfig(null)} className="flex-1 h-11 rounded-2xl border border-white/[0.08] text-slate-400 text-sm font-black">Bekor</button>
                            <button onClick={() => updateMutation.mutate({ id: editingConfig.id, updates: editForm })} disabled={updateMutation.isPending} className="flex-1 h-11 rounded-2xl bg-[#3C50E0] text-white text-sm font-black flex items-center justify-center gap-2 disabled:opacity-50">
                                {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Saqlash
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Add new bottom sheet */}
            {addingNew && (
                <div className="fixed inset-0 z-50 flex items-end" onClick={() => setAddingNew(false)}>
                    <div className="absolute inset-0 bg-black/60" />
                    <div className="relative w-full bg-[#0e1829] rounded-t-3xl p-5 max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-4">
                            <p className="text-base font-black text-slate-100">Yangi xizmat qo'shish</p>
                            <button onClick={() => setAddingNew(false)} className="h-8 w-8 rounded-xl bg-white/[0.06] flex items-center justify-center"><X className="h-4 w-4 text-slate-400" /></button>
                        </div>
                        <ServiceFormFields form={newConfig} setForm={setNewConfig} />
                        <div className="flex gap-3 mt-4">
                            <button onClick={() => setAddingNew(false)} className="flex-1 h-11 rounded-2xl border border-white/[0.08] text-slate-400 text-sm font-black">Bekor</button>
                            <button onClick={() => addMutation.mutate(newConfig)} disabled={addMutation.isPending || !newConfig.service_name} className="flex-1 h-11 rounded-2xl bg-[#3C50E0] text-white text-sm font-black flex items-center justify-center gap-2 disabled:opacity-50">
                                {addMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Qo'shish
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// ─── Referral Tab ─────────────────────────────────────────────────────────────

function ReferralTab() {
    const { data: summary } = useQuery({ queryKey: ["referral-summary"], queryFn: () => expensesService.getReferralExpenseSummary() });
    const { data: topReferrers = [], isLoading: loadingTop } = useQuery({ queryKey: ["top-referrers"], queryFn: () => expensesService.getTopReferrers(10) });
    const { data: monthly = [] } = useQuery({ queryKey: ["referral-monthly"], queryFn: () => expensesService.getReferralMonthly(6) });

    const cards = [
        { label: "Jami mining", value: `${fmt(summary?.total_earned || 0, 0)} UZS`, Icon: TrendingDown, color: "#10B981" },
        { label: "To'lab berilgan", value: `${fmt(summary?.paid_payouts || 0, 0)} UZS`, Icon: CheckCircle2, color: "#3B82F6" },
        { label: "Kutilayotgan", value: `${fmt(summary?.pending_payouts || 0, 0)} UZS`, Icon: Calendar, color: "#F59E0B" },
        { label: "Jami taklif", value: `${summary?.total_referrals || 0} kishi`, Icon: Users, color: "#8B5CF6" },
        { label: "Faol referallar", value: `${summary?.active_referrals || 0} ta`, Icon: Activity, color: "#06B6D4" },
        { label: "So'rov (pending)", value: `${summary?.pending_payouts || 0} ta`, Icon: AlertTriangle, color: "#EF4444" },
    ];

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
                {cards.map(({ label, value, Icon, color }) => (
                    <div key={label} className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-3 flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: color + "20" }}>
                            <Icon className="h-4 w-4" style={{ color }} />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[10px] text-slate-500 leading-tight">{label}</p>
                            <p className="text-sm font-black text-slate-100 truncate">{value}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Monthly bar chart */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04]">
                    <p className="text-sm font-black text-slate-100">Oylik referal komissiyalari (UZS)</p>
                </div>
                <div className="px-2 pt-4 pb-2 h-[160px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={monthly}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff06" />
                            <XAxis dataKey="month" tick={{ fill: '#475569', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fill: '#475569', fontSize: 9, fontWeight: 700 }} axisLine={false} tickLine={false} width={36} />
                            <Tooltip formatter={(v: number) => [`${fmt(v, 0)} UZS`, "Komissiya"]} contentStyle={{ backgroundColor: '#0e1829', borderColor: 'rgba(255,255,255,0.08)', borderRadius: 12, fontSize: 11 }} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                            <Bar dataKey="total_commission" fill="#10B981" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Top referrers list */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04]">
                    <p className="text-sm font-black text-slate-100">Top 10 referral foydalanuvchilar</p>
                </div>
                {loadingTop ? (
                    <div className="h-32 flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-[#3C50E0]" /></div>
                ) : topReferrers.length === 0 ? (
                    <div className="py-12 text-center"><p className="text-slate-600 text-sm font-bold">Ma'lumot yo'q</p></div>
                ) : (
                    <div className="divide-y divide-white/[0.04]">
                        {topReferrers.map((r, i) => (
                            <div key={r.user_id} className="flex items-center gap-3 px-4 py-3">
                                <span className={cn(
                                    "h-6 w-6 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0",
                                    i === 0 ? "bg-amber-500/20 text-amber-400" :
                                    i === 1 ? "bg-slate-400/10 text-slate-400" :
                                    i === 2 ? "bg-orange-500/10 text-orange-400" :
                                    "bg-white/[0.04] text-slate-600"
                                )}>{i + 1}</span>
                                <div className="h-7 w-7 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0 overflow-hidden">
                                    {r.profiles?.avatar_url
                                        ? <img src={r.profiles.avatar_url} alt="" className="h-full w-full object-cover" />
                                        : <span className="text-[9px] font-black text-emerald-400">{r.profiles?.full_name?.charAt(0) || "?"}</span>
                                    }
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-black text-slate-200 truncate">{r.profiles?.full_name || "Anonim"}</p>
                                    {r.profiles?.username && <p className="text-[10px] text-slate-600">@{r.profiles.username}</p>}
                                </div>
                                <div className="text-right shrink-0">
                                    <p className="text-xs font-black text-emerald-400">{fmt(r.total_earned, 0)}</p>
                                    <p className="text-[9px] text-slate-600">balans: {fmt(r.pending_bonus, 0)}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const TABS = [
    { id: 'overview', label: 'Umumiy' },
    { id: 'ai', label: 'AI Sarfi' },
    { id: 'services', label: 'Servislar' },
    { id: 'referral', label: 'Referal' },
];

export default function ExpensesAdmin() {
    const [activeTab, setActiveTab] = useState('overview');

    return (
        <>
            <Helmet><title>Harajatlar — House Admin</title></Helmet>
            <div className="space-y-4 pb-6">
                {/* Header */}
                <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                    <div className="flex items-center gap-2 mb-0.5">
                        <TrendingDown className="h-5 w-5 text-red-400" strokeWidth={2} />
                        <h1 className="text-xl font-black text-slate-100 tracking-tight">Harajatlar</h1>
                    </div>
                    <p className="text-slate-500 text-xs">Platform sarflarini boshqarish va monitoring</p>
                </div>

                {/* Tab pills */}
                <div className="flex overflow-x-auto scrollbar-none gap-2 pb-0.5">
                    {TABS.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={cn(
                                "shrink-0 h-9 px-4 rounded-xl text-xs font-black border transition-all",
                                activeTab === tab.id
                                    ? "bg-[#3C50E0] text-white border-[#3C50E0]"
                                    : "bg-[#0e1829] text-slate-500 border-white/[0.06]"
                            )}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {activeTab === 'overview' && <OverviewTab />}
                {activeTab === 'ai' && <AiTab />}
                {activeTab === 'services' && <ServicesTab />}
                {activeTab === 'referral' && <ReferralTab />}
            </div>
        </>
    );
}
