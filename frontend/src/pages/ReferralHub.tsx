import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { affiliateService, type AffiliateDashboard, type AffiliateReferral } from "@/services/api/referral";
import { featureFlagsService } from "@/services/api/featureFlags";
import {
    Gift,
    Users,
    Copy,
    Share2,
    Clock,
    CheckCircle2,
    ShieldCheck,
    AlertTriangle,
    ChevronLeft,
    ChevronDown,
    ChevronUp,
    Ticket,
    ShoppingCart,
    UserPlus,
    BadgePercent,
    CircleAlert,
    Phone,
    Info,
} from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { cn, formatCurrency } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/authStore";
import { Button } from "@/components/ui/button";

// ───── Constants ─────────────────────────────────────────────────────────────
const BONUS_AMOUNT = 50_000;        // UZS discount given to referrer
const MIN_PURCHASE = 500_000;      // UZS minimum purchase by referred user

// ───── FAQ Item ───────────────────────────────────────────────────────────────
function FAQItem({ q, a }: { q: string; a: string }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="border border-border rounded-xl overflow-hidden">
            <button
                onClick={() => setOpen(v => !v)}
                className="w-full flex items-center justify-between px-4 py-3.5 gap-3 text-left bg-card hover:bg-muted/50 transition-colors"
            >
                <span className="text-sm font-semibold text-foreground leading-snug">{q}</span>
                {open ? <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />}
            </button>
            <AnimatePresence>
                {open && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                    >
                        <p className="px-4 py-3 text-sm text-muted-foreground leading-relaxed border-t border-border bg-muted/30">{a}</p>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

// ───── Status badge config ────────────────────────────────────────────────────
const statusConfig = {
    pending: { label: "Kutilmoqda", icon: Clock, cls: "text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-400/10" },
    registered: { label: "Ro'yxatdan o'tdi", icon: UserPlus, cls: "text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-400/10" },
    phone_verified: { label: "Tasdiqlangan", icon: Phone, cls: "text-cyan-600 dark:text-cyan-400 bg-cyan-100 dark:bg-cyan-400/10" },
    active: { label: "500K+ xarid qildi", icon: CheckCircle2, cls: "text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-400/10" },
    expired: { label: "Muddati o'tdi", icon: AlertTriangle, cls: "text-muted-foreground bg-muted" },
    flagged: { label: "Ko'rib chiqilmoqda", icon: ShieldCheck, cls: "text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-400/10" },
} as const;

// ─────────────────────────────────────────────────────────────────────────────
export default function ReferralHub() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    useAuthStore();

    const [loading, setLoading] = useState(true);
    const [referralCode, setReferralCode] = useState("");
    const [referralLink, setReferralLink] = useState("");
    const [dashboard, setDashboard] = useState<AffiliateDashboard | null>(null);
    const [referrals, setReferrals] = useState<AffiliateReferral[]>([]);
    const [activeTab, setActiveTab] = useState<"guide" | "referrals">("guide");

    useEffect(() => { loadData(); }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            const flags = await featureFlagsService.getAllFlags();
            const flag = flags.find(f => f.key === "referrals");
            if (flag && !flag.is_enabled) { navigate("/"); return; }

            const [code, link, dash, refs] = await Promise.all([
                affiliateService.getMyReferralCode(),
                affiliateService.getReferralLink(),
                affiliateService.getDashboard(),
                affiliateService.getMyReferrals(),
            ]);
            setReferralCode(code);
            setReferralLink(link);
            setDashboard(dash);
            setReferrals(refs);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(referralLink);
            toast.success("Havola nusxalandi!");
        } catch {
            toast.error("Nusxalab bo'lmadi");
        }
    };

    const shareLink = async () => {
        const text = `🎁 House Mobile'ga do'stingizni taklif qiling!\n\n` +
            `Bir do'stingiz 500 000 so'mlik xarid qilsa, siz 50 000 so'm chegirma olasiz!\n\n` +
            `Ro'yxatdan o'ting: ${referralLink}`;
        if (navigator.share) {
            try { await navigator.share({ title: "House Mobile Taklif", text, url: referralLink }); }
            catch { /* cancelled */ }
        } else {
            await navigator.clipboard.writeText(referralLink);
            toast.success("Havola nusxalandi!");
        }
    };

    if (loading) return (
        <div className="min-h-screen bg-background flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
                <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
                <p className="text-sm text-muted-foreground">Yuklanmoqda...</p>
            </div>
        </div>
    );

    const activeReferrals = referrals.filter(r => r.status === "active").length;
    const pendingReferrals = referrals.filter(r => r.status !== "active" && r.status !== "expired").length;
    const earnedDiscount = activeReferrals * BONUS_AMOUNT;

    return (
        <div className="min-h-screen bg-background pb-28 md:pb-10 md:pt-16">
            <div className="max-w-4xl mx-auto px-4">

                {/* ── Header ─────────────────────────────────────────────── */}
                <div className="flex items-center gap-3 pt-14 md:pt-6 pb-5">
                    <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full shrink-0" onClick={() => navigate(-1)}>
                        <ChevronLeft className="h-5 w-5" />
                    </Button>
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-2xl bg-primary/10 text-primary">
                            <Gift className="h-6 w-6" />
                        </div>
                        <div>
                            <h1 className="text-xl font-black text-foreground leading-tight">Taklif & Chegirma</h1>
                            <p className="text-xs text-muted-foreground">Do'st taklif qiling — chegirma oling</p>
                        </div>
                    </div>
                </div>

                {/* ── Main Layout ─────────────────────────────────────────── */}
                <div className="md:grid md:grid-cols-[1fr_320px] md:gap-6 md:items-start">

                    {/* LEFT: main content */}
                    <div className="space-y-4">

                        {/* Hero Banner */}
                        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/90 to-primary p-6 text-primary-foreground shadow-xl">
                            <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full bg-white/10 blur-2xl" />
                            <div className="absolute -bottom-6 -left-6 w-24 h-24 rounded-full bg-white/10 blur-xl" />
                            <div className="relative space-y-3">
                                <div className="flex items-center gap-2">
                                    <BadgePercent className="h-6 w-6" />
                                    <span className="text-sm font-bold uppercase tracking-widest opacity-80">Chegirma dasturi</span>
                                </div>
                                <div>
                                    <p className="text-4xl font-black tracking-tight">50 000 so'm</p>
                                    <p className="text-sm opacity-80 mt-1">Har bir faol referal uchun chegirma</p>
                                </div>
                                <div className="inline-flex items-center gap-2 bg-white/20 rounded-xl px-3 py-2 text-sm font-semibold">
                                    <ShoppingCart className="h-4 w-4" />
                                    Do'stingiz 500 000 so'm xarid qilsa faollashadi
                                </div>
                            </div>
                        </div>

                        {/* Stats */}
                        <div className="grid grid-cols-3 gap-2">
                            {[
                                { label: "Jami taklif", value: referrals.length, cls: "text-foreground" },
                                { label: "Faol (500K+)", value: activeReferrals, cls: "text-emerald-600 dark:text-emerald-400" },
                                { label: "Chegirma (so'm)", value: earnedDiscount.toLocaleString("uz"), cls: "text-primary" },
                            ].map((s, i) => (
                                <div key={i} className="bg-card border border-border rounded-xl p-3 text-center">
                                    <p className={cn("text-xl font-black leading-tight", s.cls)}>{s.value}</p>
                                    <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{s.label}</p>
                                </div>
                            ))}
                        </div>

                        {/* Mobile referral code */}
                        <div className="md:hidden bg-card border border-border rounded-2xl p-4">
                            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3">Sizning havolangiz</p>
                            <div className="flex items-center gap-2 mb-2">
                                <div className="flex-1 bg-muted rounded-xl px-3 py-2.5 font-mono text-base font-black text-primary tracking-wider text-center">
                                    {referralCode}
                                </div>
                                <button onClick={copyLink} className="p-2.5 rounded-xl bg-muted hover:bg-muted/70 text-muted-foreground transition-all active:scale-95">
                                    <Copy className="h-5 w-5" />
                                </button>
                                <button onClick={shareLink} className="p-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground transition-all active:scale-95">
                                    <Share2 className="h-5 w-5" />
                                </button>
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className="flex bg-muted rounded-xl p-1 gap-1">
                            {[
                                { key: "guide" as const, label: "Qo'llanma", icon: Info },
                                { key: "referrals" as const, label: `Do'stlarim (${referrals.length})`, icon: Users },
                            ].map(tab => (
                                <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                                    className={cn(
                                        "flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition-all",
                                        activeTab === tab.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                                    )}>
                                    <tab.icon className="h-3.5 w-3.5" />
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        <AnimatePresence mode="wait">

                            {/* ── GUIDE TAB ──────────────────────────────── */}
                            {activeTab === "guide" && (
                                <motion.div key="guide" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                                    className="space-y-4">

                                    {/* Step-by-step */}
                                    <div className="bg-card border border-border rounded-2xl p-5">
                                        <h2 className="text-sm font-black text-foreground mb-4">📋 Qanday ishlaydi?</h2>
                                        <div className="space-y-4">
                                            {[
                                                {
                                                    step: "1",
                                                    color: "bg-blue-500",
                                                    icon: <Share2 className="h-4 w-4 text-white" />,
                                                    title: "Havolangizni ulashing",
                                                    desc: "Yuqoridagi shaxsiy havolangizni do'stlaringizga yuboring — Telegram, Instagram yoki WhatsApp orqali.",
                                                },
                                                {
                                                    step: "2",
                                                    color: "bg-indigo-500",
                                                    icon: <UserPlus className="h-4 w-4 text-white" />,
                                                    title: "Do'stingiz ro'yxatdan o'tadi",
                                                    desc: "Do'stingiz sizning havolangiz orqali House Mobile'ga kiradi va ro'yxatdan o'tadi. Ayni shu paytdan boshlab u sizning do'stingiz (referalingiz) sifatida tizimda saqlanadi.",
                                                },
                                                {
                                                    step: "3",
                                                    color: "bg-amber-500",
                                                    icon: <ShoppingCart className="h-4 w-4 text-white" />,
                                                    title: "Do'stingiz 500 000 so'm xarid qiladi",
                                                    desc: "Do'stingiz House Mobile'dan jami 500 000 so'm yoki undan ko'proq qiymatdagi xaridlarni amalga oshirishi kerak. Bu bir marta bo'lishi shart emas — birlashgan xaridlari 500 000 so'mdan o'tsa ham shartni bajardi.",
                                                },
                                                {
                                                    step: "4",
                                                    color: "bg-emerald-500",
                                                    icon: <Ticket className="h-4 w-4 text-white" />,
                                                    title: "50 000 so'm chegirma sizga tushadi",
                                                    desc: "Do'stingiz shartni bajargach, sizning hisobingizga 50 000 so'mlik chegirma avtomatik tushadi. Ushbu chegirmani keyingi xaridlaringizda chegirma sifatida ishlata olasiz.",
                                                },
                                            ].map((s, i) => (
                                                <div key={i} className="flex gap-4">
                                                    <div className={cn("w-9 h-9 rounded-full flex items-center justify-center shrink-0 shadow-sm", s.color)}>
                                                        {s.icon}
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-foreground">{s.title}</p>
                                                        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{s.desc}</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Important notice */}
                                    <div className="bg-amber-50 dark:bg-amber-400/10 border border-amber-200 dark:border-amber-400/20 rounded-2xl p-4">
                                        <div className="flex items-start gap-3">
                                            <CircleAlert className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                            <div className="space-y-1.5">
                                                <p className="text-sm font-bold text-amber-800 dark:text-amber-300">Muhim ma'lumotlar</p>
                                                <ul className="space-y-1.5 text-xs text-amber-700 dark:text-amber-400/90 leading-relaxed">
                                                    <li>• Chegirma pul sifatida <strong>olib bo'lmaydi</strong> — faqat platforma ichidagi xaridlarda chegirma sifatida ishlatiladi.</li>
                                                    <li>• Do'stingiz xaridi 500 000 so'mdan <strong>oshmaguncha</strong> chegirma faollashmaydi.</li>
                                                    <li>• Har bir yangi do'st uchun <strong>alohida</strong> 50 000 so'm chegirma beriladi. Cheklov yo'q — qancha do'st taklif qilsangiz, shuncha chegirma to'playsiz.</li>
                                                    <li>• Do'stingiz siz bilan bir uyda yashaydigan oila a'zosi bo'lsa yoki bir qurilmadan foydalansa, bonus faollashmasligi mumkin (tizim tekshiradi).</li>
                                                    <li>• Fake (soxta) hisoblar orqali bonus olishga urinish hisobni bloklashga olib keladi.</li>
                                                </ul>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Example calculation */}
                                    <div className="bg-card border border-border rounded-2xl p-5">
                                        <h2 className="text-sm font-black text-foreground mb-4">🔢 Misol hisob-kitob</h2>
                                        <div className="space-y-3">
                                            {[
                                                { label: "Siz 3 ta do'stni taklif qilasiz", ok: true },
                                                { label: "2 tasi 500 000 so'mdan xarid qiladi ✅", ok: true },
                                                { label: "1 tasi hali xarid qilmagan ⏳", ok: false },
                                            ].map((row, i) => (
                                                <div key={i} className={cn(
                                                    "flex items-center gap-3 p-3 rounded-xl text-sm",
                                                    row.ok ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                                                        : "bg-muted text-muted-foreground"
                                                )}>
                                                    {row.ok
                                                        ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                                                        : <Clock className="h-4 w-4 shrink-0" />
                                                    }
                                                    {row.label}
                                                </div>
                                            ))}
                                            <div className="border-t border-border pt-3 flex items-center justify-between">
                                                <span className="text-sm font-bold text-foreground">Natija: sizda chegirma</span>
                                                <span className="text-lg font-black text-primary">100 000 so'm</span>
                                            </div>
                                            <p className="text-xs text-muted-foreground">2 ta faol referal × 50 000 so'm = 100 000 so'm chegirma</p>
                                        </div>
                                    </div>

                                    {/* FAQ */}
                                    <div className="bg-card border border-border rounded-2xl p-5">
                                        <h2 className="text-sm font-black text-foreground mb-4">❓ Ko'p so'raladigan savollar</h2>
                                        <div className="space-y-2">
                                            <FAQItem
                                                q="Do'stim 500 000 so'm xarid qilish uchun qancha vaqti bor?"
                                                a="Muddati belgilanmagan. Do'stingiz ro'yxatdan o'tgach, istalgan vaqtda 500 000 so'mlik umumiy xarid qilishi mumkin. Ko'p xaridlar birga yig'iladi."
                                            />
                                            <FAQItem
                                                q="Do'stim bir martada 500 000 so'm xarid qilishi kerakmi?"
                                                a="Yo'q. Bir necha xaridlar yig'ilib, jami 500 000 so'mdan o'tsa ham bonusga haqli bo'lasiz. Masalan, 3 ta 200 000 so'mlik xarid (jami 600 000 so'm) shartni bajardi."
                                            />
                                            <FAQItem
                                                q="Chegirmani qanday ishlataman?"
                                                a="Xarid checkout jarayonida 'Chegirma kodim bor' degan bo'limni tanlang yoki hisobingizda 'Chegirmalarim' bo'limiga kiring. Chegirma avtomatik qo'llaniladi."
                                            />
                                            <FAQItem
                                                q="Nechta do'st taklif qila olaman?"
                                                a="Cheksiz! Qancha ko'p do'st taklif qilsangiz, shuncha ko'p chegirma to'playsiz."
                                            />
                                            <FAQItem
                                                q="Do'stim ro'yxatdan o'tdi lekin bonus tushmadi, nima qilaman?"
                                                a="Do'stingiz hali 500 000 so'mlik xarid qilmagan bo'lishi mumkin. Do'stim tabida uning holatini tekshiring. Agar xarid qilgan bo'lsa va bonus tushmagan bo'lsa, qo'llab-quvvatlash xizmatiga murojaat qiling."
                                            />
                                            <FAQItem
                                                q="Chegirma muddati bormi?"
                                                a="Ha, chegirmalar odatda 1 yil davomida amal qiladi. Chegirmangizning muddatini hisobingizda ko'rishingiz mumkin."
                                            />
                                        </div>
                                    </div>
                                </motion.div>
                            )}

                            {/* ── REFERRALS TAB ──────────────────────────── */}
                            {activeTab === "referrals" && (
                                <motion.div key="referrals" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                                    className="space-y-2">
                                    {referrals.length === 0 ? (
                                        <div className="bg-card border border-border rounded-2xl py-16 text-center space-y-4">
                                            <Users className="h-12 w-12 text-muted-foreground/30 mx-auto" />
                                            <div>
                                                <p className="text-sm font-bold text-foreground">Hali birorta do'st yo'q</p>
                                                <p className="text-xs text-muted-foreground mt-1">Havolangizni ulashing va chegirma toping!</p>
                                            </div>
                                            <Button onClick={shareLink} size="sm" className="gap-2">
                                                <Share2 className="h-4 w-4" /> Do'st taklif qilish
                                            </Button>
                                        </div>
                                    ) : (
                                        <>
                                            {/* Legend */}
                                            <div className="bg-muted/50 rounded-xl px-4 py-2.5 flex flex-wrap gap-3">
                                                {Object.entries(statusConfig).map(([k, v]) => (
                                                    <div key={k} className="flex items-center gap-1.5">
                                                        <v.icon className="h-3 w-3 text-muted-foreground" />
                                                        <span className="text-[10px] text-muted-foreground font-medium">{v.label}</span>
                                                    </div>
                                                ))}
                                            </div>

                                            {referrals.map((ref, i) => {
                                                const cfg = statusConfig[ref.status as keyof typeof statusConfig] ?? statusConfig.pending;
                                                const Icon = cfg.icon;
                                                return (
                                                    <motion.div key={ref.id}
                                                        initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                                                        transition={{ delay: i * 0.04 }}
                                                        className="bg-card border border-border rounded-xl p-4">
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center gap-3">
                                                                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-sm font-bold text-foreground">
                                                                    {ref.referred_user?.full_name?.charAt(0)?.toUpperCase() || "?"}
                                                                </div>
                                                                <div>
                                                                    <p className="text-sm font-bold text-foreground">{ref.referred_user?.full_name || "Noma'lum"}</p>
                                                                    <p className="text-[10px] text-muted-foreground">{new Date(ref.created_at).toLocaleDateString("uz-UZ")}</p>
                                                                </div>
                                                            </div>
                                                            <div className={cn("flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold", cfg.cls)}>
                                                                <Icon className="h-3 w-3" />
                                                                {cfg.label}
                                                            </div>
                                                        </div>
                                                        {ref.status === "active" && (
                                                            <div className="mt-2 pt-2 border-t border-border flex items-center gap-1.5">
                                                                <Ticket className="h-3.5 w-3.5 text-emerald-500" />
                                                                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                                                    +50 000 so'm chegirma sizga berildi ✅
                                                                </span>
                                                            </div>
                                                        )}
                                                        {(ref.status === "registered" || ref.status === "phone_verified") && (
                                                            <p className="mt-2 text-[10px] text-muted-foreground pt-2 border-t border-border">
                                                                ⏳ Do'stingiz {formatCurrency(MIN_PURCHASE)} xarid qilsa bonus faollashadi
                                                            </p>
                                                        )}
                                                    </motion.div>
                                                );
                                            })}
                                        </>
                                    )}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* ── RIGHT sidebar (desktop) ──────────────────────────── */}
                    <div className="hidden md:block space-y-4 sticky top-20">

                        {/* Referral code card */}
                        <div className="bg-card border border-border rounded-2xl p-5">
                            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3">Sizning havolangiz</p>
                            <div className="bg-muted rounded-xl px-4 py-3 font-mono text-lg font-black text-primary tracking-wider text-center mb-4">
                                {referralCode}
                            </div>
                            <div className="space-y-2">
                                <Button className="w-full gap-2" onClick={shareLink}>
                                    <Share2 className="h-4 w-4" /> Ulashish
                                </Button>
                                <Button variant="outline" className="w-full gap-2" onClick={copyLink}>
                                    <Copy className="h-4 w-4" /> Nusxalash
                                </Button>
                            </div>
                        </div>

                        {/* Quick summary */}
                        <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
                            <p className="text-xs font-black text-foreground uppercase tracking-widest">Qoidalar (qisqacha)</p>
                            {[
                                { icon: UserPlus, text: "Do'st havolangiz orqali ro'yxatdan o'tishi kerak" },
                                { icon: ShoppingCart, text: "Do'stingiz jami 500 000 so'm xarid qilishi kerak" },
                                { icon: Ticket, text: "Shartlar bajarilsa sizga 50 000 so'm chegirma tushadi" },
                                { icon: CircleAlert, text: "Chegirma olib bo'lmaydi — faqat xaridda ishlatiladi" },
                            ].map((item, i) => (
                                <div key={i} className="flex items-start gap-2.5">
                                    <div className="p-1.5 rounded-lg bg-primary/10 text-primary shrink-0 mt-0.5">
                                        <item.icon className="h-3.5 w-3.5" />
                                    </div>
                                    <p className="text-xs text-muted-foreground leading-relaxed">{item.text}</p>
                                </div>
                            ))}
                        </div>

                        {/* Discount earned */}
                        {earnedDiscount > 0 && (
                            <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-2xl p-5 text-center">
                                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-widest mb-2">Siz topgan chegirma</p>
                                <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400">{earnedDiscount.toLocaleString("uz")} so'm</p>
                                <p className="text-xs text-emerald-600/70 dark:text-emerald-400/70 mt-1">{activeReferrals} ta faol referal</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
