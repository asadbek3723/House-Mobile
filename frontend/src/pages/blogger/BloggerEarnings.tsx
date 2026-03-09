import { useEffect, useState, useMemo } from "react";
import { Helmet } from "react-helmet-async";
import {
    DollarSign, Clock, CheckCircle2, XCircle, Loader2,
    CreditCard, Landmark, Wallet, ArrowUpRight, AlertCircle,
    BarChart3, PieChart as PieChartIcon, ShieldCheck, Info
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    ComposedChart, Line, PieChart, Pie, Cell, Legend
} from "recharts";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";
import { useBloggerStore } from "@/store/bloggerStore";
import { bloggerService } from "@/services/api/blogger";
import { toast } from "sonner";
import type { BloggerEarning, BloggerPayoutRequest } from "@/store/bloggerStore";

const MIN_PAYOUT = 50000;
const PLATFORM_FEE_PCT = 2; // For visual calculation

const statusConfig: Record<string, any> = {
    pending: { label: "Kutilmoqda", icon: Clock, color: "text-amber-500", bg: "bg-amber-500/10" },
    pending_admin: { label: "Admin tasdig'ida", icon: Clock, color: "text-blue-500", bg: "bg-blue-500/10" },
    paid: { label: "To'landi", icon: CheckCircle2, color: "text-emerald-500", bg: "bg-emerald-500/10" },
    rejected: { label: "Rad etildi", icon: XCircle, color: "text-red-500", bg: "bg-red-500/10" },
};

