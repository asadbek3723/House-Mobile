import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import {
    Settings, Users, Megaphone, CreditCard, BarChart3,
    Loader2, Save, CheckCircle2, XCircle, Clock,
    DollarSign, Eye, TrendingUp, Pause, Play,
    RefreshCw, Zap, X, Film, ChevronDown,
} from "lucide-react";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer,
} from "recharts";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────

interface PlatformSettings {
    post_ad_cpv_rate: number;
    post_ad_platform_fee_pct: number;
    post_ad_min_views: number;
    post_ad_is_active: boolean;
    reel_boost_cpv_rate: number;
    reel_boost_platform_fee_pct: number;
    reel_boost_min_views: number;
    reel_boost_is_active: boolean;
}

interface BloggerRow {
    id: string;
    full_name: string;
    avatar_url: string | null;
    username: string | null;
    total_earnings: number;
    monthly_earnings: number;
    is_monetization_enabled: boolean;
    status: "pending" | "approved" | "rejected";
}

interface Campaign {
    id: string;
    seller_id: string;
    seller_name: string;
    product_title: string | null;
    campaign_type: "post_ad" | "reel_boost";
    title: string;
    total_views: number;
    remaining_views: number;
    total_cost: number;
    status: string;
    created_at: string;
}

interface PayoutRequest {
    id: string;
    blogger_id: string;
    blogger_name: string;
    amount: number;
    payment_method: string;
    payment_account: string;
    status: "pending" | "paid" | "rejected";
    created_at: string;
    admin_note: string | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
    return (
        <button
            onClick={() => onChange(!checked)}
            className={cn(
                "relative h-6 w-11 rounded-full transition-colors shrink-0",
                checked ? "bg-[#3C50E0]" : "bg-white/[0.10]"
            )}
        >
            <span className={cn(
                "absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform shadow-sm",
                checked ? "translate-x-5" : "translate-x-0"
            )} />
        </button>
    );
}

function fmtNum(v: number) {
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
    if (v >= 1_000) return `${(v / 1_000).toFixed(0)}K`;
    return v.toLocaleString("uz-UZ");
}

// ─── Tab definitions ──────────────────────────────────────────────────────────

const TABS = [
    { key: "settings", label: "Sozlamalar", Icon: Settings },
    { key: "bloggers", label: "Bloggerlar", Icon: Users },
    { key: "campaigns", label: "Kampaniyalar", Icon: Megaphone },
    { key: "payouts", label: "Payout", Icon: CreditCard },
    { key: "analytics", label: "Analytics", Icon: BarChart3 },
] as const;
type TabKey = typeof TABS[number]["key"];

// ─── Main Component ───────────────────────────────────────────────────────────

