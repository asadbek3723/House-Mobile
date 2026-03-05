import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import {
    DollarSign, Clock, CheckCircle2, XCircle, Loader2,
    CreditCard, Landmark, Wallet, ArrowUpRight, AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useAuthStore } from "@/store/authStore";
import { useBloggerStore } from "@/store/bloggerStore";
import { bloggerService } from "@/services/api/blogger";
import { toast } from "sonner";
import type { BloggerEarning, BloggerPayoutRequest } from "@/store/bloggerStore";

const MIN_PAYOUT = 50000;

const statusConfig = {
    pending: { label: "Kutilmoqda", icon: Clock, color: "text-amber-500", bg: "bg-amber-500/10" },
    paid: { label: "To'landi", icon: CheckCircle2, color: "text-emerald-500", bg: "bg-emerald-500/10" },
    rejected: { label: "Rad etildi", icon: XCircle, color: "text-red-500", bg: "bg-red-500/10" },
};

export default function BloggerEarnings() {
    const { user } = useAuthStore();
    const { totalEarnings, monthlyEarnings, earnings, earningsLoading, payoutRequests,
        setEarnings, setEarningsLoading, setPayoutRequests } = useBloggerStore();
    const [payoutOpen, setPayoutOpen] = useState(false);
    const [payoutForm, setPayoutForm] = useState({ method: "payme", account: "", amount: "" });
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

    const handlePayout = async () => {
        if (!user?.id) return;
        const amount = Number(payoutForm.amount);
        if (!payoutForm.account.trim()) {
            toast.error("To'lov hisobingizni kiriting");
            return;
        }
        if (amount < MIN_PAYOUT) {
            toast.error(`Minimal miqdor: ${MIN_PAYOUT.toLocaleString()} UZS`);
            return;
        }
        if (amount > pendingBalance) {
            toast.error("Hisobingizda yetarli mablag' yo'q");
            return;
        }
        setPayoutLoading(true);
        try {
            await bloggerService.requestPayout(user.id, amount, payoutForm.method, payoutForm.account);
            toast.success("Payout so'rovi yuborildi! Admin ko'rib chiqadi.");
            setPayoutOpen(false);
            const updated = await bloggerService.getPayoutRequests(user.id);
            setPayoutRequests(updated);
        } catch {
            toast.error("So'rov yuborishda xatolik");
        } finally {
            setPayoutLoading(false);
        }
    };

    const methodIcons = {
        payme: CreditCard,
        click: Wallet,
        bank: Landmark,
    };

    return (
        <>
            <Helmet>
                <title>Daromad | Blogger Panel</title>
            </Helmet>

            <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-black">Daromad va To'lovlar</h1>
                        <p className="text-sm text-muted-foreground mt-1">
                            Post reklamalaridan olingan daromadlar
                        </p>
                    </div>
                    <Button
                        onClick={() => setPayoutOpen(true)}
                        disabled={pendingBalance < MIN_PAYOUT}
                        className="bg-gradient-to-r from-violet-500 to-purple-600 hover:opacity-90 rounded-xl gap-2"
                    >
                        <ArrowUpRight className="h-4 w-4" />
                        Pul yechish
                    </Button>
                </div>

                {/* Balance Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Card className="border-violet-500/20 bg-gradient-to-br from-violet-500/10 to-purple-500/10">
                        <CardContent className="p-5">
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-xl bg-violet-500/20 flex items-center justify-center">
                                    <Wallet className="h-5 w-5 text-violet-500" />
                                </div>
                                <div>
                                    <p className="text-xs text-muted-foreground font-semibold">Mavjud balans</p>
                                    <p className="text-xl font-black">{pendingBalance.toLocaleString()} UZS</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-border bg-card">
                        <CardContent className="p-5">
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                                </div>
                                <div>
                                    <p className="text-xs text-muted-foreground font-semibold">Jami to'langan</p>
                                    <p className="text-xl font-black">
                                        {earnings.filter((e) => e.status === "paid").reduce((s, e) => s + e.amount, 0).toLocaleString()} UZS
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-border bg-card">
                        <CardContent className="p-5">
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                                    <DollarSign className="h-5 w-5 text-blue-500" />
                                </div>
                                <div>
                                    <p className="text-xs text-muted-foreground font-semibold">Bu oyda</p>
                                    <p className="text-xl font-black">{monthlyEarnings.toLocaleString()} UZS</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {pendingBalance < MIN_PAYOUT && (
                    <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
                        <AlertCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                        <div>
                            <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                                Minimal payout miqdori: {MIN_PAYOUT.toLocaleString()} UZS
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                Balansingiz yetarli bo'lganda pul yechish tugmasi faollashadi
                            </p>
                        </div>
                    </div>
                )}

                {/* History Tabs */}
                <Tabs defaultValue="earnings">
                    <TabsList className="rounded-xl">
                        <TabsTrigger value="earnings">Daromad tarixi</TabsTrigger>
                        <TabsTrigger value="payouts">Payout so'rovlar</TabsTrigger>
                    </TabsList>

                    <TabsContent value="earnings" className="mt-4 space-y-3">
                        {earningsLoading ? (
                            <div className="flex items-center justify-center py-16">
                                <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
                            </div>
                        ) : earnings.length === 0 ? (
                            <div className="text-center py-16 text-muted-foreground text-sm">
                                Hali daromad yo'q. Postlaringizga reklama qo'yilganda daromad keladi.
                            </div>
                        ) : (
                            earnings.map((e) => <EarningRow key={e.id} item={e} />)
                        )}
                    </TabsContent>

                    <TabsContent value="payouts" className="mt-4 space-y-3">
                        {payoutRequests.length === 0 ? (
                            <div className="text-center py-16 text-muted-foreground text-sm">
                                Hali payout so'rovi yo'q
                            </div>
                        ) : (
                            payoutRequests.map((r) => <PayoutRow key={r.id} item={r} />)
                        )}
                    </TabsContent>
                </Tabs>
            </div>

            {/* Payout Dialog */}
            <Dialog open={payoutOpen} onOpenChange={setPayoutOpen}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <DialogTitle>Pul yechish so'rovi</DialogTitle>
                        <DialogDescription>
                            So'rovingiz admin tomonidan ko'rib chiqiladi (24-48 soat)
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 mt-2">
                        <div>
                            <Label className="text-sm font-semibold">To'lov usuli</Label>
                            <Select
                                value={payoutForm.method}
                                onValueChange={(v) => setPayoutForm((p) => ({ ...p, method: v }))}
                            >
                                <SelectTrigger className="mt-1.5 rounded-xl">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="payme">Payme</SelectItem>
                                    <SelectItem value="click">Click</SelectItem>
                                    <SelectItem value="bank">Bank o'tkazmasi</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div>
                            <Label className="text-sm font-semibold">
                                {payoutForm.method === "bank" ? "Bank hisob raqami" : "Telefon / Karta raqami"}
                            </Label>
                            <Input
                                className="mt-1.5 rounded-xl"
                                placeholder={payoutForm.method === "bank" ? "IBAN yoki hisob raqami" : "+998 XX XXX XX XX"}
                                value={payoutForm.account}
                                onChange={(e) => setPayoutForm((p) => ({ ...p, account: e.target.value }))}
                            />
                        </div>
                        <div>
                            <Label className="text-sm font-semibold">
                                Miqdor (UZS) — Mavjud: {pendingBalance.toLocaleString()}
                            </Label>
                            <Input
                                className="mt-1.5 rounded-xl"
                                type="number"
                                placeholder={`Minimum ${MIN_PAYOUT.toLocaleString()} UZS`}
                                value={payoutForm.amount}
                                onChange={(e) => setPayoutForm((p) => ({ ...p, amount: e.target.value }))}
                            />
                        </div>
                        <Button
                            className="w-full rounded-xl bg-gradient-to-r from-violet-500 to-purple-600 hover:opacity-90"
                            onClick={handlePayout}
                            disabled={payoutLoading}
                        >
                            {payoutLoading ? (
                                <><Loader2 className="h-4 w-4 animate-spin mr-2" />Yuborilmoqda...</>
                            ) : (
                                "So'rov yuborish"
                            )}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

function EarningRow({ item }: { item: BloggerEarning }) {
    const cfg = statusConfig[item.status];
    const Icon = cfg.icon;
    return (
        <Card className="border-border bg-card">
            <CardContent className="p-4">
                <div className="flex items-center gap-4">
                    <div className={`h-10 w-10 rounded-xl ${cfg.bg} flex items-center justify-center shrink-0`}>
                        <Icon className={`h-5 w-5 ${cfg.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold">Post Reklama</p>
                        <p className="text-xs text-muted-foreground">
                            {item.views_count} ko'rish • {new Date(item.created_at).toLocaleDateString("uz-UZ")}
                        </p>
                    </div>
                    <div className="text-right shrink-0">
                        <p className="font-bold text-emerald-500">+{item.amount.toLocaleString()} UZS</p>
                        <Badge variant="secondary" className={`text-[10px] ${cfg.bg} ${cfg.color} border-0`}>
                            {cfg.label}
                        </Badge>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

function PayoutRow({ item }: { item: BloggerPayoutRequest }) {
    const cfg = statusConfig[item.status];
    const Icon = cfg.icon;
    return (
        <Card className="border-border bg-card">
            <CardContent className="p-4">
                <div className="flex items-center gap-4">
                    <div className={`h-10 w-10 rounded-xl ${cfg.bg} flex items-center justify-center shrink-0`}>
                        <Icon className={`h-5 w-5 ${cfg.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold">Payout so'rovi</p>
                        <p className="text-xs text-muted-foreground">
                            {item.payment_method.toUpperCase()} • {new Date(item.created_at).toLocaleDateString("uz-UZ")}
                        </p>
                        {item.admin_note && (
                            <p className="text-xs text-muted-foreground mt-0.5 italic">"{item.admin_note}"</p>
                        )}
                    </div>
                    <div className="text-right shrink-0">
                        <p className="font-bold">{item.amount.toLocaleString()} UZS</p>
                        <Badge variant="secondary" className={`text-[10px] ${cfg.bg} ${cfg.color} border-0`}>
                            {cfg.label}
                        </Badge>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
