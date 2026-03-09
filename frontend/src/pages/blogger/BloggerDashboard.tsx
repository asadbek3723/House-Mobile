import { useEffect, useState, useCallback } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useNavigate } from "react-router-dom";
import {
    Eye, Heart, Users, DollarSign, TrendingUp, ArrowUpRight,
    FileText, Video, Loader2, Sparkles, BarChart3, Upload,
    Target, Zap, ChevronRight, MapPin, Star, RefreshCw,
    MessageSquare, Activity, Wallet, CheckCircle2, Clock, AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, ComposedChart, Line, BarChart, Bar,
} from "recharts";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";
import { useBloggerStore } from "@/store/bloggerStore";
import { bloggerService } from "@/services/api/blogger";
import { toast } from "sonner";

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({
    label, value, sub, icon: Icon, color, bg, trend, trendUp,
}: {
    label: string; value: string | number; sub?: string;
    icon: React.ElementType; color: string; bg: string;
    trend?: string; trendUp?: boolean;
}) {
    return (
        <Card className="border-border bg-card overflow-hidden group hover:shadow-lg transition-all duration-200">
            <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                    <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center", bg)}>
                        <Icon className={cn("h-5 w-5", color)} />
                    </div>
                    {trend && (
                        <span className={cn(
                            "text-xs font-bold px-2 py-0.5 rounded-full",
                            trendUp ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
                        )}>
                            {trendUp ? "▲" : "▼"} {trend}
                        </span>
                    )}
                </div>
                <p className="text-xs text-muted-foreground font-semibold mb-1 uppercase tracking-wider">{label}</p>
                <p className="text-2xl font-black text-foreground leading-tight">{value}</p>
                {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
            </CardContent>
        </Card>
    );
}

function MilestoneBar({
    label, current, target, color, icon: Icon,
}: {
    label: string; current: number; target: number; color: string; icon: React.ElementType;
}) {
    const pct = Math.min(100, Math.round((current / target) * 100));
    const remaining = Math.max(0, target - current);
    const done = current >= target;
    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <div className={cn("p-1.5 rounded-lg", `bg-${color}-500/10`)}>
                        <Icon className={cn("h-3.5 w-3.5", `text-${color}-500`)} />
                    </div>
                    <span className="text-sm font-semibold text-foreground">{label}</span>
                </div>
                <div className="flex items-center gap-2">
                    {done ? (
                        <Badge className="bg-emerald-500/10 text-emerald-500 border-0 text-xs">
                            <CheckCircle2 className="h-3 w-3 mr-1" /> Bajarildi!
                        </Badge>
                    ) : (
                        <span className="text-xs text-muted-foreground">{remaining.toLocaleString()} qoldi</span>
                    )}
                    <span className="text-xs font-black text-foreground">{pct}%</span>
                </div>
            </div>
            <div className="h-2.5 w-full bg-accent rounded-full overflow-hidden">
                <div
                    className={cn(
                        "h-full rounded-full transition-all duration-1000",
                        done
                            ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                            : `bg-gradient-to-r from-${color}-500 to-${color}-400`,
                    )}
                    style={{ width: `${pct}%` }}
                />
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>{current.toLocaleString()}</span>
                <span>{target.toLocaleString()}</span>
            </div>
        </div>
    );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function BloggerDashboard() {
    const { user } = useAuthStore();
    const navigate = useNavigate();
    const {
        setStats, setFollowerGrowth, setAudienceDemographics, setActiveCampaigns, setWeeklyChart,
        totalViews, totalLikes, totalFollowers, totalEarnings, monthlyEarnings,
        todayViews, todayFollowers, todayEarnings,
        engagementRate, avgCPM,
        followerGrowth, audienceGeo, activeCampaigns, weeklyChart,
        monetizationApp,
    } = useBloggerStore();

    const [topContent, setTopContent] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const loadAll = useCallback(async (silent = false) => {
        if (!user?.id) return;
        if (!silent) setLoading(true);
        else setRefreshing(true);

        try {
            const [stats, top, weeklyData, growthData, audienceData, campaigns] = await Promise.all([
                bloggerService.getDashboardStats(user.id),
                bloggerService.getTopContent(user.id, 5),
                bloggerService.getWeeklyChart(user.id),
                bloggerService.getFollowerGrowth(user.id, 30),
                bloggerService.getAudienceDemographics(),
                bloggerService.getActiveCampaigns(user.id),
            ]);

            setStats(stats);
            setTopContent(top);
            setWeeklyChart(weeklyData);
            setFollowerGrowth(growthData);
            setAudienceDemographics(audienceData.geo, audienceData.age);
            setActiveCampaigns(campaigns);
        } catch {
            if (!silent) toast.error("Ma'lumotlar yuklanmadi");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [user?.id]);

    useEffect(() => { loadAll(); }, [loadAll]);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
                <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center animate-pulse">
                    <Sparkles className="h-6 w-6 text-white" />
                </div>
                <p className="text-sm text-muted-foreground font-semibold">Yuklanmoqda...</p>
            </div>
        );
    }

    const monetizationStatus = monetizationApp?.status;

    return (
        <>
            <Helmet><title>Blogger Dashboard | House Mobile</title></Helmet>

            <div className="space-y-6">

                {/* ════ HERO ════ */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-500/10 via-purple-500/10 to-pink-500/5 border border-violet-500/20 p-5 sm:p-6">
                    <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-gradient-to-br from-violet-500/10 to-transparent blur-3xl -mr-20 -mt-20 pointer-events-none" />

                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 relative z-10">
                        {/* Left: user info */}
                        <div className="flex items-center gap-4">
                            <div className="h-14 w-14 rounded-2xl border-2 border-violet-500/30 overflow-hidden bg-gradient-to-br from-violet-500/20 to-purple-500/20 flex-shrink-0">
                                {user?.avatarUrl ? (
                                    <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                                ) : (
                                    <div className="h-full w-full flex items-center justify-center text-xl font-black text-violet-500">
                                        {user?.name?.charAt(0) || "B"}
                                    </div>
                                )}
                            </div>
                            <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h1 className="text-xl font-black text-foreground">
                                        Salom, {user?.name?.split(" ")[0] || "Blogger"}!
                                    </h1>
                                    <Badge className="bg-gradient-to-r from-violet-500 to-purple-600 border-0 text-white text-[10px]">
                                        <Star className="h-3 w-3 mr-1" /> Blogger
                                    </Badge>
                                    {/* Monetization status */}
                                    {monetizationStatus === "approved" && (
                                        <Badge className="bg-emerald-500/10 text-emerald-500 border border-emerald-500/30 text-[10px]">
                                            <CheckCircle2 className="h-3 w-3 mr-1" /> Monetizatsiya faol
                                        </Badge>
                                    )}
                                    {monetizationStatus === "pending" && (
                                        <Badge className="bg-amber-500/10 text-amber-500 border border-amber-500/30 text-[10px]">
                                            <Clock className="h-3 w-3 mr-1" /> Ariza ko'rib chiqilmoqda
                                        </Badge>
                                    )}
                                    {!monetizationStatus && (
                                        <Badge
                                            className="bg-blue-500/10 text-blue-500 border border-blue-500/30 text-[10px] cursor-pointer"
                                            onClick={() => navigate("/blogger/settings")}
                                        >
                                            <Sparkles className="h-3 w-3 mr-1" /> Monetizatsiya → Ariza
                                        </Badge>
                                    )}
                                </div>
                                <p className="text-sm text-muted-foreground mt-0.5">
                                    {new Date().toLocaleDateString("uz-UZ", { weekday: "long", day: "numeric", month: "long" })}
                                </p>
                            </div>
                        </div>

                        {/* Right: CTA + Refresh */}
                        <div className="flex items-center gap-2 flex-shrink-0">
                            <Button
                                size="sm" variant="ghost"
                                disabled={refreshing}
                                onClick={() => loadAll(true)}
                                className="text-muted-foreground"
                            >
                                <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
                            </Button>
                            <Button
                                asChild
                                className="bg-gradient-to-r from-violet-500 to-purple-600 hover:opacity-90 rounded-xl gap-2"
                            >
                                <Link to="/upload">
                                    <Upload className="h-4 w-4" /> Yuklash
                                </Link>
                            </Button>
                        </div>
                    </div>

                    {/* Today's quick stats */}
                    <div className="flex flex-wrap gap-3 mt-5 pt-5 border-t border-violet-500/15 relative z-10">
                        <div className="flex items-center gap-2 bg-background/50 backdrop-blur-sm rounded-xl px-3 py-2 border border-border">
                            <Eye className="h-3.5 w-3.5 text-blue-500" />
                            <span className="text-xs font-bold text-foreground">{todayViews.toLocaleString()}</span>
                            <span className="text-xs text-muted-foreground">ko'rish bugun</span>
                        </div>
                        <div className="flex items-center gap-2 bg-background/50 backdrop-blur-sm rounded-xl px-3 py-2 border border-border">
                            <Users className="h-3.5 w-3.5 text-emerald-500" />
                            <span className="text-xs font-bold text-foreground">+{todayFollowers}</span>
                            <span className="text-xs text-muted-foreground">yangi obunachi</span>
                        </div>
                        <div className="flex items-center gap-2 bg-background/50 backdrop-blur-sm rounded-xl px-3 py-2 border border-border">
                            <DollarSign className="h-3.5 w-3.5 text-violet-500" />
                            <span className="text-xs font-bold text-foreground">{todayEarnings.toLocaleString()} UZS</span>
                            <span className="text-xs text-muted-foreground">bugungi daromad</span>
                        </div>
                        <div className="flex items-center gap-2 bg-background/50 backdrop-blur-sm rounded-xl px-3 py-2 border border-border">
                            <Activity className="h-3.5 w-3.5 text-amber-500" />
                            <span className="text-xs font-bold text-foreground">{engagementRate}%</span>
                            <span className="text-xs text-muted-foreground">engagement</span>
                        </div>
                    </div>
                </div>

                {/* ════ KPI CARDS (6 ta) ════ */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <StatCard
                        label="Jami Ko'rishlar" value={totalViews >= 1000 ? `${(totalViews / 1000).toFixed(1)}K` : totalViews.toLocaleString()}
                        sub="Barcha kontent" icon={Eye} color="text-blue-500" bg="bg-blue-500/10"
                        trend="12%" trendUp
                    />
                    <StatCard
                        label="Obunachilar" value={totalFollowers.toLocaleString()}
                        sub={`+${todayFollowers} bugun`} icon={Users} color="text-emerald-500" bg="bg-emerald-500/10"
                        trend="5%" trendUp
                    />
                    <StatCard
                        label="Jami Daromad" value={totalEarnings >= 1000000 ? `${(totalEarnings / 1000000).toFixed(1)}M` : totalEarnings.toLocaleString()}
                        sub="UZS" icon={DollarSign} color="text-rose-500" bg="bg-rose-500/10"
                    />
                    <StatCard
                        label="Engagement" value={`${engagementRate}%`}
                        sub="Like+Izoh/Ko'rish" icon={Activity} color="text-amber-500" bg="bg-amber-500/10"
                        trend="0.3%" trendUp
                    />
                    <StatCard
                        label="Oylik Daromad" value={`${(monthlyEarnings / 1000).toFixed(0)}K`}
                        sub="UZS, bu oy" icon={TrendingUp} color="text-violet-500" bg="bg-violet-500/10"
                        trend="8%" trendUp
                    />
                    <StatCard
                        label="CPM" value={`${avgCPM.toLocaleString()}`}
                        sub="UZS / 1000 ko'rish" icon={Wallet} color="text-indigo-500" bg="bg-indigo-500/10"
                    />
                </div>

                {/* ════ CHARTS ROW ════ */}
                <div className="grid lg:grid-cols-3 gap-5">
                    {/* Views + Earnings 7-kun */}
                    <Card className="lg:col-span-2 border-border bg-card">
                        <CardHeader className="pb-3 border-b border-border/50">
                            <div className="flex items-center justify-between">
                                <div>
                                    <CardTitle className="text-base font-bold flex items-center gap-2">
                                        <TrendingUp className="h-4 w-4 text-violet-500" />
                                        Haftalik Ko'rishlar va Daromad
                                    </CardTitle>
                                    <p className="text-xs text-muted-foreground mt-0.5">So'nggi 7 kun</p>
                                </div>
                                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                    <span className="flex items-center gap-1.5">
                                        <span className="w-3 h-0.5 bg-violet-500 rounded inline-block" />Ko'rish
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <span className="w-3 h-0.5 bg-emerald-400 rounded inline-block" />Daromad
                                    </span>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="pt-4">
                            <ResponsiveContainer width="100%" height={220}>
                                <ComposedChart data={weeklyChart} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="viewsGradBlog" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                    <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                    <YAxis yAxisId="left" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                    <Tooltip
                                        contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                                    />
                                    <Area yAxisId="left" type="monotone" dataKey="views" name="Ko'rishlar"
                                        stroke="#8b5cf6" strokeWidth={2.5} fill="url(#viewsGradBlog)" />
                                    <Line yAxisId="right" type="monotone" dataKey="earnings" name="Daromad (UZS)"
                                        stroke="#10B981" strokeWidth={2} dot={{ r: 3, fill: "#10B981", strokeWidth: 2, stroke: "hsl(var(--card))" }} />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>

                    {/* Follower Growth mini chart */}
                    <Card className="border-border bg-card">
                        <CardHeader className="pb-3 border-b border-border/50">
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-base font-bold flex items-center gap-2">
                                    <Users className="h-4 w-4 text-emerald-500" />
                                    Obunachi O'sishi
                                </CardTitle>
                                <Button variant="ghost" size="sm" asChild className="h-7 text-xs">
                                    <Link to="/blogger/audience">
                                        Batafsil <ArrowUpRight className="h-3 w-3 ml-1" />
                                    </Link>
                                </Button>
                            </div>
                            <p className="text-xs text-muted-foreground">So'nggi 30 kun</p>
                        </CardHeader>
                        <CardContent className="pt-4">
                            <div className="mb-3">
                                <p className="text-2xl font-black text-foreground">{totalFollowers.toLocaleString()}</p>
                                <p className="text-xs text-emerald-500 font-semibold">
                                    +{followerGrowth.reduce((s, p) => s + p.gained, 0)} (30 kun ichida)
                                </p>
                            </div>
                            <ResponsiveContainer width="100%" height={140}>
                                <AreaChart data={followerGrowth} margin={{ top: 0, right: 0, left: -30, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="followGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis dataKey="date" hide />
                                    <YAxis hide />
                                    <Tooltip
                                        contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 11 }}
                                        formatter={(v: number) => [v, "Followers"]}
                                    />
                                    <Area type="monotone" dataKey="followers" stroke="#10B981" strokeWidth={2} fill="url(#followGrad)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                </div>

                {/* ════ TOP CONTENT + AUDIENCE GEO ════ */}
                <div className="grid lg:grid-cols-2 gap-5">
                    {/* Top Content */}
                    <Card className="border-border bg-card">
                        <CardHeader className="pb-3 border-b border-border/50">
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-base font-bold flex items-center gap-2">
                                    <Zap className="h-4 w-4 text-amber-500" />
                                    Top Kontent
                                </CardTitle>
                                <Button variant="ghost" size="sm" asChild className="h-7 text-xs">
                                    <Link to="/blogger/content">Hammasi <ArrowUpRight className="h-3 w-3 ml-1" /></Link>
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="pt-3 space-y-1">
                            {topContent.length === 0 ? (
                                <div className="flex flex-col items-center py-10 text-center">
                                    <FileText className="h-8 w-8 text-muted-foreground/30 mb-2" />
                                    <p className="text-sm text-muted-foreground">Hali kontent yo'q</p>
                                    <Button onClick={() => navigate("/upload")} variant="outline" size="sm" className="mt-3 rounded-xl">
                                        <Upload className="h-3.5 w-3.5 mr-1.5" /> Yuklash
                                    </Button>
                                </div>
                            ) : topContent.map((item, i) => {
                                const engRate = item.views > 0
                                    ? ((item.likes + item.comments) / item.views * 100).toFixed(1)
                                    : "0.0";
                                return (
                                    <div
                                        key={item.id}
                                        className="flex items-center gap-3 p-2 rounded-xl hover:bg-accent/50 transition-colors cursor-pointer"
                                        onClick={() => navigate(`/blogger/analytics?id=${item.id}&type=${item.type}`)}
                                    >
                                        <div className={cn(
                                            "w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0",
                                            i === 0 && "bg-amber-500/15 text-amber-500",
                                            i === 1 && "bg-slate-400/15 text-slate-400",
                                            i === 2 && "bg-orange-500/15 text-orange-400",
                                            i > 2 && "bg-accent text-muted-foreground",
                                        )}>
                                            {i + 1}
                                        </div>
                                        <div className="h-10 w-14 rounded-lg bg-accent flex items-center justify-center shrink-0 overflow-hidden">
                                            {item.thumbnail ? (
                                                <img src={item.thumbnail} alt="" className="h-full w-full object-cover" />
                                            ) : item.type === "reel" ? (
                                                <Video className="h-4 w-4 text-muted-foreground" />
                                            ) : (
                                                <FileText className="h-4 w-4 text-muted-foreground" />
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-semibold truncate">{item.title}</p>
                                            <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                                                <span className="flex items-center gap-1">
                                                    <Eye className="h-3 w-3" />{item.views.toLocaleString()}
                                                </span>
                                                <span className="flex items-center gap-1 text-rose-500">
                                                    <Heart className="h-3 w-3" />{item.likes.toLocaleString()}
                                                </span>
                                                <span className="text-violet-500 font-semibold">{engRate}%</span>
                                            </div>
                                        </div>
                                        <Badge
                                            variant="secondary"
                                            className={cn(
                                                "text-[10px] shrink-0",
                                                item.type === "reel" ? "bg-violet-500/10 text-violet-500" : "bg-blue-500/10 text-blue-500"
                                            )}
                                        >
                                            {item.type}
                                        </Badge>
                                    </div>
                                );
                            })}
                        </CardContent>
                    </Card>

                    {/* Audience Geo */}
                    <Card className="border-border bg-card">
                        <CardHeader className="pb-3 border-b border-border/50">
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-base font-bold flex items-center gap-2">
                                    <MapPin className="h-4 w-4 text-rose-500" />
                                    Auditoriya Geografiyasi
                                </CardTitle>
                                <Button variant="ghost" size="sm" asChild className="h-7 text-xs">
                                    <Link to="/blogger/audience">Batafsil <ArrowUpRight className="h-3 w-3 ml-1" /></Link>
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="pt-4 space-y-3">
                            {audienceGeo.slice(0, 6).map((geo, i) => (
                                <div key={geo.region}>
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="text-sm font-medium text-foreground">{geo.region}</span>
                                        <span className="text-sm font-black text-foreground">{geo.percent}%</span>
                                    </div>
                                    <div className="h-2 w-full bg-accent rounded-full overflow-hidden">
                                        <div
                                            className="h-full rounded-full transition-all duration-1000"
                                            style={{
                                                width: `${geo.percent}%`,
                                                background: i === 0
                                                    ? "linear-gradient(to right, #8b5cf6, #a855f7)"
                                                    : i === 1
                                                        ? "linear-gradient(to right, #6366f1, #818cf8)"
                                                        : "linear-gradient(to right, #64748b, #94a3b8)",
                                            }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </div>

                {/* ════ GOAL TRACKER ════ */}
                <Card className="border-border bg-card">
                    <CardHeader className="pb-3 border-b border-border/50">
                        <CardTitle className="text-base font-bold flex items-center gap-2">
                            <Target className="h-4 w-4 text-violet-500" />
                            Maqsadlar va Milestonelar
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-5 grid sm:grid-cols-3 gap-6">
                        <MilestoneBar
                            label="1,000 Obunachi"
                            current={totalFollowers} target={1000}
                            color="violet" icon={Users}
                        />
                        <MilestoneBar
                            label="100,000 Ko'rish"
                            current={totalViews} target={100000}
                            color="blue" icon={Eye}
                        />
                        <MilestoneBar
                            label="1,000,000 UZS Daromad"
                            current={totalEarnings} target={1000000}
                            color="emerald" icon={DollarSign}
                        />
                    </CardContent>
                </Card>

                {/* ════ ACTIVE CAMPAIGNS ════ */}
                {activeCampaigns.length > 0 && (
                    <Card className="border-border bg-card">
                        <CardHeader className="pb-3 border-b border-border/50">
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-base font-bold flex items-center gap-2">
                                    <BarChart3 className="h-4 w-4 text-blue-500" />
                                    Faol Reklama Kampaniyalar
                                </CardTitle>
                                <Button variant="ghost" size="sm" asChild className="h-7 text-xs">
                                    <Link to="/blogger/earnings">Ko'rish <ArrowUpRight className="h-3 w-3 ml-1" /></Link>
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="pt-4">
                            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {activeCampaigns.map((c) => (
                                    <div key={c.id} className="p-4 rounded-xl border border-border bg-accent/30 hover:bg-accent/60 transition-colors">
                                        <div className="flex items-center gap-2 mb-2">
                                            <div className="h-8 w-8 rounded-lg bg-violet-500/10 flex items-center justify-center">
                                                <Activity className="h-4 w-4 text-violet-500" />
                                            </div>
                                            <span className="text-sm font-semibold truncate">{c.product_title}</span>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2 text-center">
                                            <div>
                                                <p className="text-xs font-mono font-bold text-foreground">{c.views_collected.toLocaleString()}</p>
                                                <p className="text-[10px] text-muted-foreground">Ko'rish</p>
                                            </div>
                                            <div>
                                                <p className="text-xs font-mono font-bold text-foreground">{c.cpm.toLocaleString()}</p>
                                                <p className="text-[10px] text-muted-foreground">CPM</p>
                                            </div>
                                            <div>
                                                <p className="text-xs font-mono font-bold text-emerald-500">{c.earnings.toLocaleString()}</p>
                                                <p className="text-[10px] text-muted-foreground">UZS</p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* ════ QUICK ACTIONS ════ */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                        { label: "Kontent yuklash", sub: "Post yoki Reel", icon: Upload, color: "text-violet-500", bg: "bg-violet-500/10 hover:bg-violet-500/20 border-violet-500/20", path: "/upload" },
                        { label: "Pul yechish", sub: "Balansdan", icon: Wallet, color: "text-emerald-500", bg: "bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20", path: "/blogger/earnings" },
                        { label: "Analitika", sub: "Batafsil tahlil", icon: BarChart3, color: "text-blue-500", bg: "bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/20", path: "/blogger/analytics" },
                        { label: "Auditoriya", sub: "Obunachilar", icon: Users, color: "text-rose-500", bg: "bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/20", path: "/blogger/audience" },
                    ].map((action) => (
                        <button
                            key={action.label}
                            onClick={() => navigate(action.path)}
                            className={cn(
                                "flex flex-col items-center justify-center gap-2 p-4 rounded-xl border transition-all duration-200 hover:scale-[1.02] hover:shadow-md text-center",
                                "bg-card", action.bg,
                            )}
                        >
                            <div className="p-2.5 rounded-xl bg-background/60">
                                <action.icon className={cn("h-5 w-5", action.color)} />
                            </div>
                            <div>
                                <div className="text-sm font-bold text-foreground">{action.label}</div>
                                <div className="text-[11px] text-muted-foreground">{action.sub}</div>
                            </div>
                        </button>
                    ))}
                </div>

                {/* ════ EARNINGS SUMMARY ════ */}
                <Card className="border-violet-500/20 bg-gradient-to-br from-violet-500/5 to-purple-500/5">
                    <CardContent className="p-5">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <div>
                                <p className="text-sm text-muted-foreground font-semibold">Jami Daromad</p>
                                <p className="text-3xl font-black text-foreground mt-1">
                                    {totalEarnings.toLocaleString()} <span className="text-lg text-muted-foreground">UZS</span>
                                </p>
                                <p className="text-xs text-muted-foreground mt-1">
                                    Bu oy: <span className="text-violet-500 font-bold">{monthlyEarnings.toLocaleString()} UZS</span> •
                                    CPM: <span className="font-bold">{avgCPM.toLocaleString()} UZS</span>
                                </p>
                            </div>
                            <div className="flex gap-3">
                                <Button variant="outline" className="rounded-xl" asChild>
                                    <Link to="/blogger/earnings">Tarix</Link>
                                </Button>
                                <Button className="rounded-xl bg-gradient-to-r from-violet-500 to-purple-600 hover:opacity-90" asChild>
                                    <Link to="/blogger/earnings">Pul yechish</Link>
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>

            </div>
        </>
    );
}
