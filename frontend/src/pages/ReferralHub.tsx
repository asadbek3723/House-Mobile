import { useState, useEffect } from "react";
import { affiliateService, type AffiliateDashboard, type AffiliateReferral, type CommissionTransaction } from "@/services/api/referral";
import { featureFlagsService } from "@/services/api/featureFlags";
import {
    Gift,
    Users,
    Copy,
    Share2,
    DollarSign,
    TrendingUp,
    Clock,
    CheckCircle2,
    AlertTriangle,
    ChevronRight,
    QrCode,
    ShieldCheck,
    Sparkles,
    ArrowRight,
    Wallet,
    History,
    Trophy,
    ArrowDownRight,
    ArrowUpRight,
    XCircle
} from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { formatCurrency, cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/authStore";

// Status badge colors
const statusConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
    pending: { label: "Kutilmoqda", color: "text-zinc-400 bg-zinc-400/10", icon: Clock },
    registered: { label: "Ro'yxatdan o'tdi", color: "text-blue-400 bg-blue-400/10", icon: Users },
    phone_verified: { label: "Tasdiqlandi", color: "text-cyan-400 bg-cyan-400/10", icon: ShieldCheck },
    active: { label: "Faol", color: "text-emerald-400 bg-emerald-400/10", icon: CheckCircle2 },
    expired: { label: "Muddati tugagan", color: "text-zinc-500 bg-zinc-500/10", icon: Clock },
    flagged: { label: "Tekshiruvda", color: "text-red-400 bg-red-400/10", icon: AlertTriangle },
};

const commissionStatusConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
    completed: { label: "Hisoblandi", color: "text-emerald-400", icon: ArrowUpRight },
    reversed: { label: "Bekor qilindi", color: "text-red-400", icon: ArrowDownRight },
    pending: { label: "Kutilmoqda", color: "text-amber-400", icon: Clock },
    expired: { label: "Muddati o'tdi", color: "text-zinc-400", icon: XCircle },
};

