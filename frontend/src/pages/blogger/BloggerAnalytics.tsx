import { useEffect, useState, useCallback } from "react";
import { Helmet } from "react-helmet-async";
import { useSearchParams, Link } from "react-router-dom";
import {
    Eye, Heart, DollarSign, TrendingUp, Loader2, BarChart3,
    FileText, Video, Download, Users, MessageSquare, Share2,
    Activity, Clock, MapPin, ChevronDown,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
    ComposedChart, Line,
} from "recharts";
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";
import { useBloggerStore } from "@/store/bloggerStore";
import { bloggerService } from "@/services/api/blogger";
import { toast } from "sonner";

// ─── Constants ────────────────────────────────────────────────────────────────

const DAYS_MAP = { "7": 7, "30": 30, "90": 90 } as const;
const GEO_COLORS = ["#8b5cf6", "#6366f1", "#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#ec4899", "#64748b"];
const GENDER_COLORS = ["#6366f1", "#f43f5e"];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function generateHeatmap() {
    const days = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
    const hours = [0, 3, 6, 9, 12, 15, 18, 21];
    return days.flatMap((day, di) =>
        hours.map((hour) => ({
            day, hour: `${hour}:00`,
            value: di > 4
                ? Math.floor(Math.random() * 30) + 5
                : Math.floor(Math.random() * 100) + 20,
        }))
    );
}