export default function BloggerEarnings() {
    const { user } = useAuthStore();
    const {
        totalEarnings, monthlyEarnings, earnings, earningsLoading, payoutRequests,
        setEarnings, setEarningsLoading, setPayoutRequests, avgCPM
    } = useBloggerStore();

    const [payoutOpen, setPayoutOpen] = useState(false);
    const [payoutForm, setPayoutForm] = useState({ method: "payme", account: "", amount: "", password: "" });
    const [payoutLoading, setPayoutLoading] = useState(false);

    useEffect(() => {
        if (!user?.id) return;
        setEarningsLoading(true);
        Promise.all([
            bloggerService.getEarnings(user.id),
            bloggerService.getPayoutRequests(user.id),
        ])
            .then(([e, p]) => {
                setEarnings(e);
                setPayoutRequests(p);
            })
            .catch(() => toast.error("Ma'lumotlar yuklanmadi"))
            .finally(() => setEarningsLoading(false));
    }, [user?.id]);

    const pendingBalance = earnings
        .filter((e) => e.status === "pending")
        .reduce((s, e) => s + e.amount, 0);

    const paidBalance = earnings
        .filter((e) => e.status === "paid")
        .reduce((s, e) => s + e.amount, 0);

    // Analytics Data Prep
    const { monthlyData, sourceData } = useMemo(() => {
        // 6 months chart
        const last6Months = Array.from({ length: 6 }, (_, i) => {
            const d = new Date();
            d.setMonth(d.getMonth() - (5 - i));
            return {
                name: d.toLocaleDateString("uz-UZ", { month: "short" }),
                yearKey: d.toISOString().slice(0, 7),
                amount: 0,
            };
        });

        // Source Distribution
        const sourceMap: Record<string, number> = { post: 0, reel: 0, bonus: 0 };

        earnings.forEach(e => {
            // Month agg
            const k = e.created_at.slice(0, 7);
            const m = last6Months.find(x => x.yearKey === k);
            if (m) m.amount += e.amount || 0;

            // Source agg
            const sourceType = e.source_type?.toLowerCase() || "post";
            if (sourceType.includes("reel")) sourceMap.reel += e.amount || 0;
            else if (sourceType.includes("bonus") || sourceType.includes("campaign")) sourceMap.bonus += e.amount || 0;
            else sourceMap.post += e.amount || 0;
        });

        const sData = [
            { name: "Post Reklama", value: sourceMap.post, fill: "#8b5cf6" },
            { name: "Reel Reklama", value: sourceMap.reel, fill: "#3b82f6" },
            { name: "Bonus / Boshqa", value: sourceMap.bonus, fill: "#10b981" },
        ].filter(d => d.value > 0);

        // Fallback for empty state
        if (sData.length === 0) sData.push({ name: "Post Reklama", value: 1, fill: "#8b5cf6" });

        return { monthlyData: last6Months, sourceData: sData };
    }, [earnings]);

    const handlePayout = async () => {
        if (!user?.id) return;
        const amount = Number(payoutForm.amount);

        if (!payoutForm.account.trim()) return toast.error("To'lov hisobingizni kiriting");
        if (!payoutForm.password.trim()) return toast.error("Xavfsizlik parolini kiriting");
        if (amount < MIN_PAYOUT) return toast.error(`Minimal miqdor: ${MIN_PAYOUT.toLocaleString()} UZS`);
        if (amount > pendingBalance) return toast.error("Hisobingizda yetarli mablag' yo'q");

        setPayoutLoading(true);
        try {
            await bloggerService.requestPayout(user.id, amount, payoutForm.method, payoutForm.account, payoutForm.password);
            toast.success("Pul yechish so'rovi yuborildi! Admin tasdig'ini kuting.");
            setPayoutOpen(false);
            setPayoutForm(p => ({ ...p, amount: "", password: "" }));
            const updated = await bloggerService.getPayoutRequests(user.id);
            setPayoutRequests(updated);
        } catch (err: any) {
            toast.error(err.message || "So'rov yuborishda xatolik");
        } finally {
            setPayoutLoading(false);
        }
    };

    // Calculate Payout preview
    const payoutAmountPreview = Number(payoutForm.amount) || 0;
    const payoutFeePreview = (payoutAmountPreview * PLATFORM_FEE_PCT) / 100;
    const payoutNetPreview = payoutAmountPreview - payoutFeePreview;

    return (
        <>
            <Helmet><title>Daromad | Blogger Panel</title></Helmet>

            <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-black">Daromad va To'lovlar</h1>
                        <p className="text-sm text-muted-foreground mt-1">
                            Tranzaksiyalar va analitika markazi
                        </p>
                    </div>
                    <Button
                        onClick={() => setPayoutOpen(true)}
                        disabled={pendingBalance < MIN_PAYOUT}
                        className="bg-gradient-to-r from-violet-500 to-purple-600 hover:opacity-90 rounded-xl gap-2 font-bold"
                    >
                        <Wallet className="h-4 w-4" /> Pul Yechish
                    </Button>
                </div>

                {/* ════ HERO BALANCE SECTION ════ */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <Card className="col-span-2 border-violet-500/20 bg-gradient-to-br from-violet-500/10 to-purple-500/5 relative overflow-hidden">
                        <div className="absolute right-0 bottom-0 w-32 h-32 bg-violet-500/10 blur-2xl rounded-full translate-x-1/3 translate-y-1/3" />
                        <CardContent className="p-5 relative z-10 flex flex-col justify-center h-full">
                            <p className="text-sm text-muted-foreground font-semibold flex items-center gap-1.5">
                                <Wallet className="h-4 w-4 text-violet-500" /> Mavjud (Yechiladigan) Balans
                            </p>
                            <p className="text-3xl font-black text-foreground mt-2">
                                {pendingBalance.toLocaleString()} <span className="text-lg text-muted-foreground">UZS</span>
                            </p>
                            <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                                <Info className="h-3 w-3" /> Minimum: {MIN_PAYOUT.toLocaleString()} UZS
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="border-border bg-card">
                        <CardContent className="p-5 flex flex-col justify-center h-full">
                            <p className="text-xs text-muted-foreground font-semibold flex items-center gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Jami To'langan
                            </p>
                            <p className="text-xl font-black mt-1">
                                {paidBalance.toLocaleString()} UZS
                            </p>
                        </CardContent>
                    </Card>

                    <div className="space-y-3">
                        <Card className="border-border bg-card h-[calc(50%-6px)]">
                            <CardContent className="p-3 pl-4 flex items-center justify-between h-full">
                                <div>
                                    <p className="text-xs text-muted-foreground font-semibold">Bu oyda</p>
                                    <p className="text-sm font-black">{monthlyEarnings.toLocaleString()} UZS</p>
                                </div>
                                <Clock className="h-5 w-5 text-blue-500 opacity-20 mr-2" />
                            </CardContent>
                        </Card>
                        <Card className="border-border bg-card h-[calc(50%-6px)]">
                            <CardContent className="p-3 pl-4 flex items-center justify-between h-full">
                                <div>
                                    <p className="text-xs text-muted-foreground font-semibold">O'rtacha CPM</p>
                                    <p className="text-sm font-black">{avgCPM.toLocaleString()} UZS</p>
                                </div>
                                <BarChart3 className="h-5 w-5 text-amber-500 opacity-20 mr-2" />
                            </CardContent>
                        </Card>
                    </div>
                </div>

                {/* ════ CHARTS ════ */}
                <div className="grid lg:grid-cols-3 gap-5">
                    {/* 6-Month Earnings Bar Chart */}
                    <Card className="lg:col-span-2 border-border bg-card">
                        <CardHeader className="pb-3 border-b border-border/50">
                            <CardTitle className="text-base font-bold flex items-center gap-2">
                                <BarChart3 className="h-4 w-4 text-violet-500" /> Oylik Daromad Trendi
                            </CardTitle>
                            <CardDescription>So'nggi 6 oy bo'yicha daromad</CardDescription>
                        </CardHeader>
                        <CardContent className="pt-4">
                            <ResponsiveContainer width="100%" height={240}>
                                <ComposedChart data={monthlyData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="earnBarGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8} />
                                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.2} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                                    <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                    <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => v >= 1000 ? `${v / 1000}K` : v} />
                                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(v: number) => [v.toLocaleString() + ' UZS', 'Daromad']} />
                                    <Bar dataKey="amount" name="Daromad" fill="url(#earnBarGrad)" radius={[4, 4, 0, 0]} maxBarSize={50} />
                                    <Line type="monotone" dataKey="amount" stroke="#10b981" strokeWidth={2} dot={{ fill: "#10b981", r: 4 }} activeDot={{ r: 6 }} />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>

                    {/* Revenue Source Donut */}
                    <Card className="border-border bg-card">
                        <CardHeader className="pb-3 border-b border-border/50">
                            <CardTitle className="text-base font-bold flex items-center gap-2">
                                <PieChartIcon className="h-4 w-4 text-blue-500" /> Daromad Manbai
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4 flex flex-col items-center justify-center">
                            <ResponsiveContainer width="100%" height={180}>
                                <PieChart>
                                    <Pie data={sourceData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={4} dataKey="value">
                                        {sourceData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                                    </Pie>
                                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(v: number) => [`${v.toLocaleString()} UZS`, '']} />
                                </PieChart>
                            </ResponsiveContainer>
                            <div className="mt-2 w-full space-y-2">
                                {sourceData.map(s => {
                                    const total = sourceData.reduce((acc, curr) => acc + curr.value, 0) || 1;
                                    const pct = Math.round((s.value / total) * 100);
                                    return (
                                        <div key={s.name} className="flex justify-between items-center text-xs">
                                            <div className="flex items-center gap-1.5">
                                                <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: s.fill }} />
                                                <span className="text-muted-foreground">{s.name}</span>
                                            </div>
                                            <span className="font-bold">{pct}%</span>
                                        </div>
                                    )
                                })}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* ════ HISTORY TABS ════ */}
                <Tabs defaultValue="earnings" className="w-full">
                    <TabsList className="rounded-xl border border-border">
                        <TabsTrigger value="earnings" className="rounded-lg">Daromad tarixi</TabsTrigger>
                        <TabsTrigger value="payouts" className="rounded-lg">To'lov so'rovlari</TabsTrigger>
                    </TabsList>

                    <TabsContent value="earnings" className="mt-4 space-y-3">
                        {earningsLoading ? (
                            <div className="flex items-center justify-center py-16">
                                <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
                            </div>
                        ) : earnings.length === 0 ? (
                            <div className="text-center py-16 bg-accent/30 rounded-xl text-muted-foreground text-sm border border-border/50">
                                Hali daromad yo'q. Video va postlaringiz ommalashganda daromad ko'rina boshlaydi.
                            </div>
                        ) : (
                            earnings.map((e) => <EarningRow key={e.id} item={e} />)
                        )}
                    </TabsContent>

                    <TabsContent value="payouts" className="mt-4 space-y-3">
                        {payoutRequests.length === 0 ? (
                            <div className="text-center py-16 bg-accent/30 rounded-xl text-muted-foreground text-sm border border-border/50">
                                Hali pul yechish so'rovi mavjud emas
                            </div>
                        ) : (
                            payoutRequests.map((r) => <PayoutRow key={r.id} item={r} />)
                        )}
                    </TabsContent>
                </Tabs>
            </div>

            {/* ════ SECURE PAYOUT DIALOG ════ */}
            <Dialog open={payoutOpen} onOpenChange={setPayoutOpen}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <ShieldCheck className="h-5 w-5 text-emerald-500" /> Himoyalangan To'lov Yechish
                        </DialogTitle>
                        <DialogDescription>
                            Pul yechish so'rovingiz avval Administrator tomonidan maxsus xavfsizlik va platforma qoidalariga muvofiqligi bo'yicha tekshiriladi (24-48 soat)
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 mt-2 mb-2">
                        {/* Status Balance */}
                        <div className="bg-violet-500/10 p-4 rounded-xl border border-violet-500/20 text-center">
                            <p className="text-xs text-violet-600 dark:text-violet-400 font-semibold uppercase">Mavjud Balans</p>
                            <p className="text-2xl font-black text-foreground">{pendingBalance.toLocaleString()} UZS</p>
                        </div>

                        {/* Method & Input */}
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <Label className="text-xs text-muted-foreground">To'lov Tizimi</Label>
                                <Select value={payoutForm.method} onValueChange={(v) => setPayoutForm(p => ({ ...p, method: v }))}>
                                    <SelectTrigger className="mt-1 rounded-xl h-9 text-sm font-semibold">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="payme">Payme</SelectItem>
                                        <SelectItem value="click">Click</SelectItem>
                                        <SelectItem value="uzcard">Uzcard/Humo</SelectItem>
                                        <SelectItem value="bank">Bank o'tkazmasi</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label className="text-xs text-muted-foreground">Raqam</Label>
                                <Input
                                    className="mt-1 rounded-xl h-9 text-sm"
                                    placeholder={payoutForm.method === "bank" ? "XXYY" : "8600 XXXX XXXX"}
                                    value={payoutForm.account}
                                    onChange={(e) => setPayoutForm(p => ({ ...p, account: e.target.value }))}
                                />
                            </div>
                        </div>

                        {/* Amount */}
                        <div>
                            <Label className="text-xs text-muted-foreground">Yechilmoqchi bo'lgan miqdor (UZS)</Label>
                            <Input
                                className="mt-1 rounded-xl font-mono text-lg"
                                type="number"
                                placeholder={`Min: ${MIN_PAYOUT.toLocaleString()}`}
                                value={payoutForm.amount}
                                onChange={(e) => setPayoutForm(p => ({ ...p, amount: e.target.value }))}
                            />
                        </div>

                        {/* Receipt Calculation Box */}
                        {payoutAmountPreview >= MIN_PAYOUT && payoutAmountPreview <= pendingBalance && (
                            <div className="bg-accent/40 rounded-xl p-3 border border-border/60 space-y-2">
                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">O'tkazma summasi</span>
                                    <span className="font-mono">{payoutAmountPreview.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between text-sm text-rose-500">
                                    <span>Platforma komissiyasi ({PLATFORM_FEE_PCT}%)</span>
                                    <span className="font-mono">-{payoutFeePreview.toLocaleString()}</span>
                                </div>
                                <div className="border-t border-border/50 pt-2 flex justify-between font-bold">
                                    <span>Sof tushadigan daromad</span>
                                    <span className="font-mono text-emerald-500">{payoutNetPreview.toLocaleString()}</span>
                                </div>
                            </div>
                        )}

                        {/* 2FA Password */}
                        <div>
                            <Label className="text-xs text-muted-foreground">Xavfsizlik Paroli</Label>
                            <Input
                                className="mt-1 rounded-xl"
                                type="password"
                                placeholder="Tizimga kirish parolingiz"
                                value={payoutForm.password}
                                onChange={(e) => setPayoutForm((p) => ({ ...p, password: e.target.value }))}
                            />
                        </div>
                    </div>

                    <Button
                        className="w-full rounded-xl bg-gradient-to-r from-violet-500 to-purple-600 hover:opacity-90 font-bold"
                        onClick={handlePayout}
                        disabled={payoutLoading || payoutAmountPreview < MIN_PAYOUT || !payoutForm.password || !payoutForm.account}
                    >
                        {payoutLoading ? (
                            <><Loader2 className="h-4 w-4 animate-spin mr-2" /> So'rov Yuborilmoqda...</>
                        ) : (
                            "Tasdiqlash va So'rov Yuborish"
                        )}
                    </Button>
                </DialogContent>
            </Dialog>
        </>
    );
}

