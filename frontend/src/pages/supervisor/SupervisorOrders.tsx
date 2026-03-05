import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supervisorService } from "@/services/api/supervisor";
import { Search, AlertTriangle, Package, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { uz } from "date-fns/locale";

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
    pending: { label: "Kutmoqda", color: "bg-yellow-500/10 text-yellow-600" },
    confirmed: { label: "Tasdiqlandi", color: "bg-blue-500/10 text-blue-600" },
    shipped: { label: "Yetkazilmoqda", color: "bg-indigo-500/10 text-indigo-600" },
    delivered: { label: "Yetkazildi", color: "bg-green-500/10 text-green-600" },
    cancelled: { label: "Bekor qilindi", color: "bg-red-500/10 text-red-600" },
};

export default function SupervisorOrders() {
    const qc = useQueryClient();
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [cancelTarget, setCancelTarget] = useState<any>(null);
    const [cancelReason, setCancelReason] = useState("");

    const { data: orders = [], isLoading } = useQuery({
        queryKey: ["supervisor-orders", statusFilter],
        queryFn: () => supervisorService.getOrders({ status: statusFilter || undefined, limit: 50 }),
        staleTime: 10000,
    });

    const cancelMutation = useMutation({
        mutationFn: () => supervisorService.cancelOrder(cancelTarget.id, cancelReason),
        onSuccess: () => {
            toast.success("Buyurtma bekor qilindi. Refund avtomatik qaytarildi.");
            qc.invalidateQueries({ queryKey: ["supervisor-orders"] });
            setCancelTarget(null);
            setCancelReason("");
        },
        onError: (e: any) => toast.error(e.message),
    });

    const filtered = orders.filter((o: any) =>
        !search || o.id?.toLowerCase().includes(search.toLowerCase())
        || o.buyer?.username?.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-2xl font-black tracking-tight">Buyurtmalar</h1>
                <p className="text-sm text-muted-foreground mt-1">Buyurtmalar nazorati va bekor qilish (auto-refund)</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Buyurtma ID yoki xaridor..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-10 rounded-xl" />
                </div>
                <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
                    className="h-10 px-3 rounded-xl bg-muted text-sm font-medium border-0 outline-none">
                    <option value="">Barcha statuslar</option>
                    {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
            </div>

            <div className="bg-card border border-border rounded-2xl overflow-hidden">
                {isLoading ? (
                    <div className="flex items-center justify-center py-16">
                        <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="py-16 text-center">
                        <Package className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                        <p className="text-sm text-muted-foreground font-medium">Buyurtmalar topilmadi</p>
                    </div>
                ) : (
                    <div className="divide-y divide-border">
                        {filtered.map((order: any) => (
                            <div key={order.id} className="flex items-center gap-4 px-4 py-3.5 hover:bg-muted/30 transition-colors">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                        <p className="text-xs font-mono text-muted-foreground">#{order.id?.slice(-8).toUpperCase()}</p>
                                        <span className={cn("text-[10px] font-black px-2 py-0.5 rounded-full", STATUS_LABELS[order.status]?.color || "bg-muted text-muted-foreground")}>
                                            {STATUS_LABELS[order.status]?.label || order.status}
                                        </span>
                                    </div>
                                    <p className="text-sm font-bold">{order.buyer?.full_name || order.buyer?.username || "Noma'lum"}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {order.items?.length || 0} ta mahsulot · {(order.total_amount || 0).toLocaleString()} so'm
                                        {order.created_at && ` · ${formatDistanceToNow(new Date(order.created_at), { addSuffix: true, locale: uz })}`}
                                    </p>
                                </div>

                                {order.status !== 'cancelled' && order.status !== 'delivered' && (
                                    <Button size="sm" variant="outline"
                                        onClick={() => { setCancelTarget(order); setCancelReason(""); }}
                                        className="h-8 rounded-lg text-xs gap-1.5 border-red-500/30 text-red-500 hover:bg-red-500/10 shrink-0">
                                        <RotateCcw className="h-3.5 w-3.5" />
                                        Bekor qilish
                                    </Button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Cancel Confirm Dialog */}
            {cancelTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-card border border-border rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-2xl animate-in zoom-in-95">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-red-500/10 flex items-center justify-center">
                                <AlertTriangle className="h-5 w-5 text-red-500" />
                            </div>
                            <div>
                                <h3 className="font-black">Buyurtmani bekor qilish</h3>
                                <p className="text-xs text-muted-foreground">#{cancelTarget.id?.slice(-8).toUpperCase()}</p>
                            </div>
                        </div>
                        <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-3">
                            <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                                💳 Refund avtomatik qaytariladi. Xaridor hisobiga {(cancelTarget.total_amount || 0).toLocaleString()} so'm qaytariladi.
                            </p>
                        </div>
                        <textarea placeholder="Bekor qilish sababi (ixtiyoriy)..." value={cancelReason}
                            onChange={e => setCancelReason(e.target.value)} rows={2}
                            className="w-full px-3 py-2 rounded-xl bg-muted text-sm resize-none border-0 focus:outline-none focus:ring-2 focus:ring-primary" />
                        <div className="flex gap-3">
                            <Button variant="outline" onClick={() => setCancelTarget(null)} className="flex-1">Orqaga</Button>
                            <Button variant="destructive" onClick={() => cancelMutation.mutate()} disabled={cancelMutation.isPending} className="flex-1">
                                {cancelMutation.isPending ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : "Bekor qilish"}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