export default function MonetizationAdmin() {
    const [activeTab, setActiveTab] = useState<TabKey>("settings");

    return (
        <div className="space-y-4 pb-6">
            <Helmet><title>Monetizatsiya | Admin Panel</title></Helmet>

            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-center gap-2 mb-0.5">
                    <Zap className="h-5 w-5 text-violet-400" strokeWidth={2} />
                    <h1 className="text-xl font-black text-slate-100 tracking-tight">Monetizatsiya Boshqaruvi</h1>
                </div>
                <p className="text-slate-500 text-xs">Platform monetizatsiya tizimini to'liq nazorat qiling</p>
            </div>

            {/* Tab bar */}
            <div className="overflow-x-auto scrollbar-none -mx-0">
                <div className="flex gap-2 px-0 min-w-max">
                    {TABS.map(({ key, label, Icon }) => (
                        <button
                            key={key}
                            onClick={() => setActiveTab(key)}
                            className={cn(
                                "flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-black whitespace-nowrap transition-all border",
                                activeTab === key
                                    ? "bg-violet-500/20 text-violet-300 border-violet-500/30"
                                    : "bg-[#0e1829] text-slate-500 border-white/[0.06] hover:text-slate-300"
                            )}
                        >
                            <Icon className="h-3.5 w-3.5" />
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Tab Content */}
            {activeTab === "settings" && <SettingsTab />}
            {activeTab === "bloggers" && <BloggersTab />}
            {activeTab === "campaigns" && <CampaignsTab />}
            {activeTab === "payouts" && <PayoutsTab />}
            {activeTab === "analytics" && <AnalyticsTab />}
        </div>
    );
}

// ─── Tab 1: Platform Settings ────────────────────────────────────────────────

function SettingsTab() {
    const [settings, setSettings] = useState<PlatformSettings>({
        post_ad_cpv_rate: 10,
        post_ad_platform_fee_pct: 15,
        post_ad_min_views: 500,
        post_ad_is_active: true,
        reel_boost_cpv_rate: 8,
        reel_boost_platform_fee_pct: 20,
        reel_boost_min_views: 1000,
        reel_boost_is_active: true,
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        supabase
            .from("monetization_platform_settings")
            .select("*")
            .eq("id", 1)
            .single()
            .then(({ data }) => { if (data) setSettings(data); })
            .finally(() => setLoading(false));
    }, []);

    const handleSave = async () => {
        setSaving(true);
        const { error } = await supabase
            .from("monetization_platform_settings")
            .update({ ...settings, updated_at: new Date().toISOString() })
            .eq("id", 1);
        if (error) toast.error("Saqlashda xatolik");
        else toast.success("Sozlamalar saqlandi");
        setSaving(false);
    };

    if (loading) return <LoadingState />;

    const inputCls = "w-full h-11 rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 focus:outline-none focus:ring-1 focus:ring-violet-500/40 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

    return (
        <div className="space-y-4">
            {/* Post Ads Card */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-4 border-b border-white/[0.04]">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <p className="text-sm font-black text-slate-100">Post Reklama (Post Ads)</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Blogger postlarida sellerlar uchun reklama tizimi</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <span className={cn("text-[10px] font-black", settings.post_ad_is_active ? "text-emerald-400" : "text-slate-600")}>
                                {settings.post_ad_is_active ? "Yoqilgan" : "O'chirilgan"}
                            </span>
                            <Toggle checked={settings.post_ad_is_active} onChange={v => setSettings(s => ({ ...s, post_ad_is_active: v }))} />
                        </div>
                    </div>
                </div>
                <div className="p-4 grid grid-cols-1 gap-3">
                    <div>
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">CPV narxi (UZS/ko'rish)</label>
                        <input
                            type="number"
                            className={inputCls}
                            value={settings.post_ad_cpv_rate}
                            onChange={e => setSettings(s => ({ ...s, post_ad_cpv_rate: Number(e.target.value) }))}
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Komissiya (%)</label>
                            <input
                                type="number"
                                className={inputCls}
                                value={settings.post_ad_platform_fee_pct}
                                onChange={e => setSettings(s => ({ ...s, post_ad_platform_fee_pct: Number(e.target.value) }))}
                            />
                        </div>
                        <div>
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Min ko'rish</label>
                            <input
                                type="number"
                                className={inputCls}
                                value={settings.post_ad_min_views}
                                onChange={e => setSettings(s => ({ ...s, post_ad_min_views: Number(e.target.value) }))}
                            />
                        </div>
                    </div>
                    {/* Preview */}
                    <div className="bg-violet-500/[0.06] rounded-xl p-3 border border-violet-500/10">
                        <p className="text-[10px] font-black text-violet-400/70 uppercase tracking-wider mb-1.5">Misol: 10,000 ko'rish</p>
                        <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-500">Blogger oladi</span>
                            <span className="text-xs font-black text-emerald-400">{(settings.post_ad_cpv_rate * 10000).toLocaleString()} UZS</span>
                        </div>
                        <div className="flex items-center justify-between mt-1">
                            <span className="text-xs text-slate-500">Seller to'laydi</span>
                            <span className="text-xs font-black text-slate-300">{(settings.post_ad_cpv_rate * 10000 * (1 + settings.post_ad_platform_fee_pct / 100)).toLocaleString()} UZS</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Reel Boost Card */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-4 border-b border-white/[0.04]">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <p className="text-sm font-black text-slate-100">Reel Boost</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Seller yoki user reellarini target orqali reklamalash</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <span className={cn("text-[10px] font-black", settings.reel_boost_is_active ? "text-emerald-400" : "text-slate-600")}>
                                {settings.reel_boost_is_active ? "Yoqilgan" : "O'chirilgan"}
                            </span>
                            <Toggle checked={settings.reel_boost_is_active} onChange={v => setSettings(s => ({ ...s, reel_boost_is_active: v }))} />
                        </div>
                    </div>
                </div>
                <div className="p-4 grid grid-cols-1 gap-3">
                    <div>
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">CPV narxi (UZS/ko'rish)</label>
                        <input
                            type="number"
                            className={inputCls}
                            value={settings.reel_boost_cpv_rate}
                            onChange={e => setSettings(s => ({ ...s, reel_boost_cpv_rate: Number(e.target.value) }))}
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Komissiya (%)</label>
                            <input
                                type="number"
                                className={inputCls}
                                value={settings.reel_boost_platform_fee_pct}
                                onChange={e => setSettings(s => ({ ...s, reel_boost_platform_fee_pct: Number(e.target.value) }))}
                            />
                        </div>
                        <div>
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Min ko'rish</label>
                            <input
                                type="number"
                                className={inputCls}
                                value={settings.reel_boost_min_views}
                                onChange={e => setSettings(s => ({ ...s, reel_boost_min_views: Number(e.target.value) }))}
                            />
                        </div>
                    </div>
                    {/* Preview */}
                    <div className="bg-blue-500/[0.06] rounded-xl p-3 border border-blue-500/10">
                        <p className="text-[10px] font-black text-blue-400/70 uppercase tracking-wider mb-1.5">Misol: 10,000 ko'rish</p>
                        <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-500">Platforma oladi</span>
                            <span className="text-xs font-black text-blue-400">{(settings.reel_boost_cpv_rate * 10000 * settings.reel_boost_platform_fee_pct / 100).toLocaleString()} UZS</span>
                        </div>
                        <div className="flex items-center justify-between mt-1">
                            <span className="text-xs text-slate-500">Seller to'laydi</span>
                            <span className="text-xs font-black text-slate-300">{(settings.reel_boost_cpv_rate * 10000 * (1 + settings.reel_boost_platform_fee_pct / 100)).toLocaleString()} UZS</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Save */}
            <button
                onClick={handleSave}
                disabled={saving}
                className="w-full h-12 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 text-white text-sm font-black flex items-center justify-center gap-2 disabled:opacity-50 transition-opacity"
            >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Sozlamalarni saqlash
            </button>
        </div>
    );
}

// ─── Tab 2: Bloggers Control ──────────────────────────────────────────────────

const BLOGGER_FILTERS = [
    { key: "all", label: "Hammasi" },
    { key: "pending", label: "Kutilmoqda" },
    { key: "approved", label: "Tasdiqlangan" },
    { key: "rejected", label: "Rad etilgan" },
] as const;
type BloggerFilter = typeof BLOGGER_FILTERS[number]["key"];

function BloggersTab() {
    const [bloggers, setBloggers] = useState<BloggerRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<BloggerFilter>("all");

    const fetchBloggers = async () => {
        setLoading(true);
        const { data } = await supabase
            .from("blogger_monetization_applications")
            .select(`
                id, status, is_monetization_enabled, blogger_id,
                profiles!blogger_id (full_name, avatar_url, username)
            `)
            .order("created_at", { ascending: false });

        if (!data) { setLoading(false); return; }

        const rows: BloggerRow[] = await Promise.all(
            data.map(async (row: any) => {
                const { data: earnings } = await supabase
                    .from("blogger_earnings")
                    .select("amount, created_at")
                    .eq("blogger_id", row.blogger_id);

                const total = (earnings || []).reduce((s: number, e: any) => s + e.amount, 0);
                const monthStart = new Date(); monthStart.setDate(1);
                const monthly = (earnings || [])
                    .filter((e: any) => new Date(e.created_at) >= monthStart)
                    .reduce((s: number, e: any) => s + e.amount, 0);

                return {
                    id: row.blogger_id,
                    full_name: row.profiles?.full_name || "Noma'lum",
                    avatar_url: row.profiles?.avatar_url || null,
                    username: row.profiles?.username || null,
                    total_earnings: total,
                    monthly_earnings: monthly,
                    is_monetization_enabled: row.is_monetization_enabled,
                    status: row.status,
                };
            })
        );
        setBloggers(rows);
        setLoading(false);
    };

    useEffect(() => { fetchBloggers(); }, []);

    const handleToggle = async (bloggerId: string, enabled: boolean) => {
        const { error } = await supabase
            .from("blogger_monetization_applications")
            .update({ is_monetization_enabled: enabled })
            .eq("blogger_id", bloggerId);
        if (error) { toast.error("Xatolik yuz berdi"); return; }
        setBloggers(prev => prev.map(b => b.id === bloggerId ? { ...b, is_monetization_enabled: enabled } : b));
        toast.success(enabled ? "Monetizatsiya yoqildi" : "Monetizatsiya o'chirildi");
    };

    const handleStatus = async (bloggerId: string, status: "approved" | "rejected", note?: string) => {
        const { error } = await supabase
            .from("blogger_monetization_applications")
            .update({ status, admin_note: note || null })
            .eq("blogger_id", bloggerId);
        if (error) { toast.error("Xatolik yuz berdi"); return; }
        if (status === "approved") {
            await supabase.from("profiles").update({ role: "blogger" }).eq("id", bloggerId);
        }
        fetchBloggers();
        toast.success(status === "approved" ? "Ariza tasdiqlandi" : "Ariza rad etildi");
    };

    const counts: Record<string, number> = {
        all: bloggers.length,
        pending: bloggers.filter(b => b.status === "pending").length,
        approved: bloggers.filter(b => b.status === "approved").length,
        rejected: bloggers.filter(b => b.status === "rejected").length,
    };

    const filtered = bloggers.filter(b => filter === "all" || b.status === filter);

    if (loading) return <LoadingState />;

    return (
        <div className="space-y-4">
            {/* Filter tabs */}
            <div className="overflow-x-auto scrollbar-none">
                <div className="flex gap-2 min-w-max">
                    {BLOGGER_FILTERS.map(({ key, label }) => (
                        <button
                            key={key}
                            onClick={() => setFilter(key)}
                            className={cn(
                                "relative h-9 px-3.5 rounded-xl text-xs font-black whitespace-nowrap transition-all border",
                                filter === key
                                    ? "bg-violet-500/20 text-violet-300 border-violet-500/30"
                                    : "bg-[#0e1829] text-slate-500 border-white/[0.06]"
                            )}
                        >
                            {label}
                            {key === "pending" && counts.pending > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 h-4 min-w-[16px] px-1 rounded-full bg-amber-500 text-[9px] font-black text-white flex items-center justify-center">
                                    {counts.pending}
                                </span>
                            )}
                            {key !== "pending" && (
                                <span className="ml-1.5 text-slate-600">{counts[key]}</span>
                            )}
                        </button>
                    ))}
                </div>
            </div>

            {filtered.length === 0 ? (
                <div className="flex flex-col items-center py-16 gap-3 bg-[#0e1829] rounded-2xl border border-white/[0.06]">
                    <div className="h-14 w-14 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                        <Users className="h-7 w-7 text-slate-700" />
                    </div>
                    <p className="text-slate-600 font-bold text-sm">Blogger topilmadi</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {filtered.map(b => (
                        <BloggerCard key={b.id} blogger={b} onToggle={handleToggle} onStatus={handleStatus} />
                    ))}
                </div>
            )}
        </div>
    );
}

function BloggerCard({ blogger, onToggle, onStatus }: {
    blogger: BloggerRow;
    onToggle: (id: string, v: boolean) => void;
    onStatus: (id: string, s: "approved" | "rejected", note?: string) => void;
}) {
    const [rejectOpen, setRejectOpen] = useState(false);
    const [rejectNote, setRejectNote] = useState("");

    const STATUS = {
        approved: { label: "Tasdiqlangan", cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
        pending: { label: "Kutilmoqda", cls: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
        rejected: { label: "Rad etilgan", cls: "bg-red-500/10 text-red-400 border-red-500/20" },
    };
    const st = STATUS[blogger.status];

    return (
        <>
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-4">
                {/* Top row */}
                <div className="flex items-center gap-3 mb-3">
                    <div className="h-10 w-10 rounded-full bg-violet-500/10 border border-violet-500/20 overflow-hidden shrink-0 flex items-center justify-center">
                        {blogger.avatar_url ? (
                            <img src={blogger.avatar_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                            <span className="text-sm font-black text-violet-400">{blogger.full_name.charAt(0)}</span>
                        )}
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-black text-slate-100 truncate">{blogger.full_name}</p>
                            <span className={cn("text-[10px] font-black px-2 py-0.5 rounded-lg border", st.cls)}>
                                {st.label}
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">@{blogger.username || "—"}</p>
                    </div>
                </div>

                {/* Earnings row */}
                <div className="grid grid-cols-2 gap-2 mb-3">
                    <div className="bg-white/[0.03] rounded-xl px-3 py-2 border border-white/[0.04]">
                        <p className="text-[10px] text-slate-600 font-bold mb-0.5">Bu oy</p>
                        <p className="text-sm font-black text-emerald-400">{fmtNum(blogger.monthly_earnings)} UZS</p>
                    </div>
                    <div className="bg-white/[0.03] rounded-xl px-3 py-2 border border-white/[0.04]">
                        <p className="text-[10px] text-slate-600 font-bold mb-0.5">Jami</p>
                        <p className="text-sm font-black text-slate-200">{fmtNum(blogger.total_earnings)} UZS</p>
                    </div>
                </div>

                {/* Actions */}
                {blogger.status === "approved" && (
                    <div className="flex items-center justify-between bg-white/[0.02] rounded-xl px-3 py-2.5 border border-white/[0.04]">
                        <span className="text-xs font-black text-slate-500">Monetizatsiya</span>
                        <Toggle checked={blogger.is_monetization_enabled} onChange={v => onToggle(blogger.id, v)} />
                    </div>
                )}

                {blogger.status === "pending" && (
                    <div className="flex gap-2">
                        <button
                            onClick={() => onStatus(blogger.id, "approved")}
                            className="flex-1 h-9 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-400 text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
                        >
                            <CheckCircle2 className="h-3.5 w-3.5" />Tasdiqlash
                        </button>
                        <button
                            onClick={() => setRejectOpen(true)}
                            className="flex-1 h-9 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
                        >
                            <XCircle className="h-3.5 w-3.5" />Rad etish
                        </button>
                    </div>
                )}
            </div>

            {/* Reject Dialog */}
            {rejectOpen && (
                <div className="fixed inset-0 z-50 flex items-end justify-center" onClick={() => setRejectOpen(false)}>
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
                    <div
                        className="relative w-full max-w-lg bg-[#0e1829] rounded-t-3xl border border-white/[0.08] p-5 pb-8"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <p className="text-base font-black text-slate-100">Arizani rad etish</p>
                                <p className="text-xs text-slate-500 mt-0.5">Rad etish sababini kiriting (ixtiyoriy)</p>
                            </div>
                            <button onClick={() => setRejectOpen(false)} className="h-8 w-8 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center">
                                <X className="h-4 w-4 text-slate-400" />
                            </button>
                        </div>
                        <textarea
                            placeholder="Masalan: Ma'lumotlar to'liq emas..."
                            value={rejectNote}
                            onChange={e => setRejectNote(e.target.value)}
                            rows={3}
                            className="w-full rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-red-500/40 resize-none placeholder-slate-600"
                        />
                        <button
                            onClick={() => { onStatus(blogger.id, "rejected", rejectNote); setRejectOpen(false); }}
                            className="w-full mt-3 h-11 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-black transition-colors"
                        >
                            Rad etish
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}

// ─── Tab 3: Campaigns ─────────────────────────────────────────────────────────

const CAMPAIGN_STATUS_CONFIG: Record<string, { label: string; cls: string }> = {
    active: { label: "Aktiv", cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
    paused: { label: "Pauza", cls: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
    completed: { label: "Yakunlangan", cls: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
    pending_payment: { label: "To'lov kutilmoqda", cls: "bg-orange-500/10 text-orange-400 border-orange-500/20" },
    rejected: { label: "Rad etilgan", cls: "bg-red-500/10 text-red-400 border-red-500/20" },
    draft: { label: "Qoralama", cls: "bg-slate-500/10 text-slate-400 border-slate-500/20" },
};

function CampaignsTab() {
    const [campaigns, setCampaigns] = useState<Campaign[]>([]);
    const [loading, setLoading] = useState(true);
    const [typeFilter, setTypeFilter] = useState<"all" | "post_ad" | "reel_boost">("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [statusMenuOpen, setStatusMenuOpen] = useState(false);

    const fetchCampaigns = async () => {
        setLoading(true);
        const { data } = await supabase
            .from("ad_campaigns")
            .select(`
                id, seller_id, campaign_type, title, total_views, remaining_views,
                total_cost, status, created_at,
                products(title),
                profiles!seller_id(full_name)
            `)
            .order("created_at", { ascending: false })
            .limit(100);

        setCampaigns(
            (data || []).map((r: any) => ({
                id: r.id,
                seller_id: r.seller_id,
                seller_name: r.profiles?.full_name || "Noma'lum",
                product_title: r.products?.title || null,
                campaign_type: r.campaign_type,
                title: r.title,
                total_views: r.total_views,
                remaining_views: r.remaining_views,
                total_cost: r.total_cost,
                status: r.status,
                created_at: r.created_at,
            }))
        );
        setLoading(false);
    };

    useEffect(() => { fetchCampaigns(); }, []);

    const handleAction = async (id: string, action: "pause" | "resume" | "reject") => {
        const statusMap = { pause: "paused", resume: "active", reject: "rejected" };
        await supabase
            .from("ad_campaigns")
            .update({ status: statusMap[action], updated_at: new Date().toISOString() })
            .eq("id", id);
        fetchCampaigns();
        toast.success("Kampaniya yangilandi");
    };

    const filtered = campaigns
        .filter(c => typeFilter === "all" || c.campaign_type === typeFilter)
        .filter(c => statusFilter === "all" || c.status === statusFilter);

    if (loading) return <LoadingState />;

    const STATUS_LABELS: Record<string, string> = {
        all: "Barcha holat", active: "Aktiv", paused: "Pauza",
        completed: "Yakunlangan", pending_payment: "To'lov kutilmoqda", rejected: "Rad etilgan",
    };

    return (
        <div className="space-y-4">
            {/* Filters row */}
            <div className="flex gap-2">
                {/* Type filter pills */}
                <div className="flex gap-1.5 overflow-x-auto scrollbar-none flex-1">
                    {(["all", "post_ad", "reel_boost"] as const).map(t => (
                        <button
                            key={t}
                            onClick={() => setTypeFilter(t)}
                            className={cn(
                                "h-9 px-3 rounded-xl text-xs font-black whitespace-nowrap border transition-all",
                                typeFilter === t
                                    ? "bg-violet-500/20 text-violet-300 border-violet-500/30"
                                    : "bg-[#0e1829] text-slate-500 border-white/[0.06]"
                            )}
                        >
                            {t === "all" ? "Barchasi" : t === "post_ad" ? "Post Ad" : "Reel Boost"}
                        </button>
                    ))}
                </div>

                {/* Status dropdown */}
                <div className="relative shrink-0">
                    <button
                        onClick={() => setStatusMenuOpen(v => !v)}
                        className="h-9 px-3 rounded-xl bg-[#0e1829] border border-white/[0.06] text-slate-400 text-xs font-black flex items-center gap-1.5 whitespace-nowrap"
                    >
                        {STATUS_LABELS[statusFilter] || "Holat"}
                        <ChevronDown className="h-3 w-3" />
                    </button>
                    {statusMenuOpen && (
                        <>
                            <div className="fixed inset-0 z-30" onClick={() => setStatusMenuOpen(false)} />
                            <div className="absolute right-0 top-10 z-40 bg-[#0e1829] border border-white/[0.08] rounded-xl overflow-hidden shadow-xl min-w-[160px]">
                                {Object.entries(STATUS_LABELS).map(([key, label]) => (
                                    <button
                                        key={key}
                                        onClick={() => { setStatusFilter(key); setStatusMenuOpen(false); }}
                                        className={cn(
                                            "w-full px-3 py-2.5 text-left text-xs font-black transition-colors",
                                            statusFilter === key ? "text-violet-300 bg-violet-500/10" : "text-slate-400 hover:bg-white/[0.04]"
                                        )}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                </div>
            </div>

            {filtered.length === 0 ? (
                <div className="flex flex-col items-center py-16 gap-3 bg-[#0e1829] rounded-2xl border border-white/[0.06]">
                    <div className="h-14 w-14 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                        <Megaphone className="h-7 w-7 text-slate-700" />
                    </div>
                    <p className="text-slate-600 font-bold text-sm">Kampaniya topilmadi</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {filtered.map(c => {
                        const st = CAMPAIGN_STATUS_CONFIG[c.status] || CAMPAIGN_STATUS_CONFIG.draft;
                        const progress = c.total_views > 0
                            ? Math.round(((c.total_views - c.remaining_views) / c.total_views) * 100)
                            : 0;

                        return (
                            <div key={c.id} className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-4">
                                {/* Header row */}
                                <div className="flex items-start justify-between gap-2 mb-3">
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-black text-slate-100 truncate">{c.title}</p>
                                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                                            {c.seller_name}{c.product_title ? ` · ${c.product_title}` : ""}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <span className={cn("text-[10px] font-black px-2 py-0.5 rounded-lg border", st.cls)}>
                                            {st.label}
                                        </span>
                                        <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-white/[0.04] text-slate-500 border border-white/[0.04]">
                                            {c.campaign_type === "post_ad" ? "Post" : "Boost"}
                                        </span>
                                    </div>
                                </div>

                                {/* Progress */}
                                <div className="mb-3">
                                    <div className="flex items-center justify-between text-[10px] font-black text-slate-600 mb-1.5">
                                        <span>Ko'rishlar</span>
                                        <span>{(c.total_views - c.remaining_views).toLocaleString()} / {c.total_views.toLocaleString()}</span>
                                    </div>
                                    <div className="h-1.5 bg-white/[0.04] rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-violet-500 to-purple-600 rounded-full transition-all"
                                            style={{ width: `${Math.max(progress, 2)}%` }}
                                        />
                                    </div>
                                </div>

                                {/* Bottom row */}
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-black text-slate-200">{c.total_cost.toLocaleString()} UZS</span>
                                    <div className="flex items-center gap-2">
                                        {c.status === "active" && (
                                            <button
                                                onClick={() => handleAction(c.id, "pause")}
                                                className="h-8 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-400 text-xs font-black flex items-center gap-1.5 transition-colors"
                                            >
                                                <Pause className="h-3 w-3" />Pauza
                                            </button>
                                        )}
                                        {c.status === "paused" && (
                                            <button
                                                onClick={() => handleAction(c.id, "resume")}
                                                className="h-8 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-400 text-xs font-black flex items-center gap-1.5 transition-colors"
                                            >
                                                <Play className="h-3 w-3" />Davom
                                            </button>
                                        )}
                                        {(c.status === "pending_payment" || c.status === "draft") && (
                                            <button
                                                onClick={() => handleAction(c.id, "reject")}
                                                className="h-8 px-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 text-xs font-black flex items-center gap-1.5 transition-colors"
                                            >
                                                <XCircle className="h-3 w-3" />Rad
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

// ─── Tab 4: Payout Requests ───────────────────────────────────────────────────

function PayoutsTab() {
    const [payouts, setPayouts] = useState<PayoutRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [rejectDialog, setRejectDialog] = useState<{ open: boolean; id: string; note: string }>({
        open: false, id: "", note: "",
    });

    const fetchPayouts = async () => {
        setLoading(true);
        const { data } = await supabase
            .from("blogger_payout_requests")
            .select("*, profiles!blogger_id(full_name)")
            .order("created_at", { ascending: false });

        setPayouts(
            (data || []).map((r: any) => ({
                id: r.id,
                blogger_id: r.blogger_id,
                blogger_name: r.profiles?.full_name || "Noma'lum",
                amount: r.amount,
                payment_method: r.payment_method,
                payment_account: r.payment_account,
                status: r.status,
                created_at: r.created_at,
                admin_note: r.admin_note,
            }))
        );
        setLoading(false);
    };

    useEffect(() => { fetchPayouts(); }, []);

    const handlePayout = async (id: string, status: "paid" | "rejected", note?: string) => {
        await supabase
            .from("blogger_payout_requests")
            .update({ status, admin_note: note || null, processed_at: new Date().toISOString() })
            .eq("id", id);

        if (status === "paid") {
            const payout = payouts.find(p => p.id === id);
            if (payout) {
                await supabase
                    .from("blogger_earnings")
                    .update({ status: "paid" })
                    .eq("blogger_id", payout.blogger_id)
                    .eq("status", "pending");
            }
        }
        fetchPayouts();
        toast.success(status === "paid" ? "To'lov tasdiqlandi" : "So'rov rad etildi");
    };

    const pending = payouts.filter(p => p.status === "pending");
    const done = payouts.filter(p => p.status !== "pending");

    if (loading) return <LoadingState />;

    return (
        <div className="space-y-4">
            {/* Pending section */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04] flex items-center gap-2">
                    <Clock className="h-4 w-4 text-amber-400" />
                    <p className="text-sm font-black text-slate-100">Kutilayotgan so'rovlar</p>
                    {pending.length > 0 && (
                        <span className="ml-auto h-5 min-w-[20px] px-1.5 rounded-full bg-amber-500 text-[10px] font-black text-white flex items-center justify-center">
                            {pending.length}
                        </span>
                    )}
                </div>

                {pending.length === 0 ? (
                    <div className="px-4 py-8 text-center">
                        <p className="text-slate-600 text-sm font-bold">Kutilayotgan so'rovlar yo'q</p>
                    </div>
                ) : (
                    <div className="divide-y divide-white/[0.04]">
                        {pending.map(p => (
                            <div key={p.id} className="p-4">
                                <div className="flex items-start justify-between gap-3 mb-3">
                                    <div>
                                        <p className="text-sm font-black text-slate-100">{p.blogger_name}</p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            {p.payment_method.toUpperCase()} · {p.payment_account}
                                        </p>
                                        <p className="text-[11px] text-slate-600 mt-0.5">
                                            {new Date(p.created_at).toLocaleDateString("uz-UZ")}
                                        </p>
                                    </div>
                                    <p className="text-lg font-black text-slate-100 shrink-0">{p.amount.toLocaleString()} UZS</p>
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => handlePayout(p.id, "paid")}
                                        className="flex-1 h-9 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-400 text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
                                    >
                                        <CheckCircle2 className="h-3.5 w-3.5" />To'landi
                                    </button>
                                    <button
                                        onClick={() => setRejectDialog({ open: true, id: p.id, note: "" })}
                                        className="flex-1 h-9 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
                                    >
                                        <XCircle className="h-3.5 w-3.5" />Rad etish
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* History */}
            {done.length > 0 && (
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <p className="text-sm font-black text-slate-500">Tarix</p>
                    </div>
                    <div className="divide-y divide-white/[0.04]">
                        {done.map(p => (
                            <div key={p.id} className="flex items-center gap-3 p-4">
                                <div className={cn(
                                    "h-9 w-9 rounded-xl flex items-center justify-center shrink-0",
                                    p.status === "paid" ? "bg-emerald-500/10" : "bg-red-500/10"
                                )}>
                                    {p.status === "paid"
                                        ? <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                                        : <XCircle className="h-4 w-4 text-red-400" />
                                    }
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-black text-slate-200 truncate">{p.blogger_name}</p>
                                    <p className="text-[11px] text-slate-600">{p.payment_method.toUpperCase()}</p>
                                </div>
                                <p className="text-sm font-black text-slate-300 shrink-0">{p.amount.toLocaleString()} UZS</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Reject Dialog */}
            {rejectDialog.open && (
                <div className="fixed inset-0 z-50 flex items-end justify-center" onClick={() => setRejectDialog(s => ({ ...s, open: false }))}>
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
                    <div
                        className="relative w-full max-w-lg bg-[#0e1829] rounded-t-3xl border border-white/[0.08] p-5 pb-8"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <p className="text-base font-black text-slate-100">So'rovni rad etish</p>
                                <p className="text-xs text-slate-500 mt-0.5">Rad etish sababini kiriting</p>
                            </div>
                            <button
                                onClick={() => setRejectDialog(s => ({ ...s, open: false }))}
                                className="h-8 w-8 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center"
                            >
                                <X className="h-4 w-4 text-slate-400" />
                            </button>
                        </div>
                        <textarea
                            placeholder="Masalan: Noto'g'ri hisob raqami..."
                            value={rejectDialog.note}
                            onChange={e => setRejectDialog(s => ({ ...s, note: e.target.value }))}
                            rows={3}
                            className="w-full rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-red-500/40 resize-none placeholder-slate-600"
                        />
                        <button
                            onClick={() => {
                                handlePayout(rejectDialog.id, "rejected", rejectDialog.note);
                                setRejectDialog({ open: false, id: "", note: "" });
                            }}
                            className="w-full mt-3 h-11 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-black transition-colors"
                        >
                            Rad etish
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

// ─── Tab 5: Analytics ─────────────────────────────────────────────────────────

const AnalyticsTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="bg-[#0e1829] border border-white/[0.08] rounded-xl px-3 py-2 shadow-xl text-xs">
            <p className="text-slate-500 font-bold mb-1">{label}</p>
            <p className="font-black text-violet-300">{payload[0]?.value?.toLocaleString()} ko'rish</p>
        </div>
    );
};

function AnalyticsTab() {
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        totalRevenue: 0,
        activeCampaigns: 0,
        totalViews: 0,
        topBloggers: [] as { name: string; earnings: number }[],
        dailyRevenue: [] as { date: string; revenue: number }[],
    });

    useEffect(() => {
        (async () => {
            const [campaignsRes, viewsRes, earningsRes] = await Promise.all([
                supabase.from("ad_campaigns").select("status, total_cost"),
                supabase.from("ad_views").select("viewed_at").order("viewed_at"),
                supabase.from("blogger_earnings").select("blogger_id, amount, created_at, profiles!blogger_id(full_name)"),
            ]);

            const campaigns = campaignsRes.data || [];
            const views = viewsRes.data || [];
            const earnings = earningsRes.data || [];

            const totalRevenue = campaigns
                .filter((c: any) => ["active", "completed"].includes(c.status))
                .reduce((s: number, c: any) => s + c.total_cost, 0);
            const activeCampaigns = campaigns.filter((c: any) => c.status === "active").length;

            const dailyRevenue: Record<string, number> = {};
            views.forEach((v: any) => {
                const day = v.viewed_at.slice(0, 10);
                dailyRevenue[day] = (dailyRevenue[day] || 0) + 1;
            });

            const bloggerMap: Record<string, { name: string; total: number }> = {};
            earnings.forEach((e: any) => {
                if (!bloggerMap[e.blogger_id]) {
                    bloggerMap[e.blogger_id] = { name: (e as any).profiles?.full_name || "Noma'lum", total: 0 };
                }
                bloggerMap[e.blogger_id].total += e.amount;
            });
            const topBloggers = Object.values(bloggerMap)
                .sort((a, b) => b.total - a.total)
                .slice(0, 5)
                .map(b => ({ name: b.name, earnings: b.total }));

            setStats({
                totalRevenue,
                activeCampaigns,
                totalViews: views.length,
                topBloggers,
                dailyRevenue: Object.entries(dailyRevenue)
                    .sort((a, b) => a[0].localeCompare(b[0]))
                    .slice(-14)
                    .map(([date, revenue]) => ({ date: date.slice(5), revenue })),
            });
            setLoading(false);
        })();
    }, []);

    if (loading) return <LoadingState />;

    const KPI = [
        { label: "Reklama daromadi", value: fmtNum(stats.totalRevenue), sub: "UZS", Icon: DollarSign, color: "#8b5cf6", accent: "from-violet-500/10" },
        { label: "Aktiv kampaniyalar", value: stats.activeCampaigns.toString(), sub: "ta", Icon: Megaphone, color: "#3b82f6", accent: "from-blue-500/10" },
        { label: "Jami ko'rishlar", value: fmtNum(stats.totalViews), sub: "ta", Icon: Eye, color: "#10b981", accent: "from-emerald-500/10" },
    ];

    return (
        <div className="space-y-4">
            {/* KPI 2+1 layout */}
            <div className="grid grid-cols-2 gap-3">
                {KPI.slice(0, 2).map(({ label, value, sub, Icon, color, accent }) => (
                    <div key={label} className={cn("relative bg-[#0e1829] rounded-2xl border border-white/[0.08] p-4 overflow-hidden")}>
                        <div className={cn("absolute inset-0 bg-gradient-to-br to-transparent opacity-60", accent)} />
                        <div className="relative z-10">
                            <div
                                className="h-8 w-8 rounded-xl flex items-center justify-center mb-3"
                                style={{ backgroundColor: color + "20", border: `1px solid ${color}30` }}
                            >
                                <Icon className="h-4 w-4" style={{ color }} strokeWidth={2.5} />
                            </div>
                            <p className="text-xl font-black text-slate-100 leading-none">{value}</p>
                            <p className="text-[10px] text-slate-600 font-bold mt-1">{sub}</p>
                            <p className="text-[10px] text-slate-500 font-bold mt-0.5 leading-tight">{label}</p>
                        </div>
                    </div>
                ))}
            </div>
            <div className="relative bg-[#0e1829] rounded-2xl border border-white/[0.08] p-4 overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-transparent opacity-60" />
                <div className="relative z-10 flex items-center gap-4">
                    <div className="h-10 w-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                        <Eye className="h-5 w-5 text-emerald-400" strokeWidth={2.5} />
                    </div>
                    <div>
                        <p className="text-2xl font-black text-slate-100 leading-none">{fmtNum(stats.totalViews)}</p>
                        <p className="text-xs text-slate-500 font-bold mt-0.5">Jami reklama ko'rishlari</p>
                    </div>
                </div>
            </div>

            {/* Area chart */}
            {stats.dailyRevenue.length > 0 && (
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <div className="flex items-center gap-2">
                            <TrendingUp className="h-4 w-4 text-violet-400" />
                            <p className="text-sm font-black text-slate-100">Kunlik ko'rishlar</p>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">So'nggi 14 kun</p>
                    </div>
                    <div className="px-2 pt-4 pb-2 h-[200px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={stats.dailyRevenue}>
                                <defs>
                                    <linearGradient id="analyticsGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff06" vertical={false} />
                                <XAxis
                                    dataKey="date"
                                    tick={{ fill: "#475569", fontSize: 8, fontWeight: 700 }}
                                    axisLine={false} tickLine={false}
                                />
                                <YAxis
                                    tick={{ fill: "#475569", fontSize: 8, fontWeight: 700 }}
                                    axisLine={false} tickLine={false}
                                    width={30}
                                />
                                <Tooltip content={<AnalyticsTooltip />} />
                                <Area
                                    type="monotone" dataKey="revenue"
                                    stroke="#8b5cf6" strokeWidth={2}
                                    fill="url(#analyticsGrad)" dot={false}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}

            {/* Top bloggers */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04]">
                    <p className="text-sm font-black text-slate-100">Top 5 Blogger</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Eng ko'p daromad topganlar</p>
                </div>
                {stats.topBloggers.length === 0 ? (
                    <div className="px-4 py-10 text-center">
                        <p className="text-slate-600 text-sm font-bold">Hali daromad yo'q</p>
                    </div>
                ) : (
                    <div className="divide-y divide-white/[0.04]">
                        {stats.topBloggers.map((b, i) => (
                            <div key={b.name} className="px-4 py-3">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-2.5">
                                        <span className={cn(
                                            "h-6 w-6 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0",
                                            i === 0 ? "bg-amber-500/20 text-amber-400" :
                                            i === 1 ? "bg-slate-400/10 text-slate-400" :
                                            i === 2 ? "bg-orange-500/10 text-orange-400" :
                                            "bg-white/[0.04] text-slate-600"
                                        )}>
                                            {i + 1}
                                        </span>
                                        <p className="text-sm font-black text-slate-200 truncate max-w-[140px]">{b.name}</p>
                                    </div>
                                    <span className="text-xs font-black text-emerald-400 shrink-0">{fmtNum(b.earnings)} UZS</span>
                                </div>
                                <div className="h-1 bg-white/[0.04] rounded-full overflow-hidden ml-8">
                                    <div
                                        className="h-full bg-gradient-to-r from-violet-500 to-purple-600 rounded-full"
                                        style={{ width: `${Math.min(100, (b.earnings / stats.topBloggers[0].earnings) * 100)}%` }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

// ─── Shared ───────────────────────────────────────────────────────────────────

function LoadingState() {
    return (
        <div className="flex items-center justify-center py-20">
            <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
        </div>
    );
}
