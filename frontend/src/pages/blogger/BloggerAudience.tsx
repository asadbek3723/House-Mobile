import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Users, MapPin, TrendingUp, Clock, Loader2, UserPlus, UserMinus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
    AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
    Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from "recharts";
import { useAuthStore } from "@/store/authStore";
import { useBloggerStore } from "@/store/bloggerStore";
import { bloggerService } from "@/services/api/blogger";

// Constants & Mocks
const GEO_COLORS = ["#8b5cf6", "#6366f1", "#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#ec4899", "#64748b"];
const GENDER_COLORS = ["#6366f1", "#f43f5e"];
const DAYS_MAP = { "7": 7, "30": 30, "90": 90 } as const;

// No mock generators — real data only

export default function BloggerAudience() {
    const { user } = useAuthStore();
    const {
        totalFollowers, audienceGeo, audienceAge, setAudienceDemographics,
    } = useBloggerStore();

    const [daysRange, setDaysRange] = useState<"7" | "30" | "90">("30");
    const [followerData, setFollowerData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const hasAudienceData = audienceAge.length > 0;
    const genderData = hasAudienceData ? [
        { name: "Erkak", value: Math.round(audienceAge.reduce((s, a) => s + a.gender_m, 0) / audienceAge.length) },
        { name: "Ayol", value: Math.round(audienceAge.reduce((s, a) => s + a.gender_f, 0) / audienceAge.length) },
    ] : [];

    useEffect(() => {
        if (!user?.id) return;
        setLoading(true);
        Promise.all([
            audienceGeo.length === 0 ? bloggerService.getAudienceDemographics().then(d => setAudienceDemographics(d.geo, d.age)) : Promise.resolve(),
            bloggerService.getFollowerGrowth(user.id, DAYS_MAP[daysRange]).then(data => {
                setFollowerData(data);
            })
        ]).finally(() => setLoading(false));
    }, [user?.id, daysRange, audienceGeo.length, setAudienceDemographics]);

    if (loading && followerData.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh]">
                <Loader2 className="h-8 w-8 animate-spin text-emerald-500 mb-3" />
                <p className="text-sm font-semibold text-muted-foreground">Yuklanmoqda...</p>
            </div>
        );
    }

    return (
        <>
            <Helmet><title>Auditoriya | Blogger Panel</title></Helmet>

            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-black flex items-center gap-2">
                        <Users className="h-6 w-6 text-emerald-500" /> Auditoriya Holati
                    </h1>
                    <p className="text-sm text-muted-foreground mt-1">Obunachilarning to'liq tahlili va demografiyasi</p>
                </div>

                <div className="grid lg:grid-cols-2 gap-5">
                    {/* Follower Trend */}
                    <Card className="border-border bg-card lg:col-span-2">
                        <CardHeader className="pb-3 border-b border-border/50">
                            <div className="flex items-center justify-between">
                                <div>
                                    <CardTitle className="text-base font-bold flex items-center gap-2">
                                        <TrendingUp className="h-4 w-4 text-emerald-500" />
                                        Obunachi O'sishi
                                    </CardTitle>
                                    <CardDescription>Jami {totalFollowers.toLocaleString()} ta</CardDescription>
                                </div>
                                <Select value={daysRange} onValueChange={(v) => setDaysRange(v as any)}>
                                    <SelectTrigger className="w-[120px] rounded-xl h-8 text-xs">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="7">7 kun</SelectItem>
                                        <SelectItem value="30">30 kun</SelectItem>
                                        <SelectItem value="90">90 kun</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardHeader>
                        <CardContent className="pt-4">
                            <ResponsiveContainer width="100%" height={250}>
                                <AreaChart data={followerData} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="audFollowGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                    <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" interval={Math.floor(followerData.length / 6)} />
                                    <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                                    <Area type="monotone" dataKey="followers" name="Obunachilar" stroke="#10b981" strokeWidth={3} fill="url(#audFollowGrad)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>

                    {/* Follower Growth (real data only) */}
                    <Card className="border-border bg-card">
                        <CardHeader className="pb-3 border-b border-border/50">
                            <CardTitle className="text-base font-bold flex items-center gap-2">
                                <UserPlus className="h-4 w-4 text-emerald-500" />
                                Yangi Obunachilar
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4">
                            {followerData.length > 0 ? (
                                <ResponsiveContainer width="100%" height={220}>
                                    <BarChart data={followerData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                        <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" interval={Math.floor(followerData.length / 5)} />
                                        <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                        <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                                        <Bar dataKey="gained" name="Yangi obunachilar" fill="#10b981" radius={[4, 4, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
                                    <Users className="h-8 w-8 mb-2 opacity-30" />
                                    <p className="text-sm">Ma'lumotlar yig'ilmoqda</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Gender Donut */}
                    <Card className="border-border bg-card">
                        <CardHeader className="pb-3 border-b border-border/50">
                            <CardTitle className="text-base font-bold">Jins Haqida</CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4 flex flex-col items-center justify-center">
                            <ResponsiveContainer width="100%" height={220}>
                                <PieChart>
                                    <Pie data={genderData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={2} dataKey="value">
                                        {genderData.map((_, i) => <Cell key={i} fill={GENDER_COLORS[i % 2]} />)}
                                    </Pie>
                                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                                    <Legend wrapperStyle={{ fontSize: 12 }} />
                                </PieChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>

                    {/* Geo Distribution */}
                    <Card className="border-border bg-card">
                        <CardHeader className="pb-3 border-b border-border/50">
                            <CardTitle className="text-base font-bold flex items-center gap-2">
                                <MapPin className="h-4 w-4 text-rose-500" /> Auditoriya Geografiyasi
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-6 space-y-4">
                            {audienceGeo.length > 0 ? audienceGeo.map((geo, i) => (
                                <div key={geo.region}>
                                    <div className="flex items-center justify-between mb-1.5">
                                        <span className="text-sm font-semibold">{geo.region}</span>
                                        <span className="text-sm font-black">{geo.percent}%</span>
                                    </div>
                                    <div className="h-2 w-full bg-accent rounded-full overflow-hidden">
                                        <div
                                            className="h-full rounded-full"
                                            style={{ width: `${geo.percent}%`, backgroundColor: GEO_COLORS[i % GEO_COLORS.length] }}
                                        />
                                    </div>
                                </div>
                            )) : (
                                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                                    <MapPin className="h-8 w-8 mb-2 opacity-30" />
                                    <p className="text-sm">Ma'lumotlar yig'ilmoqda</p>
                                    <p className="text-xs mt-1">Auditoriya geografiyasi tez kunda ko'rsatiladi</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Age Groups & Heatmap in one card with Grid */}
                    <Card className="border-border bg-card lg:col-span-2">
                        <CardContent className="grid lg:grid-cols-2 gap-8 p-6">
                            {/* Age */}
                            <div>
                                <h3 className="text-base font-bold mb-4">Yosh Guruhlari</h3>
                                <ResponsiveContainer width="100%" height={200}>
                                    <BarChart data={audienceAge} layout="vertical" margin={{ top: 0, left: 0, right: 30, bottom: 0 }}>
                                        <XAxis type="number" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                                        <YAxis type="category" dataKey="group" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                                        <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(v) => [`${v}%`, ""]} />
                                        <Bar dataKey="percent" name="Auditoriya %" fill="#8b5cf6" radius={[0, 6, 6, 0]} barSize={24} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>

                            {/* Heatmap — placeholder */}
                            <div>
                                <h3 className="text-base font-bold flex items-center gap-2 mb-4">
                                    <Clock className="h-4 w-4 text-amber-500" /> Eng Faol Oqim
                                </h3>
                                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                                    <Clock className="h-8 w-8 mb-2 opacity-30" />
                                    <p className="text-sm">Tez kunda</p>
                                    <p className="text-xs mt-1">Faollik heatmap ma'lumotlari yig'ilmoqda</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                </div>
            </div>
        </>
    );
}
