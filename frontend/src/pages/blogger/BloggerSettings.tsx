import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import {
    CheckCircle2, Clock, XCircle, Loader2, Sparkles,
    CreditCard, Wallet, Landmark, AlertCircle, ChevronRight,
    Shield, Settings, User,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { useBloggerStore } from "@/store/bloggerStore";
import { bloggerService } from "@/services/api/blogger";
import { toast } from "sonner";
import type { MonetizationApplication } from "@/store/bloggerStore";

const statusConfig: Record<string, { label: string; icon: any; color: string; bg: string; desc: string }> = {
    pending: {
        label: "Ko'rib chiqilmoqda",
        icon: Clock,
        color: "text-amber-500",
        bg: "bg-amber-500/10",
        desc: "Arizangiz admin tomonidan ko'rib chiqilmoqda. 1-3 kun ichida javob beriladi.",
    },
    approved: {
        label: "Tasdiqlangan",
        icon: CheckCircle2,
        color: "text-emerald-500",
        bg: "bg-emerald-500/10",
        desc: "Monetizatsiya tasdiqlandi! Postlaringizga reklama qo'yilsa daromad olasiz.",
    },
    rejected: {
        label: "Rad etildi",
        icon: XCircle,
        color: "text-red-500",
        bg: "bg-red-500/10",
        desc: "Arizangiz rad etildi. Qaytadan ariza tashlashingiz mumkin.",
    },
};

export default function BloggerSettings() {
    const { user } = useAuthStore();
    const navigate = useNavigate();
    const { monetizationApp, monetizationLoading, setMonetizationApp, setMonetizationLoading } = useBloggerStore();
    const [form, setForm] = useState({
        payment_method: "payme",
        payment_account: "",
        bank_name: "",
        reason: "",
    });
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!user?.id) return;
        setMonetizationLoading(true);
        bloggerService
            .getMonetizationStatus(user.id)
            .then((app) => {
                setMonetizationApp(app);
                if (app) {
                    setForm({
                        payment_method: app.payment_method || "payme",
                        payment_account: app.payment_account || "",
                        bank_name: app.bank_name || "",
                        reason: app.reason || "",
                    });
                }
            })
            .catch(() => {})
            .finally(() => setMonetizationLoading(false));
    }, [user?.id]);

    const handleApply = async () => {
        if (!user?.id) return;
        if (!form.payment_account.trim()) {
            toast.error("To'lov hisobing raqamini kiriting");
            return;
        }
        setSubmitting(true);
        try {
            const app = await bloggerService.applyForMonetization(user.id, form);
            setMonetizationApp(app as MonetizationApplication);
            toast.success("Ariza muvaffaqiyatli yuborildi!");
        } catch {
            toast.error("Ariza yuborishda xatolik yuz berdi");
        } finally {
            setSubmitting(false);
        }
    };

    const canReapply = monetizationApp?.status === "rejected";
    const hasActiveApp = monetizationApp && monetizationApp.status !== "rejected";

    return (
        <>
            <Helmet>
                <title>Sozlamalar | Blogger Panel</title>
            </Helmet>

            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-black">Sozlamalar</h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Monetizatsiya va profil sozlamalari
                    </p>
                </div>

                <Tabs defaultValue="monetization">
                    <TabsList className="rounded-xl">
                        <TabsTrigger value="monetization" className="gap-2">
                            <Sparkles className="h-3.5 w-3.5" />
                            Monetizatsiya
                        </TabsTrigger>
                        <TabsTrigger value="profile" className="gap-2">
                            <User className="h-3.5 w-3.5" />
                            Profil
                        </TabsTrigger>
                    </TabsList>

                    {/* Monetizatsiya Tab */}
                    <TabsContent value="monetization" className="mt-6 space-y-6">

                        {/* Nima bu? */}
                        <Card className="border-violet-500/20 bg-gradient-to-br from-violet-500/5 to-purple-500/5">
                            <CardContent className="p-5">
                                <div className="flex items-start gap-4">
                                    <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shrink-0">
                                        <Sparkles className="h-6 w-6 text-white" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-foreground">Blogger Monetizatsiyasi</h3>
                                        <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                                            Postlaringizda reklama chiqib, ko'rishlar soniga qarab daromad olasiz.
                                            Sellerlar mahsulotlari uchun reklama joylashtiradi — ko'rish boshlanganida
                                            sizning hisobingizga pul o'tadi.
                                        </p>
                                        <div className="flex flex-wrap gap-2 mt-3">
                                            <Badge className="bg-violet-500/10 text-violet-500 border-0 text-xs">
                                                100% daromad sizga
                                            </Badge>
                                            <Badge className="bg-emerald-500/10 text-emerald-500 border-0 text-xs">
                                                Ko'rishlar bo'yicha to'lov
                                            </Badge>
                                            <Badge className="bg-blue-500/10 text-blue-500 border-0 text-xs">
                                                Har hafta payout
                                            </Badge>
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Holat */}
                        {monetizationLoading ? (
                            <div className="flex items-center justify-center py-10">
                                <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
                            </div>
                        ) : hasActiveApp ? (
                            <ApplicationStatus app={monetizationApp!} />
                        ) : (
                            <ApplicationForm
                                form={form}
                                setForm={setForm}
                                onSubmit={handleApply}
                                submitting={submitting}
                                isReapply={canReapply}
                                prevApp={monetizationApp}
                            />
                        )}
                    </TabsContent>

                    {/* Profil Tab */}
                    <TabsContent value="profile" className="mt-6">
                        <Card className="border-border bg-card">
                            <CardContent className="p-6">
                                <div className="flex items-center gap-4">
                                    <div className="h-12 w-12 rounded-xl bg-violet-500/10 flex items-center justify-center">
                                        <Settings className="h-6 w-6 text-violet-500" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="font-semibold">Profil sozlamalari</p>
                                        <p className="text-sm text-muted-foreground">Asosiy profil sahifasida tahrirlang</p>
                                    </div>
                                    <Button
                                        variant="outline"
                                        className="rounded-xl gap-2"
                                        onClick={() => navigate("/profile/edit")}
                                    >
                                        O'tish <ChevronRight className="h-4 w-4" />
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>
        </>
    );
}

