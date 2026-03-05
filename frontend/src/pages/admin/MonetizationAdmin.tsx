import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import {
    Settings, Users, Megaphone, CreditCard, BarChart3,
    Loader2, Save, Power, PowerOff, CheckCircle2, XCircle,
    Clock, DollarSign, Eye, TrendingUp, AlertCircle,
    ToggleLeft, ToggleRight, Pause, Play, Trash2,
    ArrowUpRight, ChevronDown,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
    DialogDescription,
} from "@/components/ui/dialog";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, BarChart, Bar,
} from "recharts";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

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

// ─── Main Component ───────────────────────────────────────────────────────────

export default function MonetizationAdmin() {
    return (
        <>
            <Helmet>
                <title>Monetizatsiya | Admin Panel</title>
            </Helmet>
            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-black">Monetizatsiya Boshqaruvi</h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Platform monetizatsiya tizimini to'liq nazorat qiling
                    </p>
                </div>

                <Tabs defaultValue="settings">
                    <TabsList className="rounded-xl flex-wrap h-auto gap-1 p-1">
                        <TabsTrigger value="settings" className="gap-2">
                            <Settings className="h-3.5 w-3.5" />Sozlamalar
                        </TabsTrigger>
                        <TabsTrigger value="bloggers" className="gap-2">
                            <Users className="h-3.5 w-3.5" />Blogger Nazorat
                        </TabsTrigger>
                        <TabsTrigger value="campaigns" className="gap-2">
                            <Megaphone className="h-3.5 w-3.5" />Kampaniyalar
                        </TabsTrigger>
                        <TabsTrigger value="payouts" className="gap-2">
                            <CreditCard className="h-3.5 w-3.5" />Payout So'rovlar
                        </TabsTrigger>
                        <TabsTrigger value="analytics" className="gap-2">
                            <BarChart3 className="h-3.5 w-3.5" />Analytics
                        </TabsTrigger>
                    </TabsList>

                    <div className="mt-6">
                        <TabsContent value="settings"><SettingsTab /></TabsContent>
                        <TabsContent value="bloggers"><BloggersTab /></TabsContent>
                        <TabsContent value="campaigns"><CampaignsTab /></TabsContent>
                        <TabsContent value="payouts"><PayoutsTab /></TabsContent>
                        <TabsContent value="analytics"><AnalyticsTab /></TabsContent>
                    </div>
                </Tabs>
            </div>
        </>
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

    return (
        <div className="space-y-6 max-w-2xl">
            {/* Post Ads */}
            <Card className="border-border bg-card">
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <CardTitle className="text-base font-bold">Post Reklama (Post Ads)</CardTitle>
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">
                                {settings.post_ad_is_active ? "Yoqilgan" : "O'chirilgan"}
                            </span>
                            <Switch
                                checked={settings.post_ad_is_active}
                                onCheckedChange={(v) => setSettings((s) => ({ ...s, post_ad_is_active: v }))}
                            />
                        </div>
                    </div>
                    <CardDescription>
                        Blogger postlarida sellerlar uchun reklama tizimi
                    </CardDescription>
                </CardHeader>
                <CardContent className="grid sm:grid-cols-3 gap-4">
                    <div>
                        <Label className="text-xs font-semibold">CPV narxi (UZS/ko'rish)</Label>
                        <Input
                            type="number"
                            className="mt-1.5 rounded-xl"
                            value={settings.post_ad_cpv_rate}
                            onChange={(e) => setSettings((s) => ({ ...s, post_ad_cpv_rate: Number(e.target.value) }))}
                        />
                    </div>
                    <div>
                        <Label className="text-xs font-semibold">Platform komissiyasi (%)</Label>
                        <Input
                            type="number"
                            className="mt-1.5 rounded-xl"
                            value={settings.post_ad_platform_fee_pct}
                            onChange={(e) => setSettings((s) => ({ ...s, post_ad_platform_fee_pct: Number(e.target.value) }))}
                        />
                    </div>
                    <div>
                        <Label className="text-xs font-semibold">Minimal ko'rish soni</Label>
                        <Input
                            type="number"
                            className="mt-1.5 rounded-xl"
                            value={settings.post_ad_min_views}
                            onChange={(e) => setSettings((s) => ({ ...s, post_ad_min_views: Number(e.target.value) }))}
                        />
                    </div>
                </CardContent>
            </Card>

            {/* Reel Boost */}
            <Card className="border-border bg-card">
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <CardTitle className="text-base font-bold">Reel Boost</CardTitle>
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">
                                {settings.reel_boost_is_active ? "Yoqilgan" : "O'chirilgan"}
                            </span>
                            <Switch
                                checked={settings.reel_boost_is_active}
                                onCheckedChange={(v) => setSettings((s) => ({ ...s, reel_boost_is_active: v }))}
                            />
                        </div>
                    </div>
                    <CardDescription>
                        Seller yoki user o'z reellarini target orqali reklamalash tizimi
                    </CardDescription>
                </CardHeader>
                <CardContent className="grid sm:grid-cols-3 gap-4">
                    <div>
                        <Label className="text-xs font-semibold">CPV narxi (UZS/ko'rish)</Label>
                        <Input
                            type="number"
                            className="mt-1.5 rounded-xl"
                            value={settings.reel_boost_cpv_rate}
                            onChange={(e) => setSettings((s) => ({ ...s, reel_boost_cpv_rate: Number(e.target.value) }))}
                        />
                    </div>
                    <div>
                        <Label className="text-xs font-semibold">Platform komissiyasi (%)</Label>
                        <Input
                            type="number"
                            className="mt-1.5 rounded-xl"
                            value={settings.reel_boost_platform_fee_pct}
                            onChange={(e) => setSettings((s) => ({ ...s, reel_boost_platform_fee_pct: Number(e.target.value) }))}
                        />
                    </div>
                    <div>
                        <Label className="text-xs font-semibold">Minimal ko'rish soni</Label>
                        <Input
                            type="number"
                            className="mt-1.5 rounded-xl"
                            value={settings.reel_boost_min_views}
                            onChange={(e) => setSettings((s) => ({ ...s, reel_boost_min_views: Number(e.target.value) }))}
                        />
                    </div>
                </CardContent>
            </Card>

            {/* Preview */}
            <Card className="border-violet-500/20 bg-violet-500/5">
                <CardContent className="p-4">
                    <p className="text-xs font-semibold text-muted-foreground mb-3">Narx hisoblash (misol: 10,000 ko'rish)</p>
                    <div className="grid sm:grid-cols-2 gap-3">
                        <div className="p-3 bg-card rounded-lg border border-border">
                            <p className="text-xs text-muted-foreground mb-1">Post Ad — 10,000 ko'rish</p>
                            <p className="font-bold">Blogger oladi: <span className="text-emerald-500">{(settings.post_ad_cpv_rate * 10000).toLocaleString()} UZS</span></p>
                            <p className="text-xs text-muted-foreground">Seller to'laydi: {(settings.post_ad_cpv_rate * 10000 * (1 + settings.post_ad_platform_fee_pct / 100)).toLocaleString()} UZS</p>
                        </div>
                        <div className="p-3 bg-card rounded-lg border border-border">
                            <p className="text-xs text-muted-foreground mb-1">Reel Boost — 10,000 ko'rish</p>
                            <p className="font-bold">Platforma oladi: <span className="text-blue-500">{(settings.reel_boost_cpv_rate * 10000 * settings.reel_boost_platform_fee_pct / 100).toLocaleString()} UZS</span></p>
                            <p className="text-xs text-muted-foreground">Seller to'laydi: {(settings.reel_boost_cpv_rate * 10000 * (1 + settings.reel_boost_platform_fee_pct / 100)).toLocaleString()} UZS</p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Button
                onClick={handleSave}
                disabled={saving}
                className="bg-gradient-to-r from-violet-500 to-purple-600 hover:opacity-90 rounded-xl gap-2"
            >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Sozlamalarni saqlash
            </Button>
        </div>
    );
}

// ─── Tab 2: Bloggers Control ──────────────────────────────────────────────────

function BloggersTab() {
    const [bloggers, setBloggers] = useState<BloggerRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<"all" | "approved" | "pending" | "rejected">("all");

    const fetchBloggers = async () => {
        setLoading(true);
        const { data } = await supabase
            .from("blogger_monetization_applications")
            .select(`
                id,
                status,
                is_monetization_enabled,
                blogger_id,
                profiles!blogger_id (full_name, avatar_url, username)
            `)
            .order("created_at", { ascending: false });

        if (!data) { setLoading(false); return; }

        // Daromad ma'lumotlarini olish
        const rows: BloggerRow[] = await Promise.all(
            data.map(async (row: any) => {
                const { data: earnings } = await supabase
                    .from("blogger_earnings")
                    .select("amount, created_at")
                    .eq("blogger_id", row.blogger_id);

                const total = (earnings || []).reduce((s: number, e: any) => s + e.amount, 0);
                const monthStart = new Date();
                monthStart.setDate(1);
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
        setBloggers((prev) => prev.map((b) => b.id === bloggerId ? { ...b, is_monetization_enabled: enabled } : b));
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

    const filtered = bloggers.filter((b) => filter === "all" || b.status === filter);

    if (loading) return <LoadingState />;

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-3">
                <Select value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
                    <SelectTrigger className="w-48 rounded-xl">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Hammasi ({bloggers.length})</SelectItem>
                        <SelectItem value="approved">Tasdiqlangan ({bloggers.filter(b => b.status === "approved").length})</SelectItem>
                        <SelectItem value="pending">Kutilmoqda ({bloggers.filter(b => b.status === "pending").length})</SelectItem>
                        <SelectItem value="rejected">Rad etilgan ({bloggers.filter(b => b.status === "rejected").length})</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {filtered.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground text-sm">
                    Blogger topilmadi
                </div>
            ) : (
                <div className="grid gap-3">
                    {filtered.map((b) => (
                        <BloggerControlCard
                            key={b.id}
                            blogger={b}
                            onToggle={handleToggle}
                            onStatus={handleStatus}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

function BloggerControlCard({ blogger, onToggle, onStatus }: {
    blogger: BloggerRow;
    onToggle: (id: string, v: boolean) => void;
    onStatus: (id: string, status: "approved" | "rejected", note?: string) => void;
}) {
    const [rejectNote, setRejectNote] = useState("");
    const [rejectOpen, setRejectOpen] = useState(false);

    const statusBadge = {
        approved: <Badge className="bg-emerald-500/10 text-emerald-500 border-0 text-xs">Tasdiqlangan</Badge>,
        pending: <Badge className="bg-amber-500/10 text-amber-500 border-0 text-xs">Kutilmoqda</Badge>,
        rejected: <Badge className="bg-red-500/10 text-red-500 border-0 text-xs">Rad etilgan</Badge>,
    };

    return (
        <>
            <Card className="border-border bg-card">
                <CardContent className="p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                            <div className="h-10 w-10 rounded-full bg-violet-500/10 flex items-center justify-center shrink-0 overflow-hidden">
                                {blogger.avatar_url ? (
                                    <img src={blogger.avatar_url} alt="" className="h-full w-full object-cover rounded-full" />
                                ) : (
                                    <span className="text-sm font-bold text-violet-500">
                                        {blogger.full_name.charAt(0)}
                                    </span>
                                )}
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <p className="font-semibold text-sm truncate">{blogger.full_name}</p>
                                    {statusBadge[blogger.status]}
                                </div>
                                <p className="text-xs text-muted-foreground">@{blogger.username || "—"}</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-6 text-sm shrink-0">
                            <div className="text-center">
                                <p className="text-xs text-muted-foreground">Bu oy</p>
                                <p className="font-bold text-emerald-500">{blogger.monthly_earnings.toLocaleString()}</p>
                            </div>
                            <div className="text-center">
                                <p className="text-xs text-muted-foreground">Jami</p>
                                <p className="font-bold">{blogger.total_earnings.toLocaleString()}</p>
                            </div>

                            {blogger.status === "approved" && (
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-muted-foreground">Monetizatsiya</span>
                                    <Switch
                                        checked={blogger.is_monetization_enabled}
                                        onCheckedChange={(v) => onToggle(blogger.id, v)}
                                    />
                                </div>
                            )}

                            {blogger.status === "pending" && (
                                <div className="flex items-center gap-2">
                                    <Button
                                        size="sm"
                                        className="rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white h-8 px-3 text-xs"
                                        onClick={() => onStatus(blogger.id, "approved")}
                                    >
                                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />Tasdiqlash
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="rounded-lg border-red-500/30 text-red-500 hover:bg-red-500/10 h-8 px-3 text-xs"
                                        onClick={() => setRejectOpen(true)}
                                    >
                                        <XCircle className="h-3.5 w-3.5 mr-1" />Rad
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <DialogTitle>Arizani rad etish</DialogTitle>
                        <DialogDescription>Rad etish sababini kiriting (ixtiyoriy)</DialogDescription>
                    </DialogHeader>
                    <Textarea
                        placeholder="Masalan: Ma'lumotlar to'liq emas..."
                        className="rounded-xl"
                        value={rejectNote}
                        onChange={(e) => setRejectNote(e.target.value)}
                    />
                    <Button
                        className="w-full rounded-xl bg-red-500 hover:bg-red-600"
                        onClick={() => { onStatus(blogger.id, "rejected", rejectNote); setRejectOpen(false); }}
                    >
                        Rad etish
                    </Button>
                </DialogContent>
            </Dialog>
        </>
    );
}

// ─── Tab 3: Campaigns ─────────────────────────────────────────────────────────

function CampaignsTab() {
    const [campaigns, setCampaigns] = useState<Campaign[]>([]);
    const [loading, setLoading] = useState(true);
    const [typeFilter, setTypeFilter] = useState<"all" | "post_ad" | "reel_boost">("all");
    const [statusFilter, setStatusFilter] = useState("all");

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
        .filter((c) => typeFilter === "all" || c.campaign_type === typeFilter)
        .filter((c) => statusFilter === "all" || c.status === statusFilter);

    const statusColors: Record<string, string> = {
        active: "bg-emerald-500/10 text-emerald-500",
        paused: "bg-amber-500/10 text-amber-500",
        completed: "bg-blue-500/10 text-blue-500",
        pending_payment: "bg-orange-500/10 text-orange-500",
        rejected: "bg-red-500/10 text-red-500",
        draft: "bg-zinc-500/10 text-zinc-500",
    };

    if (loading) return <LoadingState />;

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap gap-3">
                <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as typeof typeFilter)}>
                    <SelectTrigger className="w-44 rounded-xl">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Barcha turlar</SelectItem>
                        <SelectItem value="post_ad">Post Reklama</SelectItem>
                        <SelectItem value="reel_boost">Reel Boost</SelectItem>
                    </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-44 rounded-xl">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Barcha holat</SelectItem>
                        <SelectItem value="active">Aktiv</SelectItem>
                        <SelectItem value="paused">Pauza</SelectItem>
                        <SelectItem value="completed">Yakunlangan</SelectItem>
                        <SelectItem value="pending_payment">To'lov kutilmoqda</SelectItem>
                        <SelectItem value="rejected">Rad etilgan</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {filtered.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground text-sm">Kampaniya topilmadi</div>
            ) : (
                <div className="grid gap-3">
                    {filtered.map((c) => (
                        <Card key={c.id} className="border-border bg-card">
                            <CardContent className="p-4">
                                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <p className="font-semibold text-sm truncate">{c.title}</p>
                                            <Badge className={`text-[10px] border-0 shrink-0 ${statusColors[c.status] || "bg-zinc-500/10 text-zinc-500"}`}>
                                                {c.status}
                                            </Badge>
                                            <Badge variant="secondary" className="text-[10px] shrink-0">
                                                {c.campaign_type === "post_ad" ? "Post Ad" : "Boost"}
                                            </Badge>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            Seller: {c.seller_name}
                                            {c.product_title && ` • ${c.product_title}`}
                                        </p>
                                        <div className="mt-2">
                                            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                                                <span>Ko'rishlar</span>
                                                <span>{(c.total_views - c.remaining_views).toLocaleString()} / {c.total_views.toLocaleString()}</span>
                                            </div>
                                            <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-gradient-to-r from-violet-500 to-purple-600 rounded-full"
                                                    style={{ width: `${Math.round(((c.total_views - c.remaining_views) / c.total_views) * 100)}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        <p className="text-sm font-bold">{c.total_cost.toLocaleString()} UZS</p>
                                        {c.status === "active" && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="h-8 rounded-lg text-xs gap-1"
                                                onClick={() => handleAction(c.id, "pause")}
                                            >
                                                <Pause className="h-3 w-3" />Pauza
                                            </Button>
                                        )}
                                        {c.status === "paused" && (
                                            <Button
                                                size="sm"
                                                className="h-8 rounded-lg text-xs gap-1 bg-emerald-500 hover:bg-emerald-600"
                                                onClick={() => handleAction(c.id, "resume")}
                                            >
                                                <Play className="h-3 w-3" />Davom
                                            </Button>
                                        )}
                                        {(c.status === "pending_payment" || c.status === "draft") && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="h-8 rounded-lg text-xs gap-1 border-red-500/30 text-red-500 hover:bg-red-500/10"
                                                onClick={() => handleAction(c.id, "reject")}
                                            >
                                                <XCircle className="h-3 w-3" />Rad
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}

// ─── Tab 4: Payout Requests ───────────────────────────────────────────────────

function PayoutsTab() {
    const [payouts, setPayouts] = useState<PayoutRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [noteDialog, setNoteDialog] = useState<{ open: boolean; id: string; note: string }>({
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
            .update({
                status,
                admin_note: note || null,
                processed_at: new Date().toISOString(),
            })
            .eq("id", id);

        // Agar to'landi bo'lsa — earnings'ni paid qilish
        if (status === "paid") {
            const payout = payouts.find((p) => p.id === id);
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

    const pending = payouts.filter((p) => p.status === "pending");
    const done = payouts.filter((p) => p.status !== "pending");

    if (loading) return <LoadingState />;

    return (
        <div className="space-y-6">
            {/* Pending */}
            <div>
                <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
                    <Clock className="h-4 w-4 text-amber-500" />
                    Kutilayotgan so'rovlar ({pending.length})
                </h3>
                {pending.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Kutilayotgan so'rovlar yo'q</p>
                ) : (
                    <div className="grid gap-3">
                        {pending.map((p) => (
                            <Card key={p.id} className="border-amber-500/20 bg-card">
                                <CardContent className="p-4">
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                                        <div className="flex-1 min-w-0">
                                            <p className="font-semibold text-sm">{p.blogger_name}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {p.payment_method.toUpperCase()} → {p.payment_account}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {new Date(p.created_at).toLocaleDateString("uz-UZ")}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <p className="font-bold text-lg">{p.amount.toLocaleString()} UZS</p>
                                            <Button
                                                size="sm"
                                                className="h-8 rounded-lg text-xs bg-emerald-500 hover:bg-emerald-600 gap-1"
                                                onClick={() => handlePayout(p.id, "paid")}
                                            >
                                                <CheckCircle2 className="h-3.5 w-3.5" />To'landi
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="h-8 rounded-lg text-xs border-red-500/30 text-red-500 hover:bg-red-500/10 gap-1"
                                                onClick={() => setNoteDialog({ open: true, id: p.id, note: "" })}
                                            >
                                                <XCircle className="h-3.5 w-3.5" />Rad
                                            </Button>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            {/* History */}
            {done.length > 0 && (
                <div>
                    <h3 className="font-bold text-sm mb-3 text-muted-foreground">Tarix</h3>
                    <div className="grid gap-2">
                        {done.map((p) => (
                            <div key={p.id} className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border">
                                <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${p.status === "paid" ? "bg-emerald-500/10" : "bg-red-500/10"}`}>
                                    {p.status === "paid"
                                        ? <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                        : <XCircle className="h-4 w-4 text-red-500" />
                                    }
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold truncate">{p.blogger_name}</p>
                                    <p className="text-xs text-muted-foreground">{p.payment_method.toUpperCase()}</p>
                                </div>
                                <p className="font-bold text-sm shrink-0">{p.amount.toLocaleString()} UZS</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Reject Dialog */}
            <Dialog open={noteDialog.open} onOpenChange={(v) => setNoteDialog((s) => ({ ...s, open: v }))}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <DialogTitle>So'rovni rad etish</DialogTitle>
                        <DialogDescription>Rad etish sababini kiriting</DialogDescription>
                    </DialogHeader>
                    <Textarea
                        placeholder="Masalan: Noto'g'ri hisob raqami..."
                        className="rounded-xl"
                        value={noteDialog.note}
                        onChange={(e) => setNoteDialog((s) => ({ ...s, note: e.target.value }))}
                    />
                    <Button
                        className="w-full rounded-xl bg-red-500 hover:bg-red-600"
                        onClick={() => {
                            handlePayout(noteDialog.id, "rejected", noteDialog.note);
                            setNoteDialog({ open: false, id: "", note: "" });
                        }}
                    >
                        Rad etish
                    </Button>
                </DialogContent>
            </Dialog>
        </div>
    );
}

// ─── Tab 5: Analytics ─────────────────────────────────────────────────────────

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

            // Kunlik daromad (so'nggi 7 kun)
            const dailyRevenue: Record<string, number> = {};
            views.forEach((v: any) => {
                const day = v.viewed_at.slice(0, 10);
                dailyRevenue[day] = (dailyRevenue[day] || 0) + 1;
            });

            // Top bloggers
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
                .map((b) => ({ name: b.name, earnings: b.total }));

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

    return (
        <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-3 gap-4">
                {[
                    { label: "Jami reklama daromadi", value: `${stats.totalRevenue.toLocaleString()} UZS`, icon: DollarSign, color: "text-violet-500", bg: "from-violet-500/10 to-purple-500/10" },
                    { label: "Aktiv kampaniyalar", value: stats.activeCampaigns.toString(), icon: Megaphone, color: "text-blue-500", bg: "from-blue-500/10 to-cyan-500/10" },
                    { label: "Jami ko'rishlar", value: stats.totalViews.toLocaleString(), icon: Eye, color: "text-emerald-500", bg: "from-emerald-500/10 to-teal-500/10" },
                ].map((card) => (
                    <Card key={card.label} className="border-border bg-card">
                        <CardContent className="p-5">
                            <div className={`inline-flex h-10 w-10 rounded-xl bg-gradient-to-br ${card.bg} items-center justify-center mb-3`}>
                                <card.icon className={`h-5 w-5 ${card.color}`} />
                            </div>
                            <p className="text-xs text-muted-foreground font-semibold">{card.label}</p>
                            <p className="text-xl font-black mt-1">{card.value}</p>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Charts */}
            <div className="grid lg:grid-cols-2 gap-6">
                <Card className="border-border bg-card">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-base font-bold flex items-center gap-2">
                            <TrendingUp className="h-4 w-4 text-violet-500" />
                            Kunlik ko'rishlar (so'nggi 14 kun)
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ResponsiveContainer width="100%" height={200}>
                            <AreaChart data={stats.dailyRevenue}>
                                <defs>
                                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                                <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 11 }} />
                                <Area type="monotone" dataKey="revenue" stroke="#8b5cf6" strokeWidth={2} fill="url(#revGrad)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                <Card className="border-border bg-card">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-base font-bold">Top 5 Blogger</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {stats.topBloggers.length === 0 ? (
                            <p className="text-sm text-muted-foreground text-center py-8">Hali daromad yo'q</p>
                        ) : (
                            stats.topBloggers.map((b, i) => (
                                <div key={b.name} className="flex items-center gap-3">
                                    <span className="text-xs font-black text-muted-foreground w-5">{i + 1}</span>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-semibold truncate">{b.name}</p>
                                        <div className="h-1.5 w-full bg-muted rounded-full mt-1">
                                            <div
                                                className="h-full bg-gradient-to-r from-violet-500 to-purple-600 rounded-full"
                                                style={{ width: `${Math.min(100, (b.earnings / stats.topBloggers[0].earnings) * 100)}%` }}
                                            />
                                        </div>
                                    </div>
                                    <span className="text-sm font-bold shrink-0 text-emerald-500">
                                        {b.earnings.toLocaleString()} UZS
                                    </span>
                                </div>
                            ))
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

// ─── Shared ───────────────────────────────────────────────────────────────────

function LoadingState() {
    return (
        <div className="flex items-center justify-center py-20">
            <Loader2 className="h-7 w-7 animate-spin text-violet-500" />
        </div>
    );
}