export default function ReferralHub() {
    const navigate = useNavigate();
    const { user } = useAuthStore();
    const [loading, setLoading] = useState(true);
    const [referralCode, setReferralCode] = useState("");
    const [referralLink, setReferralLink] = useState("");
    const [dashboard, setDashboard] = useState<AffiliateDashboard | null>(null);
    const [referrals, setReferrals] = useState<AffiliateReferral[]>([]);
    const [commissions, setCommissions] = useState<CommissionTransaction[]>([]);
    const [activeTab, setActiveTab] = useState<'overview' | 'referrals' | 'commissions'>('overview');
    const [showQR, setShowQR] = useState(false);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);

            // Check feature flag
            const flags = await featureFlagsService.getAllFlags();
            const referralFlag = flags.find(f => f.key === 'referrals');
            if (referralFlag && !referralFlag.is_enabled) {
                navigate("/");
                return;
            }

            const [code, link, dashboardData, referralList, commissionList] = await Promise.all([
                affiliateService.getMyReferralCode(),
                affiliateService.getReferralLink(),
                affiliateService.getDashboard(),
                affiliateService.getMyReferrals(),
                affiliateService.getCommissionHistory()
            ]);

            setReferralCode(code);
            setReferralLink(link);
            setDashboard(dashboardData);
            setReferrals(referralList);
            setCommissions(commissionList);
        } catch (error) {
            console.error("Error loading affiliate data:", error);
        } finally {
            setLoading(false);
        }
    };

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(referralLink);
            toast.success("Referal havola nusxalandi!");
        } catch {
            toast.error("Nusxalashda xatolik");
        }
    };

    const shareLink = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: "House Mobile - Affiliate Dasturi",
                    text: `🔥 House Mobile-ga qo'shiling va bonus oling!\n\nSizni ushbu unikal havola orqali ro'yxatdan o'tishga taklif qilaman. Ro'yxatdan o'ting va birinchi xaridingizdan so'ng men va siz bonuslarga ega bo'lasiz! ✨\n\nRo'yxatdan o'tish uchun: ${referralLink}\n\n#HouseMobile #Affiliate #Bonus`,
                    url: referralLink
                });
            } catch { /* User cancelled */ }
        } else {
            copyLink();
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
                <div className="text-center space-y-4">
                    <div className="w-16 h-16 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto" />
                    <p className="text-zinc-400 text-sm font-medium">Affiliate ma'lumotlar yuklanmoqda...</p>
                </div>
            </div>
        );
    }

    const bal = dashboard?.balance;
    const stats = dashboard?.referrals;

    return (
        <div className="min-h-screen bg-zinc-950 pb-24">
            {/* Hero Header */}
            <div className="relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-transparent to-purple-500/10" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/10 via-transparent to-transparent" />

                <div className="relative px-4 pt-14 pb-8">
                    {/* Back button */}
                    <button onClick={() => navigate(-1)} className="mb-6 text-zinc-400 hover:text-white transition-colors text-sm font-medium flex items-center gap-1">
                        ← Orqaga
                    </button>

                    <div className="flex items-center gap-4 mb-6">
                        <div className="p-3 rounded-2xl bg-primary/20 text-primary">
                            <Gift className="h-8 w-8" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-black text-white tracking-tight">Affiliate Dasturi</h1>
                            <p className="text-zinc-400 text-sm">Do'stlaringizni taklif qiling, pul ishlang</p>
                        </div>
                    </div>

                    {/* Main Balance Card */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-gradient-to-br from-zinc-900 to-zinc-800 border border-zinc-700/50 rounded-3xl p-6 shadow-2xl"
                    >
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">Mavjud Balans</p>
                                <p className="text-3xl font-black text-white">{formatCurrency(bal?.available || 0)}</p>
                            </div>
                            <Wallet className="h-8 w-8 text-primary/60" />
                        </div>

                        <div className="grid grid-cols-3 gap-3 mt-4">
                            <div className="bg-zinc-800/60 rounded-xl p-3 text-center">
                                <p className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">Pending</p>
                                <p className="text-sm font-black text-white mt-1">{formatCurrency(bal?.pending_bonus || 0)}</p>
                            </div>
                            <div className="bg-zinc-800/60 rounded-xl p-3 text-center">
                                <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">Bonus</p>
                                <p className="text-sm font-black text-white mt-1">{formatCurrency(bal?.active_bonus || 0)}</p>
                            </div>
                            <div className="bg-zinc-800/60 rounded-xl p-3 text-center">
                                <p className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">Komissiya</p>
                                <p className="text-sm font-black text-white mt-1">{formatCurrency(bal?.commission_balance || 0)}</p>
                            </div>
                        </div>

                        <div className="flex gap-3 mt-4 pt-4 border-t border-zinc-700/50">
                            <div className="flex-1 flex items-center gap-2">
                                <TrendingUp className="h-4 w-4 text-emerald-400" />
                                <span className="text-xs text-zinc-400">Jami topilgan:</span>
                                <span className="text-xs font-bold text-emerald-400">{formatCurrency(bal?.total_earned || 0)}</span>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </div>

            {/* Referral Link Section */}
            <div className="px-4 -mt-2 mb-6">
                <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                    <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-3">Sizning referal kodingiz</p>
                    <div className="flex items-center gap-2 mb-3">
                        <div className="flex-1 bg-zinc-800 rounded-xl px-4 py-3 font-mono text-lg font-black text-primary tracking-[0.3em] text-center">
                            {referralCode}
                        </div>
                        <button onClick={copyLink} className="p-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-all active:scale-95">
                            <Copy className="h-5 w-5" />
                        </button>
                        <button onClick={shareLink} className="p-3 rounded-xl bg-primary hover:bg-primary/90 text-white transition-all active:scale-95">
                            <Share2 className="h-5 w-5" />
                        </button>
                    </div>
                    <p className="text-[11px] text-zinc-500 text-center">
                        {referralLink}
                    </p>
                </div>
            </div>

            {/* Stats Row */}
            <div className="px-4 mb-6">
                <div className="grid grid-cols-4 gap-2">
                    {[
                        { label: "Taklif", value: stats?.total_invited || 0, color: "text-indigo-400" },
                        { label: "Faol", value: stats?.active || 0, color: "text-emerald-400" },
                        { label: "Kutilmoqda", value: stats?.pending || 0, color: "text-amber-400" },
                        { label: "Tasdiqlangan", value: stats?.phone_verified || 0, color: "text-cyan-400" },
                    ].map((stat, i) => (
                        <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-center">
                            <p className={cn("text-xl font-black", stat.color)}>{stat.value}</p>
                            <p className="text-[10px] text-zinc-500 font-medium mt-0.5">{stat.label}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Tab Navigation */}
            <div className="px-4 mb-4">
                <div className="flex bg-zinc-900 rounded-xl p-1 border border-zinc-800">
                    {[
                        { key: 'overview', label: "Umumiy", icon: Sparkles },
                        { key: 'referrals', label: "Do'stlar", icon: Users },
                        { key: 'commissions', label: "Komissiya", icon: History },
                    ].map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setActiveTab(tab.key as typeof activeTab)}
                            className={cn(
                                "flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition-all",
                                activeTab === tab.key
                                    ? "bg-primary text-white shadow-lg shadow-primary/20"
                                    : "text-zinc-500 hover:text-zinc-300"
                            )}
                        >
                            <tab.icon className="h-3.5 w-3.5" />
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Tab Content */}
            <div className="px-4">
                <AnimatePresence mode="wait">
                    {activeTab === 'overview' && (
                        <motion.div
                            key="overview"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="space-y-4"
                        >
                            {/* How it works */}
                            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
                                <h3 className="text-sm font-black text-white mb-4 flex items-center gap-2">
                                    <Sparkles className="h-4 w-4 text-primary" />
                                    Qanday ishlaydi?
                                </h3>
                                <div className="space-y-4">
                                    {[
                                        { step: "1", title: "Havolani ulashing", desc: "Referal kodingiz bilan do'stlaringizni taklif qiling" },
                                        { step: "2", title: "Ro'yxatdan o'tishadi", desc: "Do'stingiz telefon raqamini tasdiqlaydi → Sizga 10,000 so'm bonus" },
                                        { step: "3", title: "Xarid qilishadi", desc: "Do'stingiz 300,000+ so'mlik xarid qilsa → bonus aktivlashadi" },
                                        { step: "4", title: "Komissiya oling", desc: "Har bir xariddan 2-10% komissiya 6 oy davomida!" },
                                    ].map((item, i) => (
                                        <div key={i} className="flex items-start gap-3">
                                            <div className="w-8 h-8 rounded-full bg-primary/20 text-primary font-black text-sm flex items-center justify-center shrink-0">
                                                {item.step}
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-white">{item.title}</p>
                                                <p className="text-xs text-zinc-500 mt-0.5">{item.desc}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Commission Rates */}
                            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
                                <h3 className="text-sm font-black text-white mb-3 flex items-center gap-2">
                                    <DollarSign className="h-4 w-4 text-emerald-400" />
                                    Komissiya stavkalari
                                </h3>
                                <div className="space-y-2">
                                    {[
                                        { cat: "Aksessuarlar", first: "10%", next: "5%" },
                                        { cat: "Maishiy texnika", first: "5%", next: "2%" },
                                        { cat: "Telefonlar", first: "2%", next: "1%" },
                                    ].map((rate, i) => (
                                        <div key={i} className="flex items-center justify-between bg-zinc-800/50 rounded-xl px-4 py-3">
                                            <span className="text-sm text-zinc-300 font-medium">{rate.cat}</span>
                                            <div className="flex gap-3">
                                                <span className="text-xs bg-emerald-400/10 text-emerald-400 px-2 py-0.5 rounded-full font-bold">1-xarid: {rate.first}</span>
                                                <span className="text-xs bg-blue-400/10 text-blue-400 px-2 py-0.5 rounded-full font-bold">Keyingi: {rate.next}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Rules */}
                            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
                                <h3 className="text-sm font-black text-white mb-3 flex items-center gap-2">
                                    <ShieldCheck className="h-4 w-4 text-blue-400" />
                                    Qoidalar
                                </h3>
                                <ul className="space-y-2 text-xs text-zinc-400">
                                    <li className="flex items-start gap-2">
                                        <span className="text-primary mt-0.5">•</span>
                                        <span>Bonus faqat sayt ichida chegirma sifatida ishlatiladi</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-primary mt-0.5">•</span>
                                        <span>Minimal ishlatish limiti: 100,000 so'm</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-primary mt-0.5">•</span>
                                        <span>Bir buyurtmada max 30% gacha chegirma</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-primary mt-0.5">•</span>
                                        <span>Komissiya 6 oy davomida amal qiladi</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-primary mt-0.5">•</span>
                                        <span>Buyurtma bekor qilinsa komissiya avtomatik qaytariladi</span>
                                    </li>
                                </ul>
                            </div>
                        </motion.div>
                    )}

                    {activeTab === 'referrals' && (
                        <motion.div
                            key="referrals"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="space-y-3"
                        >
                            {referrals.length === 0 ? (
                                <div className="text-center py-16 space-y-4">
                                    <Users className="h-12 w-12 text-zinc-700 mx-auto" />
                                    <p className="text-zinc-500 text-sm">Hali hech kim taklif qilinmagan</p>
                                    <button onClick={shareLink} className="bg-primary text-white px-6 py-2.5 rounded-xl font-bold text-sm hover:bg-primary/90 transition-all active:scale-95">
                                        Taklif qilish
                                    </button>
                                </div>
                            ) : (
                                referrals.map((ref, i) => {
                                    const config = statusConfig[ref.status] || statusConfig.pending;
                                    return (
                                        <motion.div
                                            key={ref.id}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: i * 0.05 }}
                                            className="bg-zinc-900 border border-zinc-800 rounded-xl p-4"
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center text-sm font-bold text-zinc-400">
                                                        {ref.referred_user?.full_name?.charAt(0)?.toUpperCase() || "?"}
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-white">{ref.referred_user?.full_name || "Noma'lum"}</p>
                                                        <p className="text-[10px] text-zinc-500">{new Date(ref.created_at).toLocaleDateString('uz-UZ')}</p>
                                                    </div>
                                                </div>
                                                <div className={cn("flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold", config.color)}>
                                                    <config.icon className="h-3 w-3" />
                                                    {config.label}
                                                </div>
                                            </div>
                                            {ref.bonus_activated && (
                                                <div className="mt-2 pt-2 border-t border-zinc-800 flex items-center gap-1.5">
                                                    <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                                                    <span className="text-[10px] text-emerald-400 font-medium">
                                                        Bonus aktivlashdi: +{formatCurrency(ref.registration_bonus)}
                                                    </span>
                                                </div>
                                            )}
                                        </motion.div>
                                    );
                                })
                            )}
                        </motion.div>
                    )}

                    {activeTab === 'commissions' && (
                        <motion.div
                            key="commissions"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="space-y-3"
                        >
                            {commissions.length === 0 ? (
                                <div className="text-center py-16 space-y-4">
                                    <History className="h-12 w-12 text-zinc-700 mx-auto" />
                                    <p className="text-zinc-500 text-sm">Hali komissiya mavjud emas</p>
                                    <p className="text-zinc-600 text-xs max-w-[260px] mx-auto">
                                        Taklif qilgan do'stlaringiz xarid qilganda komissiya hisoblanadi
                                    </p>
                                </div>
                            ) : (
                                commissions.map((tx, i) => {
                                    const config = commissionStatusConfig[tx.status] || commissionStatusConfig.pending;
                                    return (
                                        <motion.div
                                            key={tx.id}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: i * 0.03 }}
                                            className="bg-zinc-900 border border-zinc-800 rounded-xl p-4"
                                        >
                                            <div className="flex items-center justify-between mb-2">
                                                <div className="flex items-center gap-2">
                                                    <config.icon className={cn("h-4 w-4", config.color)} />
                                                    <span className="text-sm font-bold text-white">
                                                        {tx.status === 'reversed' ? '-' : '+'}{formatCurrency(tx.commission_amount)}
                                                    </span>
                                                </div>
                                                <span className={cn("text-[10px] font-bold", config.color)}>
                                                    {config.label}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between text-[10px] text-zinc-500">
                                                <span>
                                                    {tx.referred_user_name || "Foydalanuvchi"} • {tx.product_category || "Umumiy"}
                                                </span>
                                                <span>
                                                    {(tx.commission_rate * 100).toFixed(0)}% • {formatCurrency(tx.order_amount)}
                                                </span>
                                            </div>
                                            <div className="text-[10px] text-zinc-600 mt-1">
                                                {new Date(tx.created_at).toLocaleDateString('uz-UZ')} {tx.is_first_order && "• 1-xarid"}
                                            </div>
                                        </motion.div>
                                    );
                                })
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}
