import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useSearchParams, Link } from "react-router-dom";
import {
    Eye, Heart, DollarSign, TrendingUp, Loader2,
    BarChart3, ChevronDown, FileText, Video,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    AreaChart, Area, BarChart, Bar, XAxis, YAxis,
    CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useAuthStore } from "@/store/authStore";
import { useBloggerStore } from "@/store/bloggerStore";
import { bloggerService } from "@/services/api/blogger";
import { toast } from "sonner";

export default function BloggerAnalytics() {
    const { user } = useAuthStore();
    const { content, setContent, analytics, analyticsLoading, setAnalytics, setAnalyticsLoading } = useBloggerStore();
    const [searchParams, setSearchParams] = useSearchParams();
    const [selectedId, setSelectedId] = useState<string>(searchParams.get("id") || "");
    const [selectedType, setSelectedType] = useState<"post" | "reel">(
        (searchParams.get("type") as "post" | "reel") || "post"
    );

    // Content ro'yxatini yuklash (select uchun)
    useEffect(() => {
        if (!user?.id || content.length > 0) return;
        bloggerService.getMyContent(user.id).then(setContent).catch(() => {});
    }, [user?.id]);

    // Tanlangan content analytics yuklash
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

    const statCards = analytics
        ? [
            { label: "Jami ko'rish", value: analytics.total_views.toLocaleString(), icon: Eye, color: "text-blue-500", bg: "from-blue-500/10 to-cyan-500/10" },
            { label: "Jami like", value: analytics.total_likes.toLocaleString(), icon: Heart, color: "text-rose-500", bg: "from-rose-500/10 to-pink-500/10" },
            { label: "Daromad", value: `${analytics.total_earnings.toLocaleString()} UZS`, icon: DollarSign, color: "text-violet-500", bg: "from-violet-500/10 to-purple-500/10" },
        ]
        : [];

    return (
        <>
            <Helmet>
                <title>Analitika | Blogger Panel</title>
            </Helmet>

            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-black">Kontent Analitikasi</h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Har bir post yoki reel uchun batafsil statistika
                    </p>
                </div>

                {/* Content Selector */}
                <Card className="border-border bg-card">
                    <CardContent className="p-4">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                            <div className="flex-1">
                                <p className="text-xs font-semibold text-muted-foreground mb-2">Kontent tanlang</p>
                                <Select value={selectedId} onValueChange={handleSelect}>
                                    <SelectTrigger className="rounded-xl">
                                        <SelectValue placeholder="Kontent tanlang..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {content.map((c) => (
                                            <SelectItem key={c.id} value={c.id}>
                                                <div className="flex items-center gap-2">
                                                    {c.type === "reel" ? (
                                                        <Video className="h-3.5 w-3.5 text-violet-500" />
                                                    ) : (
                                                        <FileText className="h-3.5 w-3.5 text-blue-500" />
                                                    )}
                                                    <span className="truncate max-w-[280px]">{c.title}</span>
                                                </div>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Loading */}
                {analyticsLoading && (
                    <div className="flex items-center justify-center py-16">
                        <Loader2 className="h-7 w-7 animate-spin text-violet-500" />
                    </div>
                )}

                {/* Empty state */}
                {!selectedId && !analyticsLoading && (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                        <div className="h-16 w-16 rounded-2xl bg-violet-500/10 flex items-center justify-center mb-4">
                            <BarChart3 className="h-8 w-8 text-violet-500" />
                        </div>
                        <p className="font-semibold">Kontent tanlang</p>
                        <p className="text-sm text-muted-foreground mt-1">
                            Analitikani ko'rish uchun yuqoridan kontent tanlang
                        </p>
                    </div>
                )}

                {/* Analytics Data */}
                {analytics && !analyticsLoading && (
                    <div className="space-y-6">
                        {/* Title */}
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-violet-500/10 flex items-center justify-center">
                                {selectedType === "reel" ? (
                                    <Video className="h-5 w-5 text-violet-500" />
                                ) : (
                                    <FileText className="h-5 w-5 text-violet-500" />
                                )}
                            </div>
                            <div>
                                <p className="font-bold text-foreground">{analytics.title}</p>
                                <Badge variant="secondary" className="text-[10px]">{selectedType}</Badge>
                            </div>
                        </div>

                        {/* Stat Cards */}
                        <div className="grid grid-cols-3 gap-4">
                            {statCards.map((card) => (
                                <Card key={card.label} className="border-border bg-card">
                                    <CardContent className="p-4">
                                        <div className={`inline-flex h-9 w-9 rounded-lg bg-gradient-to-br ${card.bg} items-center justify-center mb-2`}>
                                            <card.icon className={`h-4 w-4 ${card.color}`} />
                                        </div>
                                        <p className="text-xs text-muted-foreground font-semibold">{card.label}</p>
                                        <p className="text-lg font-black mt-0.5">{card.value}</p>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>

                        {/* Views Chart */}
                        <Card className="border-border bg-card">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-base font-bold flex items-center gap-2">
                                    <TrendingUp className="h-4 w-4 text-violet-500" />
                                    Kunlik ko'rishlar
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {analytics.daily_views.length === 0 ? (
                                    <div className="flex items-center justify-center h-40 text-sm text-muted-foreground">
                                        Ko'rish ma'lumotlari yo'q
                                    </div>
                                ) : (
                                    <ResponsiveContainer width="100%" height={240}>
                                        <AreaChart data={analytics.daily_views}>
                                            <defs>
                                                <linearGradient id="viewGrad" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                                                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                            <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                            <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                            <Tooltip
                                                contentStyle={{
                                                    background: "hsl(var(--card))",
                                                    border: "1px solid hsl(var(--border))",
                                                    borderRadius: 8,
                                                    fontSize: 12,
                                                }}
                                            />
                                            <Area
                                                type="monotone"
                                                dataKey="views"
                                                stroke="#8b5cf6"
                                                strokeWidth={2}
                                                fill="url(#viewGrad)"
                                            />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}
            </div>
        </>
    );
}