function generateMonthlyViews(days: number) {
    return Array.from({ length: Math.min(days, 30) }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (days - 1 - i));
        return {
            date: d.toLocaleDateString("uz-UZ", { month: "short", day: "numeric" }),
            views: Math.floor(Math.random() * 800) + 100,
            likes: Math.floor(Math.random() * 60) + 10,
        };
    });
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function FunnelBar({ label, value, max, color, icon: Icon }: {
    label: string; value: number; max: number; color: string; icon: React.ElementType;
}) {
    const pct = Math.round((value / max) * 100);
    return (
        <div className="flex items-center gap-3">
            <div className={cn("p-1.5 rounded-lg shrink-0", `bg-${color}-500/10`)}>
                <Icon className={cn("h-4 w-4", `text-${color}-500`)} />
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center mb-1">
                    <span className="text-sm font-medium text-foreground">{label}</span>
                    <span className="text-sm font-black text-foreground font-mono">{value.toLocaleString()}</span>
                </div>
                <div className="h-2.5 w-full bg-accent rounded-full overflow-hidden">
                    <div
                        className={cn("h-full rounded-full transition-all duration-1000", `bg-${color}-500`)}
                        style={{ width: `${pct}%` }}
                    />
                </div>
            </div>
            <span className="text-xs text-muted-foreground w-10 text-right shrink-0">{pct}%</span>
        </div>
    );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function BloggerAnalytics() {
    const { user } = useAuthStore();
    const {
        content, setContent, analytics, analyticsLoading, setAnalytics, setAnalyticsLoading,
        totalViews, totalLikes, totalFollowers, engagementRate, audienceGeo, audienceAge,
        setAudienceDemographics, followerGrowth, setFollowerGrowth,
    } = useBloggerStore();

    const [searchParams, setSearchParams] = useSearchParams();
    const [selectedId, setSelectedId] = useState(searchParams.get("id") || "");
    const [selectedType, setSelectedType] = useState<"post" | "reel">(
        (searchParams.get("type") as "post" | "reel") || "post"
    );
    const [daysRange, setDaysRange] = useState<"7" | "30" | "90">("30");
    const [viewsData, setViewsData] = useState<any[]>([]);
    const [heatmapData] = useState(generateHeatmap());
    const [sortKey, setSortKey] = useState<"views" | "likes" | "comments" | "engagement">("views");
    const [sortDesc, setSortDesc] = useState(true);

    const handleSort = (key: "views" | "likes" | "comments" | "engagement") => {
        if (sortKey === key) setSortDesc(!sortDesc);
        else { setSortKey(key); setSortDesc(true); }
    };

    // Load content list
    useEffect(() => {
        if (!user?.id || content.length > 0) return;
        bloggerService.getMyContent(user.id).then(setContent).catch(() => { });
    }, [user?.id]);

    // Load audience & followers
    useEffect(() => {
        if (!user?.id) return;
        if (audienceGeo.length === 0) {
            bloggerService.getAudienceDemographics().then((d) => setAudienceDemographics(d.geo, d.age));
        }
        if (followerGrowth.length === 0) {
            bloggerService.getFollowerGrowth(user.id, 30).then(setFollowerGrowth);
        }
    }, [user?.id]);

    // Regenerate chart when days range changes
    useEffect(() => {
        setViewsData(generateMonthlyViews(DAYS_MAP[daysRange]));
    }, [daysRange]);

    // Load per-content analytics
    useEffect(() => {
        if (!selectedId) return;
        setAnalyticsLoading(true);
        bloggerService
            .getContentAnalytics(selectedId, selectedType)
            .then(setAnalytics)
            .catch(() => toast.error("Analitika yuklanmadi"))
            .finally(() => setAnalyticsLoading(false));
    }, [selectedId, selectedType]);

    const handleSelect = (id: string) => {
        const item = content.find((c) => c.id === id);
        if (!item) return;
        setSelectedId(id);
        setSelectedType(item.type);
        setSearchParams({ id, type: item.type });
    };

    // Funnel data
    const funnelData = [
        { label: "Ko'rdi", value: totalViews, icon: Eye, color: "blue" },
        { label: "Like bosdi", value: totalLikes, icon: Heart, color: "rose" },
        { label: "Izoh qoldirdi", value: Math.round(totalLikes * 0.3), icon: MessageSquare, color: "amber" },
        { label: "Ulashdi", value: Math.round(totalLikes * 0.08), icon: Share2, color: "violet" },
    ];

    // Content type comparison
    const typeCompare = [
        {
            type: "Post",
            views: content.filter((c) => c.type === "post").reduce((s, c) => s + c.views, 0),
            likes: content.filter((c) => c.type === "post").reduce((s, c) => s + c.likes, 0),
        },
        {
            type: "Reel",
            views: content.filter((c) => c.type === "reel").reduce((s, c) => s + c.views, 0),
            likes: content.filter((c) => c.type === "reel").reduce((s, c) => s + c.likes, 0),
        },
    ];

    // Gender pie
    const genderData = [
        { name: "Erkak", value: 52 },
        { name: "Ayol", value: 48 },
    ];

    // Export CSV
    const exportCSV = () => {
        const rows = [
            ["Kontent", "Tur", "Ko'rishlar", "Likelar", "Izohlar", "Engagement%"],
            ...content.map((c) => [
                c.title,
                c.type,
                c.views,
                c.likes,
                c.comments,
                c.views > 0 ? ((c.likes + c.comments) / c.views * 100).toFixed(2) + "%" : "0%",
            ]),
        ];
        const csv = rows.map((r) => r.join(",")).join("\n");
        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "blogger-analytics.csv";
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <>
            <Helmet><title>Analitika | Blogger Panel</title></Helmet>

            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-black">Kontent Analitikasi</h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Reach, engagement va auditoriya tahlili
                    </p>
                </div>

                <Tabs defaultValue="overview">
                    <TabsList className="rounded-xl h-10 flex-wrap">
                        <TabsTrigger value="overview" className="gap-1.5 text-xs">
                            <Activity className="h-3.5 w-3.5" /> Umumiy
                        </TabsTrigger>
                        <TabsTrigger value="views" className="gap-1.5 text-xs">
                            <Eye className="h-3.5 w-3.5" /> Ko'rishlar
                        </TabsTrigger>
                        <TabsTrigger value="audience" className="gap-1.5 text-xs">
                            <Users className="h-3.5 w-3.5" /> Auditoriya
                        </TabsTrigger>
                        <TabsTrigger value="ranking" className="gap-1.5 text-xs">
                            <BarChart3 className="h-3.5 w-3.5" /> Reyting
                        </TabsTrigger>
                    </TabsList>

                    {/* ── TAB 1: OVERVIEW ── */}
                    <TabsContent value="overview" className="mt-6 space-y-6">
                        {/* Reach summary */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {[
                                { label: "Jami Reach", value: (totalViews * 1.4).toFixed(0), icon: Eye, color: "text-blue-500", bg: "bg-blue-500/10" },
                                { label: "Impressionlar", value: (totalViews * 1.8).toFixed(0), icon: Activity, color: "text-violet-500", bg: "bg-violet-500/10" },
                                { label: "Engagement Rate", value: `${engagementRate}%`, icon: Heart, color: "text-rose-500", bg: "bg-rose-500/10" },
                                { label: "Avg Watch Time", value: "1:24", icon: Clock, color: "text-amber-500", bg: "bg-amber-500/10" },
                            ].map((m) => (
                                <Card key={m.label} className="border-border bg-card">
                                    <CardContent className="p-4">
                                        <div className={cn("h-9 w-9 rounded-lg flex items-center justify-center mb-2", m.bg)}>
                                            <m.icon className={cn("h-4 w-4", m.color)} />
                                        </div>
                                        <p className="text-xs text-muted-foreground font-semibold">{m.label}</p>
                                        <p className="text-xl font-black mt-0.5">
                                            {Number(m.value) > 1000 ? `${(Number(m.value) / 1000).toFixed(1)}K` : m.value}
                                        </p>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>

                        {/* Engagement Funnel */}
                        <Card className="border-border bg-card">
                            <CardHeader className="pb-3 border-b border-border/50">
                                <CardTitle className="text-base font-bold">Engagement Funnel</CardTitle>
                                <CardDescription>Foydalanuvchi harakati zanjiri</CardDescription>
                            </CardHeader>
                            <CardContent className="pt-4 space-y-4">
                                {funnelData.map((step) => (
                                    <FunnelBar
                                        key={step.label}
                                        label={step.label}
                                        value={step.value}
                                        max={funnelData[0].value || 1}
                                        color={step.color}
                                        icon={step.icon}
                                    />
                                ))}
                            </CardContent>
                        </Card>

                        {/* Post vs Reel comparison */}
                        <div className="grid sm:grid-cols-2 gap-5">
                            <Card className="border-border bg-card">
                                <CardHeader className="pb-3 border-b border-border/50">
                                    <CardTitle className="text-base font-bold">Post vs Reel Ko'rishlar</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4">
                                    <ResponsiveContainer width="100%" height={200}>
                                        <BarChart data={typeCompare} margin={{ top: 5, left: -20, right: 5, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                            <XAxis dataKey="type" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                                            <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                            <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                                            <Bar dataKey="views" name="Ko'rishlar" fill="#8b5cf6" radius={[6, 6, 0, 0]} maxBarSize={60} />
                                            <Bar dataKey="likes" name="Likelar" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={60} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </CardContent>
                            </Card>

                            {/* Best Posting Time heatmap */}
                            <Card className="border-border bg-card">
                                <CardHeader className="pb-3 border-b border-border/50">
                                    <CardTitle className="text-base font-bold flex items-center gap-2">
                                        <Clock className="h-4 w-4 text-amber-500" />
                                        Eng Faol Vaqt
                                    </CardTitle>
                                    <CardDescription>Qaysi kunda/soatda ko'proq ko'rishlar</CardDescription>
                                </CardHeader>
                                <CardContent className="pt-4">
                                    <div className="overflow-x-auto">
                                        <div className="grid gap-1" style={{ gridTemplateColumns: "2rem repeat(8, 1fr)", minWidth: 280 }}>
                                            {/* Hour headers */}
                                            <div />
                                            {["0", "3", "6", "9", "12", "15", "18", "21"].map((h) => (
                                                <div key={h} className="text-[9px] text-muted-foreground text-center">{h}:00</div>
                                            ))}
                                            {/* Day rows */}
                                            {["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"].map((day) => (
                                                <>
                                                    <div key={`label-${day}`} className="text-[10px] text-muted-foreground flex items-center">{day}</div>
                                                    {heatmapData
                                                        .filter((d) => d.day === day)
                                                        .map((cell, i) => (
                                                            <div
                                                                key={i}
                                                                className="h-6 rounded-sm"
                                                                style={{
                                                                    backgroundColor: `hsla(265, 80%, 60%, ${cell.value / 100})`,
                                                                }}
                                                                title={`${day} ${cell.hour}: ${cell.value} ko'rish`}
                                                            />
                                                        ))}
                                                </>
                                            ))}
                                        </div>
                                    </div>
                                    <p className="text-[10px] text-muted-foreground mt-2 text-center">
                                        To'q = ko'proq engagement
                                    </p>
                                </CardContent>
                            </Card>
                        </div>
                    </TabsContent>

                    {/* ── TAB 2: VIEWS ── */}
                    <TabsContent value="views" className="mt-6 space-y-6">
                        {/* Date range + per-content */}
                        <div className="flex flex-col sm:flex-row gap-3">
                            <Select value={daysRange} onValueChange={(v) => setDaysRange(v as typeof daysRange)}>
                                <SelectTrigger className="w-full sm:w-40 rounded-xl">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="7">7 kun</SelectItem>
                                    <SelectItem value="30">30 kun</SelectItem>
                                    <SelectItem value="90">90 kun</SelectItem>
                                </SelectContent>
                            </Select>

                            <Select value={selectedId} onValueChange={handleSelect}>
                                <SelectTrigger className="flex-1 rounded-xl">
                                    <SelectValue placeholder="Kontent tanlang (ixtiyoriy)..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {content.map((c) => (
                                        <SelectItem key={c.id} value={c.id}>
                                            <div className="flex items-center gap-2">
                                                {c.type === "reel"
                                                    ? <Video className="h-3.5 w-3.5 text-violet-500" />
                                                    : <FileText className="h-3.5 w-3.5 text-blue-500" />
                                                }
                                                <span className="truncate max-w-[280px]">{c.title}</span>
                                            </div>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Overall views trend */}
                        <Card className="border-border bg-card">
                            <CardHeader className="pb-3 border-b border-border/50">
                                <CardTitle className="text-base font-bold">
                                    {selectedId && analytics ? analytics.title : "Umumiy Ko'rishlar Trendi"}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-4">
                                {analyticsLoading ? (
                                    <div className="flex items-center justify-center h-48">
                                        <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
                                    </div>
                                ) : (
                                    <>
                                        {selectedId && analytics ? (
                                            analytics.daily_views.length === 0 ? (
                                                <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">
                                                    Ushbu kontent uchun kunlik ma'lumot yo'q
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="grid grid-cols-3 gap-3 mb-4">
                                                        {[
                                                            { label: "Ko'rishlar", val: analytics.total_views.toLocaleString(), color: "text-blue-500" },
                                                            { label: "Likelar", val: analytics.total_likes.toLocaleString(), color: "text-rose-500" },
                                                            { label: "Daromad", val: `${analytics.total_earnings.toLocaleString()} UZS`, color: "text-violet-500" },
                                                        ].map((s) => (
                                                            <div key={s.label} className="bg-accent/40 rounded-xl p-3 text-center">
                                                                <p className={cn("text-lg font-black", s.color)}>{s.val}</p>
                                                                <p className="text-xs text-muted-foreground">{s.label}</p>
                                                            </div>
                                                        ))}
                                                    </div>
                                                    <ResponsiveContainer width="100%" height={220}>
                                                        <AreaChart data={analytics.daily_views}>
                                                            <defs>
                                                                <linearGradient id="singleViewGrad" x1="0" y1="0" x2="0" y2="1">
                                                                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                                                                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                                                                </linearGradient>
                                                            </defs>
                                                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                                            <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                                            <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                                            <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                                                            <Area type="monotone" dataKey="views" stroke="#8b5cf6" strokeWidth={2.5} fill="url(#singleViewGrad)" />
                                                        </AreaChart>
                                                    </ResponsiveContainer>
                                                </>
                                            )
                                        ) : (
                                            <ResponsiveContainer width="100%" height={260}>
                                                <ComposedChart data={viewsData} margin={{ top: 5, left: -20, right: 5, bottom: 0 }}>
                                                    <defs>
                                                        <linearGradient id="overallViewGrad" x1="0" y1="0" x2="0" y2="1">
                                                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.25} />
                                                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                                                        </linearGradient>
                                                    </defs>
                                                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                                    <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" interval={Math.floor(viewsData.length / 6)} />
                                                    <YAxis yAxisId="left" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                                                    <Area yAxisId="left" type="monotone" dataKey="views" name="Ko'rishlar" stroke="#8b5cf6" strokeWidth={2.5} fill="url(#overallViewGrad)" />
                                                    <Line yAxisId="right" type="monotone" dataKey="likes" name="Likelar" stroke="#f43f5e" strokeWidth={2} dot={false} />
                                                </ComposedChart>
                                            </ResponsiveContainer>
                                        )}
                                    </>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* ── TAB 3: AUDIENCE ── */}
                    <TabsContent value="audience" className="mt-6 space-y-6">
                        <div className="grid sm:grid-cols-2 gap-5">
                            {/* Follower Growth */}
                            <Card className="border-border bg-card">
                                <CardHeader className="pb-3 border-b border-border/50">
                                    <CardTitle className="text-base font-bold flex items-center gap-2">
                                        <Users className="h-4 w-4 text-emerald-500" />
                                        Obunachi O'sishi (30 kun)
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4">
                                    <ResponsiveContainer width="100%" height={200}>
                                        <AreaChart data={followerGrowth} margin={{ top: 5, left: -20, right: 5, bottom: 0 }}>
                                            <defs>
                                                <linearGradient id="follGrowGrad" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                                                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                            <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" interval={6} />
                                            <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                            <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                                            <Area type="monotone" dataKey="followers" name="Obunachilar" stroke="#10b981" strokeWidth={2.5} fill="url(#follGrowGrad)" />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </CardContent>
                            </Card>

                            {/* Gender Donut */}
                            <Card className="border-border bg-card">
                                <CardHeader className="pb-3 border-b border-border/50">
                                    <CardTitle className="text-base font-bold">Jins Taqsimoti</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4 flex flex-col items-center">
                                    <ResponsiveContainer width="100%" height={180}>
                                        <PieChart>
                                            <Pie
                                                data={genderData}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={50}
                                                outerRadius={80}
                                                paddingAngle={3}
                                                dataKey="value"
                                            >
                                                {genderData.map((_, i) => (
                                                    <Cell key={i} fill={GENDER_COLORS[i]} />
                                                ))}
                                            </Pie>
                                            <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                                            <Legend />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Geo Distribution */}
                        <Card className="border-border bg-card">
                            <CardHeader className="pb-3 border-b border-border/50">
                                <CardTitle className="text-base font-bold flex items-center gap-2">
                                    <MapPin className="h-4 w-4 text-rose-500" />
                                    Geografik Taqsimot
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-4 grid sm:grid-cols-2 gap-6">
                                <div className="space-y-3">
                                    {audienceGeo.map((geo, i) => (
                                        <div key={geo.region}>
                                            <div className="flex justify-between text-sm mb-1">
                                                <span className="font-medium text-foreground">{geo.region}</span>
                                                <span className="font-black text-foreground">{geo.percent}%</span>
                                            </div>
                                            <div className="h-2 w-full bg-accent rounded-full overflow-hidden">
                                                <div
                                                    className="h-full rounded-full"
                                                    style={{ width: `${geo.percent}%`, backgroundColor: GEO_COLORS[i % GEO_COLORS.length] }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Age Groups */}
                                <div>
                                    <p className="text-sm font-bold text-foreground mb-3">Yosh Guruhlari</p>
                                    <ResponsiveContainer width="100%" height={200}>
                                        <BarChart data={audienceAge} layout="vertical" margin={{ top: 0, left: 0, right: 20, bottom: 0 }}>
                                            <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                                            <YAxis type="category" dataKey="group" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                            <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(v) => [`${v}%`, ""]} />
                                            <Bar dataKey="percent" name="%" fill="#8b5cf6" radius={[0, 4, 4, 0]} maxBarSize={20} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* ── TAB 4: RANKING ── */}
                    <TabsContent value="ranking" className="mt-6 space-y-5">
                        <div className="flex items-center justify-between">
                            <p className="text-sm text-muted-foreground">{content.length} ta kontent</p>
                            <Button variant="outline" size="sm" className="rounded-xl gap-2" onClick={exportCSV}>
                                <Download className="h-3.5 w-3.5" /> CSV Eksport
                            </Button>
                        </div>

                        {content.length === 0 ? (
                            <div className="flex flex-col items-center py-20 text-center">
                                <BarChart3 className="h-10 w-10 text-muted-foreground/30 mb-3" />
                                <p className="font-semibold">Kontent yo'q</p>
                                <p className="text-sm text-muted-foreground mt-1">Kontent yuklab analitika ko'ring</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto rounded-xl border border-border">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b border-border bg-accent/50">
                                            <th className="text-left p-3 font-semibold text-muted-foreground w-12">#</th>
                                            <th className="text-left p-3 font-semibold text-muted-foreground">Kontent</th>
                                            <th className="text-right p-3 font-semibold text-muted-foreground cursor-pointer hover:text-foreground select-none" onClick={() => handleSort("views")}>
                                                Ko'rish {sortKey === "views" ? (sortDesc ? "↓" : "↑") : ""}
                                            </th>
                                            <th className="text-right p-3 font-semibold text-muted-foreground cursor-pointer hover:text-foreground select-none" onClick={() => handleSort("likes")}>
                                                Like {sortKey === "likes" ? (sortDesc ? "↓" : "↑") : ""}
                                            </th>
                                            <th className="text-right p-3 font-semibold text-muted-foreground cursor-pointer hover:text-foreground select-none" onClick={() => handleSort("comments")}>
                                                Izoh {sortKey === "comments" ? (sortDesc ? "↓" : "↑") : ""}
                                            </th>
                                            <th className="text-right p-3 font-semibold text-muted-foreground cursor-pointer hover:text-foreground select-none" onClick={() => handleSort("engagement")}>
                                                Engage% {sortKey === "engagement" ? (sortDesc ? "↓" : "↑") : ""}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {[...content]
                                            .sort((a, b) => {
                                                const getVal = (item: any, key: string) => {
                                                    if (key === "engagement") return item.views > 0 ? ((item.likes + item.comments) / item.views * 100) : 0;
                                                    return item[key] || 0;
                                                };
                                                const valA = getVal(a, sortKey);
                                                const valB = getVal(b, sortKey);
                                                return sortDesc ? valB - valA : valA - valB;
                                            })
                                            .map((item, i) => {
                                                const eng = item.views > 0
                                                    ? ((item.likes + item.comments) / item.views * 100).toFixed(1)
                                                    : "0.0";
                                                return (
                                                    <tr
                                                        key={item.id}
                                                        className="border-b border-border/50 hover:bg-accent/30 transition-colors cursor-pointer"
                                                        onClick={() => handleSelect(item.id)}
                                                    >
                                                        <td className="p-3 text-muted-foreground font-mono">{i + 1}</td>
                                                        <td className="p-3">
                                                            <div className="flex items-center gap-2">
                                                                {item.type === "reel"
                                                                    ? <Video className="h-3.5 w-3.5 text-violet-500 shrink-0" />
                                                                    : <FileText className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                                                                }
                                                                <span className="truncate max-w-[200px] font-medium">{item.title}</span>
                                                            </div>
                                                        </td>
                                                        <td className="p-3 text-right font-mono">{item.views.toLocaleString()}</td>
                                                        <td className="p-3 text-right font-mono text-rose-500">{item.likes.toLocaleString()}</td>
                                                        <td className="p-3 text-right font-mono">{item.comments.toLocaleString()}</td>
                                                        <td className="p-3 text-right">
                                                            <span className={cn(
                                                                "font-bold",
                                                                parseFloat(eng) >= 5 ? "text-emerald-500" :
                                                                    parseFloat(eng) >= 2 ? "text-amber-500" : "text-muted-foreground"
                                                            )}>
                                                                {eng}%
                                                            </span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </TabsContent>
                </Tabs>
            </div>
        </>
    );
}
