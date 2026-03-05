import { useQuery } from "@tanstack/react-query";
import { supervisorService } from "@/services/api/supervisor";
import {
    Users, ShoppingBag, ClipboardList, FileCheck,
    TrendingUp, AlertTriangle, Shield, Activity
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function SupervisorDashboard() {
    const { data: stats, isLoading } = useQuery({
        queryKey: ["supervisor-dashboard"],
        queryFn: () => supervisorService.getDashboardStats(),
        refetchInterval: 30000,
    });

    const cards = [
        {
            label: "Jami foydalanuvchilar",
            value: stats?.total_users ?? "—",
            icon: Users,
            color: "text-blue-500",
            bg: "bg-blue-500/10",
        },
        {
            label: "Bloklangan userlar",
            value: stats?.blocked_users ?? "—",
            icon: AlertTriangle,
            color: "text-red-500",
            bg: "bg-red-500/10",
        },
        {
            label: "Aktiv buyurtmalar",
            value: stats?.active_orders ?? "—",
            icon: ShoppingBag,
            color: "text-green-500",
            bg: "bg-green-500/10",
        },
        {
            label: "Blogger arizalar",
            value: stats?.pending_blogger_apps ?? "—",
            icon: FileCheck,
            color: "text-purple-500",
            bg: "bg-purple-500/10",
        },
        {
            label: "Jami mahsulotlar",
            value: stats?.total_products ?? "—",
            icon: TrendingUp,
            color: "text-amber-500",
            bg: "bg-amber-500/10",
        },
        {
            label: "Bugungi harakatlarim",
            value: stats?.today_actions ?? "—",
            icon: Activity,
            color: "text-cyan-500",
            bg: "bg-cyan-500/10",
        },
        {
            label: "Haftalik harakatlarim",
            value: stats?.week_actions ?? "—",
            icon: ClipboardList,
            color: "text-indigo-500",
            bg: "bg-indigo-500/10",
        },
        {
            label: "Kutayotgan arizalar",
            value: stats?.pending_applications ?? "—",
            icon: Shield,
            color: "text-orange-500",
            bg: "bg-orange-500/10",
        },
    ];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-black tracking-tight">Umumiy ko'rinish</h1>
                <p className="text-muted-foreground text-sm mt-1">Platform holati va faollik statistikasi</p>
            </div>

            {/* Stats grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {cards.map((card) => (
                    <div
                        key={card.label}
                        className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3 hover:shadow-md transition-shadow"
                    >
                        <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center", card.bg)}>
                            <card.icon className={cn("h-5 w-5", card.color)} />
                        </div>
                        <div>
                            {isLoading ? (
                                <div className="h-7 w-16 bg-muted animate-pulse rounded-lg mb-1" />
                            ) : (
                                <p className="text-2xl font-black">{card.value}</p>
                            )}
                            <p className="text-xs text-muted-foreground font-medium leading-tight">{card.label}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Quick info */}
            <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-5">
                <div className="flex items-start gap-3">
                    <Shield className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
                    <div>
                        <p className="text-sm font-black text-amber-700 dark:text-amber-400">Supervisor huquqlari eslatmasi</p>
                        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                            Barcha harakatlaringiz avtomatik log'lanadi va admin tomonidan ko'rib chiqilishi mumkin.
                            Foydalanuvchi bloklash, kontent o'chirish va buyurtma bekor qilish operatsiyalarini ehtiyotkorlik bilan bajaring.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