function EarningRow({ item }: { item: BloggerEarning }) {
    const cfg = statusConfig[item.status] || statusConfig.pending;
    const Icon = cfg.icon;
    const sourceLabel = item.source_type?.toLowerCase().includes("reel") ? "Reel Kontent Reklamasi"
        : item.source_type?.toLowerCase().includes("bonus") ? "Bonus / Kampaniya"
            : "Post Reklama Daromadi";

    return (
        <Card className="border-border bg-card hover:bg-accent/20 transition-colors">
            <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center shrink-0", cfg.bg)}>
                        <Icon className={cn("h-5 w-5", cfg.color)} />
                    </div>
                    <div>
                        <p className="text-sm font-semibold text-foreground">{sourceLabel}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            {item.views_count ? `${item.views_count.toLocaleString()} ko'rish • ` : ""}
                            {new Date(item.created_at).toLocaleDateString("uz-UZ", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </p>
                    </div>
                </div>
                <div className="text-right">
                    <p className="font-black text-emerald-500">+{item.amount.toLocaleString()} UZS</p>
                    <Badge variant="secondary" className={cn("text-[10px] mt-1 border-0 shadow-none", cfg.bg, cfg.color)}>
                        {cfg.label}
                    </Badge>
                </div>
            </CardContent>
        </Card>
    );
}

function PayoutRow({ item }: { item: BloggerPayoutRequest }) {
    const cfg = statusConfig[item.status] || statusConfig.pending;
    const Icon = cfg.icon;
    const feeInfo = (item as any).fee_amount ? `(Qolgan sof: ${(item as any).net_amount?.toLocaleString()} UZS)` : "";

    return (
        <Card className="border-border bg-card hover:bg-accent/20 transition-colors">
            <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center shrink-0", cfg.bg)}>
                        <Icon className={cn("h-5 w-5", cfg.color)} />
                    </div>
                    <div className="max-w-[200px] sm:max-w-md">
                        <p className="text-sm font-semibold text-foreground">Pul yechish (Yangi)</p>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                            {item.payment_method.toUpperCase()} orqali • {new Date(item.created_at).toLocaleDateString("uz-UZ", { month: "short", day: "numeric" })}
                        </p>
                        {item.admin_note && (
                            <p className="text-[10px] text-muted-foreground mt-1 italic border-l-2 border-border pl-2 truncate">"{item.admin_note}"</p>
                        )}
                        {feeInfo && <p className="text-[10px] text-emerald-500 mt-0.5 font-medium">{feeInfo}</p>}
                    </div>
                </div>
                <div className="text-right shrink-0">
                    <p className="font-black text-foreground">{item.amount.toLocaleString()} UZS</p>
                    <Badge variant="secondary" className={cn("text-[10px] mt-1 border-0 shadow-none", cfg.bg, cfg.color)}>
                        {cfg.label}
                    </Badge>
                </div>
            </CardContent>
        </Card>
    );
}
