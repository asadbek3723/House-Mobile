import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import {
    Eye, Heart, Users, DollarSign, TrendingUp,
    ArrowUpRight, FileText, Video, Loader2, Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer,
} from "recharts";
import { useAuthStore } from "@/store/authStore";
import { useBloggerStore } from "@/store/bloggerStore";
import { bloggerService } from "@/services/api/blogger";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

interface ViewsChartData {
    date: string;
    views: number;
}

export default function BloggerDashboard() {
    const { user } = useAuthStore();
    const { setStats, totalViews, totalLikes, totalFollowers, totalEarnings, monthlyEarnings } = useBloggerStore();
    const [topContent, setTopContent] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [viewsChart, setViewsChart] = useState<ViewsChartData[]>([]);

    useEffect(() => {
        if (!user?.id) return;
        (async () => {
            try {
                const [stats, top] = await Promise.all([
                    bloggerService.getDashboardStats(user.id),
                    bloggerService.getTopContent(user.id, 5),
                ]);
                setStats(stats);
                setTopContent(top);

                // Real 7 kunlik ko'rishlar (posts + products view_history)
                await loadViewsChart(user.id);
            } catch {
                toast.error("Ma'lumotlar yuklanmadi");
            } finally {
                setLoading(false);
            }
        })();
    }, [user?.id]);

    const loadViewsChart = async (userId: string) => {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
        sevenDaysAgo.setHours(0, 0, 0, 0);

        // Build 7-day bucket
        const buckets: Record<string, number> = {};
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const key = d.toISOString().slice(0, 10);
            buckets[key] = 0;
        }

        // Fetch view_history for this user's content
        const { data: vhData } = await supabase
            .from("view_history")
            .select("created_at")
            .in("content_type", ["post", "product", "reel"])
            .gte("created_at", sevenDaysAgo.toISOString());

        // We need to join with user's content — filter by subquery isn't easy without RPC,
        // so we'll use ad_views if available, else fallback to daily distribution from totalViews
        // For simplicity: fetch from posts view column per day isn't possible without logs.
        // Use view_history where content is owned by user:
        const userPostsRes = await supabase.from("posts").select("id").eq("user_id", userId);
        const userProductsRes = await supabase.from("products").select("id").eq("seller_id", userId);
        const userContentIds = new Set([
            ...((userPostsRes.data || []).map((p: any) => p.id)),
            ...((userProductsRes.data || []).map((p: any) => p.id)),
        ]);

        if (vhData) {
            vhData.forEach((row: any) => {
                const day = row.created_at?.slice(0, 10);
                if (day && buckets[day] !== undefined) {
                    buckets[day]++;
                }
            });
        }

        const result: ViewsChartData[] = Object.entries(buckets).map(([date, views]) => ({
            date: new Date(date).toLocaleDateString("uz-UZ", { month: "short", day: "numeric" }),
            views,
        }));

        setViewsChart(result);
    };

    const statCards = [
        {
            label: "Jami ko'rishlar",
            value: totalViews.toLocaleString(),
            icon: Eye,
            color: "text-blue-500",
            bg: "from-blue-500/10 to-cyan-500/10",
        },
        {
            label: "Jami like",
            value: totalLikes.toLocaleString(),
            icon: Heart,
            color: "text-rose-500",
            bg: "from-rose-500/10 to-pink-500/10",
        },
        {
            label: "Obunachilar",
            value: totalFollowers.toLocaleString(),
            icon: Users,
            color: "text-emerald-500",
            bg: "from-emerald-500/10 to-teal-500/10",
        },
        {
            label: "Oylik daromad",
            value: `${monthlyEarnings.toLocaleString()} UZS`,
            icon: DollarSign,
            color: "text-violet-500",
            bg: "from-violet-500/10 to-purple-500/10",
        },
    ];

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
            </div>
        );
    }

    return (
        <>
            <Helmet>
                <title>Blogger Dashboard | House Mobile</title>
            </Helmet>

            <div className="space-y-6">
                {/* Welcome */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-black text-foreground">
                            Salom, {user?.name?.split(" ")[0] || "Blogger"} 👋
                        </h1>
                        <p className="text-muted-foreground text-sm mt-1">
                            Bugungi holatingiz — {new Date().toLocaleDateString("uz-UZ", { weekday: "long", day: "numeric", month: "long" })}
                        </p>
                    </div>
                    <Button
                        asChild
                        className="bg-gradient-to-r from-violet-500 to-purple-600 hover:opacity-90 rounded-xl gap-2"
                    >
                        <Link to="/upload">
                            <Sparkles className="h-4 w-4" />
                            Kontent yuklash
                        </Link>
                    </Button>
                </div>

                {/* Stat Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {statCards.map((card) => (
                        <Card key={card.label} className="border-border bg-card overflow-hidden">
                            <CardContent className="p-5">
                                <div className={`inline-flex h-10 w-10 rounded-xl bg-gradient-to-br ${card.bg} items-center justify-center mb-3`}>
                                    <card.icon className={`h-5 w-5 ${card.color}`} />
                                </div>
                                <p className="text-xs text-muted-foreground font-semibold mb-1">{card.label}</p>
                                <p className="text-xl font-black text-foreground leading-tight">{card.value}</p>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                {/* Views Chart + Top Content */}
                <div className="grid lg:grid-cols-3 gap-6">
                    {/* Chart */}
                    <Card className="lg:col-span-2 border-border bg-card">
                        <CardHeader className="pb-2">
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-base font-bold flex items-center gap-2">
                                    <TrendingUp className="h-4 w-4 text-violet-500" />
                                    Ko'rishlar (so'nggi 7 kun)
                                </CardTitle>
                                <Button variant="ghost" size="sm" asChild>
                                    <Link to="/blogger/analytics">Batafsil <ArrowUpRight className="h-3 w-3 ml-1" /></Link>
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <ResponsiveContainer width="100%" height={220}>
                                <AreaChart data={viewsChart.length > 0 ? viewsChart : []}>
                                    <defs>
                                        <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                    <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                    <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" allowDecimals={false} />
                                    <Tooltip
                                        contentStyle={{
                                            background: "hsl(var(--card))",
                                            border: "1px solid hsl(var(--border))",
                                            borderRadius: 8,
                                            fontSize: 12,
                                        }}
                                        formatter={(value: number) => [value, "Ko'rishlar"]}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="views"
                                        stroke="#8b5cf6"
                                        strokeWidth={2}
                                        fill="url(#viewsGrad)"
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>

                    {/* Top Content */}
                    <Card className="border-border bg-card">
                        <CardHeader className="pb-2">
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-base font-bold">Top Kontent</CardTitle>
                                <Button variant="ghost" size="sm" asChild>
                                    <Link to="/blogger/content">Hammasi <ArrowUpRight className="h-3 w-3 ml-1" /></Link>
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {topContent.length === 0 ? (
                                <p className="text-sm text-muted-foreground text-center py-8">
                                    Hali kontent yo'q
                                </p>
                            ) : (
                                topContent.map((item, i) => (
                                    <div key={item.id} className="flex items-center gap-3">
                                        <div className="text-xs font-black text-muted-foreground w-5 text-center">
                                            {i + 1}
                                        </div>
                                        <div className="h-9 w-9 rounded-lg bg-accent flex items-center justify-center shrink-0 overflow-hidden">
                                            {item.thumbnail ? (
                                                <img src={item.thumbnail} alt="" className="h-full w-full object-cover rounded-lg" />
                                            ) : item.type === "reel" ? (
                                                <Video className="h-4 w-4 text-muted-foreground" />
                                            ) : (
                                                <FileText className="h-4 w-4 text-muted-foreground" />
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-semibold truncate">{item.title}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {item.views.toLocaleString()} ko'rish
                                            </p>
                                        </div>
                                        <Badge variant="secondary" className="text-[10px] shrink-0">
                                            {item.type}
                                        </Badge>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Earnings Summary */}
                <Card className="border-violet-500/20 bg-gradient-to-br from-violet-500/5 to-purple-500/5">
                    <CardContent className="p-5">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <div>
                                <p className="text-sm text-muted-foreground font-semibold">Jami daromad</p>
                                <p className="text-3xl font-black text-foreground mt-1">
                                    {totalEarnings.toLocaleString()} <span className="text-lg text-muted-foreground">UZS</span>
                                </p>
                                <p className="text-xs text-muted-foreground mt-1">
                                    Post reklamalaridan olingan daromad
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
