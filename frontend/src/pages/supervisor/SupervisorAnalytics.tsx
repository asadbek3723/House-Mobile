import { useQuery } from "@tanstack/react-query";
import { supervisorService } from "@/services/api/supervisor";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { TrendingUp, ShoppingBag, Users, DollarSign } from "lucide-react";
import { format, subDays } from "date-fns";

const COLORS = ["#22c55e", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6"];

export default function SupervisorAnalytics() {
    const { data: orders = [], isLoading } = useQuery({
        queryKey: ["supervisor-analytics"],
        queryFn: () => supervisorService.getAnalyticsOverview(),
        staleTime: 60000,
    });

    // So'nggi 14 kun uchun kunlik buyurtmalar grafikini hisoblash
    const chartData = Array.from({ length: 14 }, (_, i) => {
        const date = subDays(new Date(), 13 - i);
        const dayStr = format(date, "yyyy-MM-dd");
        const dayOrders = orders.filter((o: any) =>
            o.created_at?.startsWith(dayStr)
        );
        return {
            date: format(date, "dd/MM"),
            buyurtmalar: dayOrders.length,
            daromad: dayOrders.reduce((sum: number, o: any) => sum + (o.total_amount || 0), 0),
        };
    });

    // Status bo'yicha taqsimot
    const statusMap: Record<string, number> = {};
    orders.forEach((o: any) => {
        statusMap[o.status] = (statusMap[o.status] || 0) + 1;
    });
    const pieData = Object.entries(statusMap).map(([name, value]) => ({ name, value }));

    const STATUS_UZ: Record<string, string> = {
        pending: "Kutmoqda", confirmed: "Tasdiqlandi",
        shipped: "Yetkazilmoqda", delivered: "Yetkazildi", cancelled: "Bekor qilindi"
    };

    const totalRevenue = orders.reduce((s: number, o: any) => s + (o.total_amount || 0), 0);
    const totalOrders = orders.length;
    const cancelledOrders = orders.filter((o: any) => o.status === 'cancelled').length;

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-black tracking-tight">Analitika</h1>
                <p className="text-sm text-muted-foreground mt-1">So'nggi 30 kunlik platform statistikasi</p>
            </div>

            {/* Summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                    { label: "Jami buyurtmalar", value: totalOrders, icon: ShoppingBag, color: "text-blue-500", bg: "bg-blue-500/10" },
                    { label: "Jami daromad", value: `${totalRevenue.toLocaleString()} so'm`, icon: DollarSign, color: "text-green-500", bg: "bg-green-500/10" },
                    { label: "Bekor qilingan", value: cancelledOrders, icon: TrendingUp, color: "text-red-500", bg: "bg-red-500/10" },
                    { label: "Bajarilgan", value: orders.filter((o: any) => o.status === 'delivered').length, icon: Users, color: "text-purple-500", bg: "bg-purple-500/10" },
                ].map((c) => (
                    <div key={c.label} className="bg-card border border-border rounded-2xl p-4">
                        <div className={`h-9 w-9 rounded-xl ${c.bg} flex items-center justify-center mb-3`}>
                            <c.icon className={`h-5 w-5 ${c.color}`} />
                        </div>
                        {isLoading ? (
                            <div className="h-6 w-16 bg-muted animate-pulse rounded mb-1" />
                        ) : (
                            <p className="text-xl font-black truncate">{c.value}</p>
                        )}
                        <p className="text-xs text-muted-foreground font-medium">{c.label}</p>
                    </div>
                ))}
            </div>

            {/* Area chart */}
            <div className="bg-card border border-border rounded-2xl p-5">
                <h2 className="font-black mb-5">Kunlik buyurtmalar (so'nggi 14 kun)</h2>
                <ResponsiveContainer width="100%" height={240}>
                    <AreaChart data={chartData}>
                        <defs>
                            <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Area dataKey="buyurtmalar" stroke="#f59e0b" fill="url(#grad)" strokeWidth={2} />
                    </AreaChart>
                </ResponsiveContainer>
            </div>

            {/* Pie chart */}
            {pieData.length > 0 && (
                <div className="bg-card border border-border rounded-2xl p-5">
                    <h2 className="font-black mb-5">Status taqsimoti</h2>
                    <div className="flex flex-col md:flex-row items-center gap-6">
                        <ResponsiveContainer width="100%" height={200}>
                            <PieChart>
                                <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={90}
                                    dataKey="value" paddingAngle={3}>
                                    {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                </Pie>
                                <Tooltip formatter={(v: any, n: any) => [v, STATUS_UZ[n] || n]} />
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="flex flex-wrap gap-3 justify-center md:justify-start">
                            {pieData.map((item, i) => (
                                <div key={item.name} className="flex items-center gap-2">
                                    <div className="h-3 w-3 rounded-full shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                                    <span className="text-xs font-bold">{STATUS_UZ[item.name] || item.name}: {item.value}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
