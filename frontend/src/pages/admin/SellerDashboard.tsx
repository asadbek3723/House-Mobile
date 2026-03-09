import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import {
    ShoppingBag,
    TrendingUp,
    Eye,
    Package,
    Loader2,
    ArrowUpRight,
    ArrowDownRight,
    Clock,
    CheckCircle2,
    XCircle,
    DollarSign,
    AlertCircle,
    Users,
    BarChart3,
    Percent,
    Gift,
    Star,
    ChevronRight,
    PackageCheck,
    Truck,
    RefreshCw,
    Plus,
    Settings,
    Star,
    BarChart3,
    Megaphone,
    Upload,
    Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useNavigate } from "react-router-dom";
import { formatPriceNumber } from "@/lib/utils";
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
} from 'recharts';
import { toast } from "sonner";
import { Helmet } from "react-helmet-async";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

interface DashboardStats {
    totalRevenue: number;
    totalOrders: number;
    totalViews: number;
    activeProducts: number;
    pendingOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    averageOrderValue: number;
    conversionRate: number;
    totalCustomers: number;
}

interface RevenueData {
    date: string;
    revenue: number;
    orders: number;
}

interface RecentOrder {
    id: string;
    order_number: string;
    customer_name: string;
    total_amount: number;
    currency: string;
    status: string;
    created_at: string;
}

const STATUS_COLORS: Record<string, string> = {
    CREATED: 'text-amber-500 bg-amber-500/10',
    PAID: 'text-blue-500 bg-blue-500/10',
    ESCROW_HOLD: 'text-emerald-500 bg-emerald-500/10',
    DELIVERED: 'text-indigo-500 bg-indigo-500/10',
    CONFIRMED: 'text-green-600 bg-green-500/10',
    COMPLETED: 'text-green-700 bg-green-600/10',
    DISPUTE: 'text-red-500 bg-red-500/10',
    REFUNDED: 'text-zinc-500 bg-zinc-500/10',
};

const STATUS_LABELS: Record<string, string> = {
    CREATED: 'Yangi', PAID: "To'landi", ESCROW_HOLD: 'Qabul', DELIVERED: 'Yo\'lda',
    CONFIRMED: 'Tasdiqlandi', COMPLETED: 'Yakunlandi', DISPUTE: 'Muammo', REFUNDED: 'Qaytarildi',
};