function ApplicationStatus({ app }: { app: MonetizationApplication }) {
    const cfg = statusConfig[app.status];
    const Icon = cfg.icon;

    return (
        <Card className={`border-border bg-card`}>
            <CardContent className="p-6">
                <div className="flex items-start gap-4">
                    <div className={`h-12 w-12 rounded-xl ${cfg.bg} flex items-center justify-center shrink-0`}>
                        <Icon className={`h-6 w-6 ${cfg.color}`} />
                    </div>
                    <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-bold">Ariza holati</h3>
                            <Badge className={`${cfg.bg} ${cfg.color} border-0 text-xs`}>
                                {cfg.label}
                            </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">{cfg.desc}</p>
                        {app.admin_note && (
                            <div className="mt-3 p-3 rounded-lg bg-accent border border-border">
                                <p className="text-xs font-semibold text-muted-foreground mb-1">Admin izohi:</p>
                                <p className="text-sm">{app.admin_note}</p>
                            </div>
                        )}
                        {app.status === "approved" && (
                            <div className="mt-4 grid grid-cols-2 gap-3">
                                <div className="p-3 rounded-lg bg-accent">
                                    <p className="text-xs text-muted-foreground">To'lov usuli</p>
                                    <p className="font-semibold text-sm mt-0.5 capitalize">{app.payment_method}</p>
                                </div>
                                <div className="p-3 rounded-lg bg-accent">
                                    <p className="text-xs text-muted-foreground">Hisob</p>
                                    <p className="font-semibold text-sm mt-0.5">{app.payment_account}</p>
                                </div>
                            </div>
                        )}
                        {app.status === "approved" && !app.is_monetization_enabled && (
                            <div className="mt-3 flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                                <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
                                <p className="text-xs text-red-500">
                                    Monetizatsiya admin tomonidan vaqtincha to'xtatilgan
                                </p>
                            </div>
                        )}
                        <p className="text-xs text-muted-foreground mt-3">
                            Ariza sanasi: {new Date(app.created_at).toLocaleDateString("uz-UZ")}
                        </p>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

function ApplicationForm({
    form,
    setForm,
    onSubmit,
    submitting,
    isReapply,
    prevApp,
}: {
    form: any;
    setForm: (fn: (p: any) => any) => void;
    onSubmit: () => void;
    submitting: boolean;
    isReapply: boolean;
    prevApp: MonetizationApplication | null;
}) {
    return (
        <Card className="border-border bg-card">
            <CardHeader>
                <CardTitle className="text-base font-bold">
                    {isReapply ? "Qayta ariza tashlash" : "Monetizatsiya uchun ariza"}
                </CardTitle>
                <CardDescription>
                    Barcha maydonlarni to'ldiring. Admin 1-3 kun ichida ko'rib chiqadi.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
                {isReapply && prevApp?.admin_note && (
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                        <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                        <div>
                            <p className="text-xs font-semibold text-red-500">Rad etish sababi:</p>
                            <p className="text-sm mt-0.5">{prevApp.admin_note}</p>
                        </div>
                    </div>
                )}

                <div>
                    <Label className="font-semibold">To'lov usuli</Label>
                    <Select
                        value={form.payment_method}
                        onValueChange={(v) => setForm((p: any) => ({ ...p, payment_method: v }))}
                    >
                        <SelectTrigger className="mt-1.5 rounded-xl">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="payme">
                                <div className="flex items-center gap-2">
                                    <CreditCard className="h-4 w-4 text-blue-500" />Payme
                                </div>
                            </SelectItem>
                            <SelectItem value="click">
                                <div className="flex items-center gap-2">
                                    <Wallet className="h-4 w-4 text-green-500" />Click
                                </div>
                            </SelectItem>
                            <SelectItem value="bank">
                                <div className="flex items-center gap-2">
                                    <Landmark className="h-4 w-4 text-amber-500" />Bank o'tkazmasi
                                </div>
                            </SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                <div>
                    <Label className="font-semibold">
                        {form.payment_method === "bank" ? "Bank hisob raqami (IBAN)" : "Telefon raqami yoki karta"}
                    </Label>
                    <Input
                        className="mt-1.5 rounded-xl"
                        placeholder={form.payment_method === "bank" ? "UZ00 0000 0000 0000 0000 0000" : "+998 XX XXX XX XX"}
                        value={form.payment_account}
                        onChange={(e) => setForm((p: any) => ({ ...p, payment_account: e.target.value }))}
                    />
                </div>

                {form.payment_method === "bank" && (
                    <div>
                        <Label className="font-semibold">Bank nomi</Label>
                        <Input
                            className="mt-1.5 rounded-xl"
                            placeholder="Masalan: Kapitalbank, Uzum Bank..."
                            value={form.bank_name}
                            onChange={(e) => setForm((p: any) => ({ ...p, bank_name: e.target.value }))}
                        />
                    </div>
                )}

                <div>
                    <Label className="font-semibold">Ariza sababi (ixtiyoriy)</Label>
                    <Textarea
                        className="mt-1.5 rounded-xl resize-none"
                        placeholder="O'zingiz haqingizda qisqacha: nechta obunachingiz bor, qanday kontent yaratayapsiz..."
                        rows={3}
                        value={form.reason}
                        onChange={(e) => setForm((p: any) => ({ ...p, reason: e.target.value }))}
                    />
                </div>

                <Button
                    className="w-full rounded-xl bg-gradient-to-r from-violet-500 to-purple-600 hover:opacity-90 gap-2"
                    onClick={onSubmit}
                    disabled={submitting}
                >
                    {submitting ? (
                        <><Loader2 className="h-4 w-4 animate-spin" />Yuborilmoqda...</>
                    ) : (
                        <><Sparkles className="h-4 w-4" />{isReapply ? "Qayta ariza yuborish" : "Ariza yuborish"}</>
                    )}
                </Button>

                <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/50">
                    <Shield className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                    <p className="text-xs text-muted-foreground">
                        Ma'lumotlaringiz xavfsiz saqlanadi va faqat payout uchun ishlatiladi.
                    </p>
                </div>
            </CardContent>
        </Card>
    );
}
