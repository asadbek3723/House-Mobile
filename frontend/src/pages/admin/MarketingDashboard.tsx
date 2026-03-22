import { useQuery } from "@tanstack/react-query";
import {
    Users, Zap, Bot, TrendingUp, Trophy, Film, Shield,
    Settings2, Sparkles, ArrowRight, Gift, Loader2,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Link } from "react-router-dom";
import { affiliateService } from "@/services/api/referral";
import { storiesService } from "@/services/api/stories";
import { badgesService } from "@/services/api/badges";
import { contentModerationService } from "@/services/api/contentModeration";
import { featureFlagsService } from "@/services/api/featureFlags";
import { marketingService } from "@/services/api/marketing";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

export default function MarketingDashboard() {
    const { data: referralStats } = useQuery({
        queryKey: ["admin-referral-stats"],
        queryFn: async () => {
            const { data: allReferrals, error } = await supabase
                .from('referrals')
                .select('id, status, referrer_id, registration_bonus, bonus_activated');
            if (error) throw error;
            const { data: topReferrersData } = await supabase
                .from('affiliate_balances')
                .select('user_id, total_earned, profiles(full_name, avatar_url)')
                .order('total_earned', { ascending: false })
                .limit(5);
            const topReferrers = (topReferrersData || []).map(item => ({
                user_id: item.user_id,
                full_name: (item.profiles as any)?.full_name,
                avatar_url: (item.profiles as any)?.avatar_url,
                total_earned: item.total_earned,
                referral_count: 0,
            }));
            return {
                topReferrers,
                total: allReferrals?.length || 0,
                pending: allReferrals?.filter(r => r.status === 'registered').length || 0,
                completed: allReferrals?.filter(r => r.status === 'active').length || 0,
            };
        },
    });

    const { data: storiesStats } = useQuery({
        queryKey: ["admin-stories-stats"],
        queryFn: () => storiesService.getStoryStats(),
    });

    const { data: badgesStats } = useQuery({
        queryKey: ["admin-badges-stats"],
        queryFn: () => badgesService.getBadgeStats(),
    });

    const { data: moderationStats } = useQuery({
        queryKey: ["admin-moderation-stats"],
        queryFn: () => contentModerationService.getReportStats(),
    });

    const { data: featureFlags = [] } = useQuery({
        queryKey: ["admin-feature-flags"],
        queryFn: () => featureFlagsService.getAllFlags(),
    });

    const { data: stats } = useQuery({
        queryKey: ["admin-marketing-stats"],
        queryFn: () => marketingService.getMarketingStats(),
    });

    const enabledFlagsCount = featureFlags.filter(f => f.is_enabled).length;

    const STAT_CARDS = [
        {
            label: "Jami Referallar", value: referralStats?.total || 0,
            sub: `${referralStats?.completed || 0} ta bajarilgan`,
            Icon: Sparkles, color: "#F59E0B", accent: "from-amber-500/10",
        },
        {
            label: "Telegram Bot", value: stats?.totalBotUsers || 0,
            sub: "Ulangan foydalanuvchilar",
            Icon: Bot, color: "#3B82F6", accent: "from-blue-500/10",
        },
        {
            label: "Faol Hikoyalar", value: storiesStats?.activeCount || 0,
            sub: `${storiesStats?.totalViews || 0} ta ko'rilgan`,
            Icon: Film, color: "#EC4899", accent: "from-pink-500/10",
        },
        {
            label: "Moderatsiya", value: stats?.pendingModeration || 0,
            sub: "Kutilayotgan hisobotlar",
            Icon: Shield, color: "#8B5CF6", accent: "from-purple-500/10",
            alert: (stats?.pendingModeration || 0) > 0,
        },
    ];

    const QUICK_LINKS = [
        {
            to: "/admin/feature-flags", Icon: Settings2, color: "#3C50E0", bg: "bg-[#3C50E0]/10",
            label: "Feature Flags", sub: `${enabledFlagsCount}/${featureFlags.length} yoqilgan`,
        },
        {
            to: "/admin/badges", Icon: Trophy, color: "#F59E0B", bg: "bg-amber-500/10",
            label: "Badges", sub: "Gamifikatsiya boshqaruvi",
        },
        {
            to: "/admin/moderation", Icon: Shield, color: "#8B5CF6", bg: "bg-purple-500/10",
            label: "Moderatsiya", sub: "Kontent nazorati",
            badge: (moderationStats?.pending || 0) > 0 ? moderationStats?.pending : null,
        },
        {
            to: "/admin/notifications", Icon: Zap, color: "#3B82F6", bg: "bg-blue-500/10",
            label: "Push bildirishnomalar", sub: `${stats?.pushCampaigns || 0} ta kampaniya`,
        },
    ];

    return (
        <div className="space-y-4 pb-6">
            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-center gap-2 mb-0.5">
                    <TrendingUp className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                    <h1 className="text-xl font-black text-slate-100 tracking-tight">Marketing Dashboard</h1>
                </div>
                <p className="text-slate-500 text-xs">Ekosistema o'sishi va faollik statistikasi</p>
            </div>

            {/* Stats 2×2 → 4-col on desktop */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
                {STAT_CARDS.map(({ label, value, sub, Icon, color, accent, alert }) => (
                    <div key={label} className={cn(
                        "relative bg-[#0e1829] rounded-2xl border overflow-hidden p-4",
                        alert ? "border-amber-500/30" : "border-white/[0.08]"
                    )}>
                        <div className={cn("absolute inset-0 bg-gradient-to-br to-transparent opacity-60", accent)} />
                        <div className="relative z-10">
                            <div
                                className="h-8 w-8 rounded-xl flex items-center justify-center mb-3"
                                style={{ backgroundColor: color + "20", border: `1px solid ${color}30` }}
                            >
                                <Icon className="h-4 w-4" style={{ color }} strokeWidth={2.5} />
                            </div>
                            <p className="text-2xl font-black text-slate-100 leading-none">{value}</p>
                            <p className="text-[10px] text-slate-600 font-medium mt-1 leading-tight">{sub}</p>
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-0.5 leading-tight">{label}</p>
                        </div>
                        {alert && (
                            <span className="absolute top-3 right-3 h-5 min-w-[20px] px-1 rounded-full bg-amber-500 text-[9px] font-black text-white flex items-center justify-center">
                                !
                            </span>
                        )}
                    </div>
                ))}
            </div>

            {/* Quick Links */}
            <div className="space-y-2">
                <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider px-0.5">Tezkor havolalar</p>
                <div className="space-y-2">
                    {QUICK_LINKS.map(({ to, Icon, color, bg, label, sub, badge }) => (
                        <Link key={to} to={to} className="block">
                            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-4 flex items-center gap-3 hover:border-white/[0.14] transition-colors">
                                <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center shrink-0", bg)}>
                                    <Icon className="h-5 w-5" style={{ color }} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-black text-slate-100">{label}</p>
                                    <p className="text-[11px] text-slate-500">{sub}</p>
                                </div>
                                {badge && (
                                    <span className="h-5 min-w-[20px] px-1.5 rounded-full bg-red-500 text-[10px] font-black text-white flex items-center justify-center shrink-0">
                                        {badge}
                                    </span>
                                )}
                                <ArrowRight className="h-4 w-4 text-slate-600 shrink-0" />
                            </div>
                        </Link>
                    ))}

                    {/* Referral card (no link) */}
                    <div className="bg-gradient-to-r from-[#3C50E0]/10 to-transparent border border-[#3C50E0]/20 rounded-2xl p-4 flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-[#3C50E0]/20 flex items-center justify-center shrink-0">
                            <Gift className="h-5 w-5 text-[#3C50E0]" />
                        </div>
                        <div>
                            <p className="text-sm font-black text-slate-100">Referal tizimi</p>
                            <p className="text-[11px] text-slate-500">{stats?.totalReferrals || 0} ta referral</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Top Referrers */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04]">
                    <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-amber-400" />
                        <p className="text-sm font-black text-slate-100">Top Referallar</p>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">Eng ko'p taklif qilgan foydalanuvchilar</p>
                </div>
                {!referralStats?.topReferrers?.length ? (
                    <div className="py-12 flex flex-col items-center gap-3">
                        <div className="h-12 w-12 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                            <Users className="h-6 w-6 text-slate-700" />
                        </div>
                        <p className="text-slate-600 text-sm font-bold">Hali referallar yo'q</p>
                    </div>
                ) : (
                    <div className="divide-y divide-white/[0.04]">
                        {referralStats.topReferrers.map((referrer, i) => (
                            <div key={referrer.user_id || i} className="flex items-center gap-3 px-4 py-3">
                                <span className={cn(
                                    "h-7 w-7 rounded-lg flex items-center justify-center text-[11px] font-black shrink-0",
                                    i === 0 ? "bg-amber-500/20 text-amber-400" :
                                    i === 1 ? "bg-slate-400/10 text-slate-400" :
                                    i === 2 ? "bg-orange-500/10 text-orange-400" :
                                    "bg-white/[0.04] text-slate-600"
                                )}>{i + 1}</span>
                                <div className="h-8 w-8 rounded-full bg-[#3C50E0]/10 border border-[#3C50E0]/20 flex items-center justify-center shrink-0 overflow-hidden">
                                    {referrer.avatar_url
                                        ? <img src={referrer.avatar_url} alt="" className="h-full w-full object-cover" />
                                        : <span className="text-[10px] font-black text-[#3C50E0]">{referrer.full_name?.charAt(0) || "?"}</span>
                                    }
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-black text-slate-200 truncate">{referrer.full_name || 'Foydalanuvchi'}</p>
                                    <p className="text-[10px] text-slate-600">{referrer.referral_count} ta taklif</p>
                                </div>
                                <span className="text-xs font-black text-emerald-400 shrink-0">
                                    +{formatCurrency(referrer.total_earned || 0)}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Feature Flags */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04]">
                    <div className="flex items-center gap-2">
                        <Settings2 className="h-4 w-4 text-[#3C50E0]" />
                        <p className="text-sm font-black text-slate-100">Feature Flags Holati</p>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">Ilovadagi funksiyalar holati</p>
                </div>
                <div className="divide-y divide-white/[0.04]">
                    {featureFlags.slice(0, 6).map(flag => (
                        <div key={flag.id} className="flex items-center justify-between px-4 py-3">
                            <div className="flex items-center gap-2.5">
                                <div className={cn("h-2 w-2 rounded-full shrink-0", flag.is_enabled ? "bg-emerald-500" : "bg-white/20")} />
                                <span className="text-sm font-black text-slate-300 truncate">{flag.name}</span>
                            </div>
                            <span className={cn(
                                "text-[10px] font-black px-2 py-0.5 rounded-lg border shrink-0",
                                flag.is_enabled
                                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                    : "bg-white/[0.04] text-slate-600 border-white/[0.06]"
                            )}>
                                {flag.is_enabled ? 'Yoqilgan' : "O'chirilgan"}
                            </span>
                        </div>
                    ))}
                </div>
                <div className="px-4 py-3 border-t border-white/[0.04]">
                    <Link
                        to="/admin/feature-flags"
                        className="flex items-center justify-center gap-2 text-[11px] font-black text-[#3C50E0] hover:text-[#3C50E0]/80 transition-colors"
                    >
                        Barchasini ko'rish <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                </div>
            </div>

            {/* Badges Stats */}
            {badgesStats?.length > 0 && (
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <div className="flex items-center gap-2">
                            <Trophy className="h-4 w-4 text-amber-400" />
                            <p className="text-sm font-black text-slate-100">Badges Statistikasi</p>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">Berilgan badgelar bo'yicha statistika</p>
                    </div>
                    <div className="grid grid-cols-3 gap-3 p-4">
                        {badgesStats.slice(0, 6).map((stat: any) => (
                            <div key={stat.badge_id} className="bg-white/[0.03] rounded-xl p-3 border border-white/[0.04] text-center">
                                <div className="text-xl mb-1">🏆</div>
                                <p className="text-xs font-black text-slate-300 truncate">{stat.badge_name}</p>
                                <p className="text-lg font-black text-[#3C50E0] mt-0.5">{stat.count}</p>
                                <p className="text-[10px] text-slate-600">foydalanuvchi</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