export default function SellerDashboard() {
    const { user } = useAuthStore();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [stats, setStats] = useState<DashboardStats>({
        totalRevenue: 0, totalOrders: 0, totalViews: 0, activeProducts: 0,
        pendingOrders: 0, completedOrders: 0, cancelledOrders: 0,
        averageOrderValue: 0, conversionRate: 0, totalCustomers: 0,
    });
    const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
    const [revenueData, setRevenueData] = useState<RevenueData[]>([]);
    const [selectedPeriod, setSelectedPeriod] = useState<'7d' | '30d' | '90d'>('7d');
    const [trend, setTrend] = useState({ percentage: 0, isPositive: true });

    // Low stock mock logic (since we only have in_stock boolean currently)
    const [outOfStockCount, setOutOfStockCount] = useState(0);

    useEffect(() => {
        if (!user || (user.role !== 'blogger' && user.role !== 'super_admin' && user.role !== 'seller')) {
            navigate("/");
        }
    }, [user, navigate]);

    useEffect(() => {
        fetchData();
    }, [user, selectedPeriod]);

    const fetchData = async (isRefresh = false) => {
        if (!user) return;
        try {
            isRefresh ? setRefreshing(true) : setLoading(true);

            const now = new Date();
            const daysAgo = selectedPeriod === '7d' ? 7 : selectedPeriod === '30d' ? 30 : 90;
            const startDate = new Date(now.getTime() - daysAgo * 86400000);

            // Products
            const { data: products } = await supabase
                .from('products')
                .select('id, views, price, title, category, in_stock')
                .eq('seller_id', user.id);

            const productIds = products?.map(p => p.id) || [];
            const totalViews = products?.reduce((a, p) => a + (p.views || 0), 0) || 0;
            const activeProducts = products?.filter(p => p.in_stock).length || 0;
            const outOfStock = products?.filter(p => !p.in_stock).length || 0;

            setOutOfStockCount(outOfStock);

            if (productIds.length === 0) {
                setStats(s => ({ ...s, totalViews, activeProducts }));
                setLoading(false); setRefreshing(false);
                return;
            }

            // Order items
            const { data: orderItems } = await supabase
                .from('order_items')
                .select('order_id, price, quantity, product_id')
                .in('product_id', productIds);

            const uniqueOrderIds = Array.from(new Set(orderItems?.map(oi => oi.order_id) || []));

            // Orders
            const { data: orders } = uniqueOrderIds.length > 0
                ? await supabase.from('orders').select('*').in('id', uniqueOrderIds).order('created_at', { ascending: false })
                : { data: [] };

            const filtered = (orders || []).filter(o => new Date(o.created_at) >= startDate);
            const totalRevenue = orderItems?.reduce((a, i) => a + Number(i.price) * i.quantity, 0) || 0;
            const pending = filtered.filter(o => ['CREATED', 'PAID', 'ESCROW_HOLD'].includes(o.status)).length;
            const completed = filtered.filter(o => ['COMPLETED', 'CONFIRMED'].includes(o.status)).length;
            const cancelled = filtered.filter(o => ['CANCELLED', 'REFUNDED'].includes(o.status)).length;
            const uniqueCustomers = new Set(filtered.map(o => o.user_id)).size;

            setStats({
                totalRevenue, totalOrders: filtered.length, totalViews, activeProducts,
                pendingOrders: pending, completedOrders: completed, cancelledOrders: cancelled,
                averageOrderValue: filtered.length > 0 ? totalRevenue / filtered.length : 0,
                conversionRate: totalViews > 0 ? (filtered.length / totalViews * 100) : 0,
                totalCustomers: uniqueCustomers,
            });

            setRecentOrders((orders || []).slice(0, 6).map(o => ({
                id: o.id, order_number: o.order_number, customer_name: o.customer_name,
                total_amount: o.total_amount, currency: o.currency, status: o.status, created_at: o.created_at,
            })));

            // Revenue chart
            const revenueByDate = new Map<string, { revenue: number; orders: number }>();
            for (let i = 0; i < daysAgo; i++) {
                const d = new Date(now.getTime() - i * 86400000);
                revenueByDate.set(d.toISOString().split('T')[0], { revenue: 0, orders: 0 });
            }
            filtered.forEach(order => {
                const key = new Date(order.created_at).toISOString().split('T')[0];
                const rev = orderItems?.filter(oi => oi.order_id === order.id)
                    .reduce((a, i) => a + Number(i.price) * i.quantity, 0) || 0;
                if (revenueByDate.has(key)) {
                    const cur = revenueByDate.get(key)!;
                    revenueByDate.set(key, { revenue: cur.revenue + rev, orders: cur.orders + 1 });
                }
            });

            const chartData = Array.from(revenueByDate.entries())
                .map(([date, d]) => ({
                    date: new Date(date).toLocaleDateString('uz-UZ', { month: 'short', day: 'numeric' }),
                    revenue: d.revenue, orders: d.orders,
                })).reverse();
            setRevenueData(chartData);

            // Trend
            if (chartData.length >= 2) {
                const half = Math.floor(chartData.length / 2);
                const first = chartData.slice(0, half).reduce((a, d) => a + d.revenue, 0) / half;
                const second = chartData.slice(half).reduce((a, d) => a + d.revenue, 0) / (chartData.length - half);
                const pct = first === 0 ? 0 : ((second - first) / first) * 100;
                setTrend({ percentage: Math.abs(pct), isPositive: pct >= 0 });
            }

        } catch (err) {
            console.error(err);
            toast.error("Ma'lumotlarni yuklashda xatolik");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    if (loading) {
        return (
            <div className="h-screen flex flex-col items-center justify-center gap-4">
                <Loader2 className="h-10 w-10 text-primary animate-spin" />
                <p className="text-muted-foreground font-semibold animate-pulse">Yuklanmoqda...</p>
            </div>
        );
    }

    const kpiCards = [
        {
            label: "Jami tushum", value: `${formatPriceNumber(stats.totalRevenue)} UZS`,
            icon: DollarSign, color: "emerald", trend: trend,
            sub: `${stats.totalOrders} buyurtma`,
        },
        {
            label: "Kutayotgan", value: stats.pendingOrders.toString(),
            icon: Clock, color: "amber",
            trend: null, sub: "Yangi buyurtmalar",
        },
        {
            label: "Ko'rishlar", value: formatPriceNumber(stats.totalViews),
            icon: Eye, color: "purple",
            trend: null, sub: `${stats.conversionRate.toFixed(2)}% konversiya`,
        },
        {
            label: "Faol tovarlar", value: stats.activeProducts.toString(),
            icon: Package, color: "blue",
            trend: null, sub: `${stats.totalCustomers} mijoz`,
        },
    ];

    const colorMap: Record<string, string> = {
        emerald: "bg-emerald-500/10 text-emerald-500 border-l-emerald-500",
        amber: "bg-amber-500/10 text-amber-500 border-l-amber-500",
        purple: "bg-purple-500/10 text-purple-500 border-l-purple-500",
        blue: "bg-blue-500/10 text-blue-500 border-l-blue-500",
    };

    return (
        <div className="min-h-screen pb-24 md:pb-12 pt-20">
            <Helmet><title>Sotuvchi Kabineti — House Mobile</title></Helmet>

            <div className="max-w-[1400px] mx-auto px-4 md:px-6">

                {/* ── Header ── */}
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-black tracking-tight">
                            Xush kelibsiz, {user?.name?.split(' ')[0] || 'Sotuvchi'} 👋
                        </h1>
                        <p className="text-sm text-muted-foreground mt-0.5">Do'koningiz bugungi holati</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="ghost" size="icon" className="rounded-xl" onClick={() => fetchData(true)} disabled={refreshing}>
                            <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
                        </Button>
                        <Button className="hidden md:flex rounded-xl font-bold gap-2 bg-gradient-to-r from-primary to-blue-600 hover:opacity-90" onClick={() => navigate('/upload-product')}>
                            <Plus className="h-4 w-4" />
                            Yangi mahsulot
                        </Button>
                    </div>
                </div>

                {/* ── Period Selector ── */}
                <Tabs value={selectedPeriod} onValueChange={v => setSelectedPeriod(v as any)} className="mb-6">
                    <TabsList className="bg-muted/60 p-1">
                        <TabsTrigger value="7d" className="rounded-lg text-sm font-semibold">7 kun</TabsTrigger>
                        <TabsTrigger value="30d" className="rounded-lg text-sm font-semibold">30 kun</TabsTrigger>
                        <TabsTrigger value="90d" className="rounded-lg text-sm font-semibold">90 kun</TabsTrigger>
                    </TabsList>
                </Tabs>

                {/* ── Action Center & AI Insights ── */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mb-6">
                    {/* Action Center */}
                    <Card className="shadow-sm border-blue-500/20 bg-gradient-to-br from-blue-500/5 to-transparent relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 blur-3xl rounded-full -mr-16 -mt-16 pointer-events-none" />
                        <CardHeader className="pb-2">
                            <CardTitle className="text-base font-bold flex items-center gap-2">
                                <Zap className="h-5 w-5 text-blue-500" />
                                Tezkor Vazifalar (Action Center)
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3 relative z-10">
                            {stats.pendingOrders > 0 ? (
                                <div className="flex items-center justify-between p-3 rounded-xl bg-background border border-border">
                                    <div className="flex items-center gap-3">
                                        <div className="h-8 w-8 rounded-full bg-amber-500/10 flex items-center justify-center">
                                            <Package className="h-4 w-4 text-amber-500" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-foreground">{stats.pendingOrders} ta buyurtma jo'natilishi kutmoqda</p>
                                            <p className="text-xs text-muted-foreground">Mijozlar buyurtmani kutyapti</p>
                                        </div>
                                    </div>
                                    <Button size="sm" onClick={() => navigate('/seller/orders')} className="rounded-lg">
                                        Bajarish
                                    </Button>
                                </div>
                            ) : (
                                <div className="flex items-center gap-3 p-3 rounded-xl bg-background border border-border opacity-70">
                                    <div className="h-8 w-8 rounded-full bg-emerald-500/10 flex items-center justify-center">
                                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                    </div>
                                    <p className="text-sm font-semibold text-foreground">Barcha buyurtmalar jo'natilgan</p>
                                </div>
                            )}

                            {outOfStockCount > 0 && (
                                <div className="flex items-center justify-between p-3 rounded-xl bg-background border border-border">
                                    <div className="flex items-center gap-3">
                                        <div className="h-8 w-8 rounded-full bg-red-500/10 flex items-center justify-center">
                                            <AlertCircle className="h-4 w-4 text-red-500" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-foreground">{outOfStockCount} ta tovar zaxirasi tugagan</p>
                                            <p className="text-xs text-muted-foreground">Savdo to'xtab qolmasligi uchun yangilang</p>
                                        </div>
                                    </div>
                                    <Button size="sm" variant="outline" onClick={() => navigate('/seller/inventory')} className="rounded-lg">
                                        Ko'rish
                                    </Button>
                                </div>
                            )}

                            {stats.pendingOrders === 0 && outOfStockCount === 0 && (
                                <p className="text-xs text-muted-foreground mt-2">Sizda hozircha tezkor vazifalar yo'q. Dam olishingiz mumkin! ☕</p>
                            )}
                        </CardContent>
                    </Card>

                    {/* AI Insights */}
                    <Card className="shadow-sm border-purple-500/20 bg-gradient-to-br from-purple-500/5 to-transparent relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 blur-3xl rounded-full -mr-16 -mt-16 pointer-events-none" />
                        <CardHeader className="pb-2">
                            <CardTitle className="text-base font-bold flex items-center gap-2">
                                <Lightbulb className="h-5 w-5 text-purple-500" />
                                Sun'iy Intellekt Maslahati
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="relative z-10">
                            <div className="p-4 rounded-xl bg-background border border-border">
                                {stats.activeProducts === 0 ? (
                                    <p className="text-sm">Do'koningizda hali tovar yo'q. Birinchi tovaringizni qo'shing va savdoni boshlang!</p>
                                ) : stats.totalViews === 0 ? (
                                    <p className="text-sm">Tovarlaringiz ko'rilmayapti. Sarlavha va rasmlarni jozibali qilib o'zgartirib ko'ring yoki Aksiyada ishtirok eting.</p>
                                ) : stats.conversionRate < 1 ? (
                                    <div>
                                        <p className="text-sm font-semibold mb-1">Tovarlaringiz ko'p ko'rilyapti, lekin savdo past ({stats.conversionRate.toFixed(1)}%).</p>
                                        <p className="text-xs text-muted-foreground">Maslahat: Raqobatchilar narxlarini tekshiring. Narxlarni 5% tushirib ko'rsangiz, konversiya (buyurtmalar) 3 barobarigacha oshishi mumkin.</p>
                                    </div>
                                ) : trend.percentage > 10 && trend.isPositive ? (
                                    <div>
                                        <p className="text-sm font-semibold mb-1">Tabriklaymiz! Savdo hajmingiz o'smoqda (+{trend.percentage.toFixed(0)}%).</p>
                                        <p className="text-xs text-muted-foreground">Maslahat: Hozirgi o'sish sur'atidan foydalanib, Bloggerlar bilan "Affiliate" (Hamkorlik) kampaniyasini ishga tushirsangiz savdoni yanada tezlashtirasiz.</p>
                                    </div>
                                ) : (
                                    <div>
                                        <p className="text-sm font-semibold mb-1">Savdo barqaror ketmoqda.</p>
                                        <p className="text-xs text-muted-foreground">Kengroq auditoriyani jalb qilish uchun yangi va trenddagi turkumlarga oid tovarlarni ro'yxatdan o'tkazing.</p>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* ── KPI Cards ── */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-6">
                    {kpiCards.map((card) => {
                        const colors = colorMap[card.color];
                        return (
                            <Card key={card.label} className={cn("border-l-4 hover:shadow-lg transition-all", colors.split(' ')[2])}>
                                <CardContent className="p-4 md:p-5">
                                    <div className="flex items-start justify-between mb-3">
                                        <div className={cn("p-2 rounded-xl", colors.split(' ')[0])}>
                                            <card.icon className={cn("h-5 w-5", colors.split(' ')[1])} />
                                        </div>
                                        {card.trend && (
                                            <Badge variant="outline" className={cn(
                                                "text-[10px] px-2 py-0.5 gap-0.5",
                                                card.trend.isPositive ? "text-emerald-600 border-emerald-500/30 bg-emerald-500/5" : "text-red-600 border-red-500/30 bg-red-500/5"
                                            )}>
                                                {card.trend.isPositive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                                                {card.trend.percentage.toFixed(1)}%
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-xl md:text-2xl font-black leading-tight truncate">{card.value}</p>
                                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mt-1">{card.label}</p>
                                    <p className="text-[11px] text-muted-foreground mt-0.5">{card.sub}</p>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>

                {/* ── Charts + Orders Row ── */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 md:gap-6 mb-6">

                    {/* Revenue Chart */}
                    <Card className="xl:col-span-2 shadow-sm">
                        <CardHeader className="pb-2">
                            <div className="flex items-center justify-between">
                                <div>
                                    <CardTitle className="text-base font-bold">Daromad grafigi</CardTitle>
                                    <p className="text-xs text-muted-foreground mt-0.5">So'nggi {selectedPeriod === '7d' ? '7' : selectedPeriod === '30d' ? '30' : '90'} kun</p>
                                </div>
                                <Badge variant={trend.isPositive ? "default" : "destructive"} className="gap-1 text-xs">
                                    {trend.isPositive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                                    {trend.percentage.toFixed(1)}%
                                </Badge>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="h-[240px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={revenueData}>
                                        <defs>
                                            <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#3C50E0" stopOpacity={0.25} />
                                                <stop offset="95%" stopColor="#3C50E0" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.5} />
                                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                                        <YAxis axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
                                        <Tooltip
                                            contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 8px 30px -4px rgba(0,0,0,.15)', backgroundColor: 'hsl(var(--card))' }}
                                            formatter={(val: number) => [`${formatPriceNumber(val)} UZS`, 'Tushum']}
                                        />
                                        <Area type="monotone" dataKey="revenue" stroke="#3C50E0" strokeWidth={2.5} fillOpacity={1} fill="url(#rev)" dot={false} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Recent Orders */}
                    <Card className="shadow-sm">
                        <CardHeader className="pb-3">
                            <div className="flex items-center justify-between">
                                <CardTitle className="text-base font-bold">So'nggi buyurtmalar</CardTitle>
                                <Link to="/seller/orders" className="text-xs font-semibold text-primary hover:underline flex items-center gap-1">
                                    Hammasi <ChevronRight className="h-3 w-3" />
                                </Link>
                            </div>
                        </CardHeader>
                        <CardContent className="px-3 pb-3">
                            {recentOrders.length > 0 ? (
                                <div className="space-y-2">
                                    {recentOrders.map(order => (
                                        <div
                                            key={order.id}
                                            className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors cursor-pointer group"
                                            onClick={() => navigate('/seller/orders')}
                                        >
                                            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary/20 to-blue-600/20 flex items-center justify-center text-primary font-black text-sm shrink-0">
                                                {order.customer_name?.charAt(0)?.toUpperCase() || 'M'}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-semibold truncate">{order.customer_name}</p>
                                                <p className="text-[11px] text-muted-foreground">#{order.order_number}</p>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <p className="text-sm font-bold">{formatPriceNumber(order.total_amount)}</p>
                                                <span className={cn("text-[10px] font-semibold px-1.5 py-0.5 rounded-full", STATUS_COLORS[order.status] || 'text-muted-foreground bg-muted')}>
                                                    {STATUS_LABELS[order.status] || order.status}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-10">
                                    <ShoppingBag className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                                    <p className="text-sm text-muted-foreground">Hozircha buyurtmalar yo'q</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* ── Quick Actions ── */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {[
                        { label: 'Buyurtmalar', icon: ShoppingBag, path: '/seller/orders', color: 'blue', badge: stats.pendingOrders > 0 ? stats.pendingOrders : null },
                        { label: 'Inventar', icon: Package, path: '/seller/inventory', color: 'purple', badge: null },
                        { label: 'Moliya', icon: DollarSign, path: '/seller/financial', color: 'emerald', badge: null },
                        { label: 'Hamkorlik', icon: Megaphone, path: '/seller/campaigns', color: 'orange', badge: "Yangi" },
                        { label: 'Analitika', icon: BarChart3, path: '/seller/analytics', color: 'amber', badge: null },
                        { label: 'Sharhlar', icon: Star, path: '/seller/reviews', color: 'yellow', badge: null },
                        { label: 'Sozlamalar', icon: Settings, path: '/seller/settings', color: 'zinc', badge: null },
                    ].map(item => (
                        <Card
                            key={item.path}
                            className="cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all active:scale-95"
                            onClick={() => navigate(item.path)}
                        >
                            <CardContent className="p-4 flex flex-col items-center justify-center gap-2 text-center">
                                <div className={cn(
                                    "h-10 w-10 rounded-xl flex items-center justify-center relative",
                                    item.color === 'blue' && "bg-blue-500/10 text-blue-500",
                                    item.color === 'purple' && "bg-purple-500/10 text-purple-500",
                                    item.color === 'emerald' && "bg-emerald-500/10 text-emerald-500",
                                    item.color === 'orange' && "bg-orange-500/10 text-orange-500",
                                    item.color === 'amber' && "bg-amber-500/10 text-amber-500",
                                    item.color === 'yellow' && "bg-yellow-500/10 text-yellow-500",
                                    item.color === 'zinc' && "bg-zinc-500/10 text-zinc-500",
                                )}>
                                    <item.icon className="h-5 w-5" />
                                    {item.badge && (
                                        <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-500 text-white text-[9px] font-black flex items-center justify-center">
                                            {item.badge}
                                        </span>
                                    )}
                                </div>
                                <span className="text-xs font-bold text-center leading-tight">{item.label}</span>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                {/* ── Mobile: Yangi mahsulot button ── */}
                <div className="md:hidden mt-6">
                    <Button className="w-full rounded-xl font-bold gap-2 h-12 bg-gradient-to-r from-primary to-blue-600" onClick={() => navigate('/upload-product')}>
                        <Plus className="h-5 w-5" />
                        Yangi mahsulot qo'shish
                    </Button>
                </div>

            </div>
        </div>
    );
}
