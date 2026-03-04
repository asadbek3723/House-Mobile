import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { orderService, Order, OrderItemWithProduct } from "@/services/api/orders";
import {
    Package,
    Truck,
    Clock,
    CheckCircle,
    ChevronRight,
    ShoppingBag,
    ArrowLeft,
    MessageSquare,
    X,
    Info,
    ShieldCheck,
    AlertTriangle,
    CheckCircle2
} from "lucide-react";
import { escrowService } from "@/services/api/escrow";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";
import { uz, enUS, ru } from "date-fns/locale";
import { useTranslation } from "react-i18next";
import { cn, formatCurrency } from "@/lib/utils";
import {
    Dialog,
    DialogContent,
    DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";

// Detailed order type
type OrderDetail = Order & { items: OrderItemWithProduct[], userProfile: any };

const getOrderStatuses = (t: any) => ({
    CREATED: { label: t("order_status_pending"), icon: Package, color: "text-amber-600 bg-amber-50" },
    PAID: { label: t("order_status_paid"), icon: CheckCircle, color: "text-blue-600 bg-blue-50" },
    ESCROW_HOLD: { label: t("safekeeping"), icon: ShieldCheck, color: "text-emerald-600 bg-emerald-50" },
    DELIVERED: { label: t("order_status_delivered"), icon: Truck, color: "text-indigo-600 bg-indigo-50" },
    CONFIRMED: { label: t("confirm_receipt_btn"), icon: CheckCircle2, color: "text-green-600 bg-green-50" },
    DISPUTE: { label: t("problem_exists"), icon: AlertTriangle, color: "text-red-600 bg-red-50" },
    REFUNDED: { label: t("order_status_cancelled"), icon: X, color: "text-zinc-600 bg-zinc-50" },
    COMPLETED: { label: t("order_success"), icon: CheckCircle, color: "text-green-700 bg-green-100" },
});

export default function MyOrders() {
    const { t, i18n } = useTranslation();
    const { isAuthenticated } = useAuthStore();
    const navigate = useNavigate();
    const ORDER_STATUSES = getOrderStatuses(t);

    const getDateLocale = () => {
        switch (i18n.language) {
            case 'en': return enUS;
            case 'ru': return ru;
            default: return uz;
        }
    };
    const [loading, setLoading] = useState(true);
    const [orders, setOrders] = useState<Order[]>([]);
    const [selectedOrder, setSelectedOrder] = useState<OrderDetail | null>(null);
    const [detailsOpen, setDetailsOpen] = useState(false);

    useEffect(() => {
        if (!isAuthenticated) {
            navigate("/auth");
            return;
        }
        fetchOrders();
    }, [isAuthenticated, navigate]);

    const fetchOrders = async () => {
        try {
            setLoading(true);
            const data = await orderService.getUserOrders();
            setOrders(data);
        } catch (error) {
            console.error("Orders load error:", error);
            toast.error(t("no_orders_yet"));
        } finally {
            setLoading(false);
        }
    };

    const handleViewDetails = async (order: Order) => {
        try {
            toast.loading(t("searching"), { id: "order-details" });
            const detailed = await orderService.getOrderWithDetails(order.id);
            setSelectedOrder(detailed);
            setDetailsOpen(true);
            toast.dismiss("order-details");
        } catch (error) {
            toast.error(t("no_results"), { id: "order-details" });
        }
    };

    const getStatusInfo = (status: keyof typeof ORDER_STATUSES) => {
        return ORDER_STATUSES[status] || { label: status, icon: Info, color: "text-gray-500 bg-gray-50" };
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-background pt-20 px-4 flex items-center justify-center">
                <div className="flex flex-col items-center gap-4">
                    <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                    <p className="text-muted-foreground font-medium">{t("searching")}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 pt-20 pb-20 px-4 md:px-8">
            <div className="max-w-4xl mx-auto">
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-3">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => navigate(-1)}
                            className="rounded-full md:hidden"
                        >
                            <ArrowLeft className="h-6 w-6" />
                        </Button>
                        <h1 className="text-2xl md:text-3xl font-black tracking-tight">{t("my_orders_title")}</h1>
                    </div>
                </div>

                {orders.length === 0 ? (
                    <Card className="p-12 text-center flex flex-col items-center gap-6 border-dashed bg-white dark:bg-zinc-900 shadow-none">
                        <div className="h-20 w-20 bg-primary/5 rounded-full flex items-center justify-center">
                            <ShoppingBag className="h-10 w-10 text-primary/40" />
                        </div>
                        <div className="space-y-2">
                            <h3 className="text-xl font-bold">{t("no_orders_yet")}</h3>
                            <p className="text-muted-foreground text-sm max-w-xs mx-auto">
                                {t("no_orders_desc")}
                            </p>
                        </div>
                        <Button onClick={() => navigate("/products")} size="lg" className="rounded-full px-8">
                            {t("start_shopping")}
                        </Button>
                    </Card>
                ) : (
                    <div className="grid gap-4">
                        {orders.map((order) => {
                            const status = getStatusInfo(order.status as keyof typeof ORDER_STATUSES);

                            return (
                                <Card
                                    key={order.id}
                                    className="p-0 overflow-hidden hover:shadow-md transition-all cursor-pointer border-none bg-white dark:bg-zinc-900 group"
                                    onClick={() => handleViewDetails(order)}
                                >
                                    <div className="p-4 md:p-6 flex flex-col md:flex-row md:items-center gap-4 md:gap-6">
                                        <div className="flex-1 space-y-2">
                                            <div className="flex items-center justify-between md:justify-start gap-3">
                                                <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                                                    #{order.orderNumber}
                                                </span>
                                                <Badge variant="outline" className={cn("rounded-full border-none px-3 font-bold text-[10px]", status.color)}>
                                                    {status.label}
                                                </Badge>
                                            </div>
                                            <h3 className="font-bold text-lg leading-tight">
                                                {format(new Date(order.createdAt), "d-MMMM, yyyy", { locale: getDateLocale() })}
                                            </h3>
                                            <div className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                                                <Package className="h-3.5 w-3.5" />
                                                <span className="text-xs font-medium">{order.customerAddress}</span>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between md:flex-col md:items-end gap-2 border-t md:border-t-0 pt-4 md:pt-0">
                                            <div className="text-right">
                                                <p className="text-xs text-muted-foreground font-medium">{t("total")}</p>
                                                <p className="text-xl font-black text-primary">
                                                    {formatCurrency(order.totalAmount, order.currency)}
                                                </p>
                                            </div>
                                            <div className="md:mt-2">
                                                <Button variant="ghost" size="sm" className="rounded-full gap-2 text-zinc-500 group-hover:text-primary transition-colors pr-1">
                                                    {t("details")}
                                                    <ChevronRight className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="h-1 bg-zinc-100 dark:bg-zinc-800 w-full relative">
                                        <div
                                            className={cn(
                                                "h-full transition-all duration-500",
                                                order.status === 'COMPLETED' || order.status === 'CONFIRMED' ? "bg-green-500 w-full" :
                                                    order.status === 'DELIVERED' ? "bg-indigo-500 w-[85%]" :
                                                        order.status === 'ESCROW_HOLD' ? "bg-emerald-500 w-2/3" :
                                                            order.status === 'PAID' ? "bg-blue-500 w-1/3" :
                                                                order.status === 'REFUNDED' ? "bg-red-500 w-full" :
                                                                    order.status === 'DISPUTE' ? "bg-red-400 w-full grayscale" :
                                                                        "bg-amber-500 w-[10%]"
                                            )}
                                        />
                                    </div>
                                </Card>
                            );
                        })}
                    </div>
                )}
            </div>

            <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-0 gap-0 border-none sm:rounded-3xl shadow-2xl">
                    {selectedOrder && (
                        <div className="flex flex-col">
                            <div className="p-6 md:p-8 bg-zinc-50 dark:bg-zinc-900 border-b border-border/50">
                                <div className="flex items-start justify-between mb-4">
                                    <div>
                                        <p className="text-xs font-black text-muted-foreground uppercase tracking-[0.2em] mb-1">
                                            {t("order_details")}
                                        </p>
                                        <DialogTitle className="text-2xl md:text-3xl font-black tracking-tight">
                                            #{selectedOrder.orderNumber}
                                        </DialogTitle>
                                    </div>
                                    <Badge className={cn("md:text-sm font-bold rounded-xl px-4 py-1.5", getStatusInfo(selectedOrder.status as keyof typeof ORDER_STATUSES).color.replace('bg-', 'bg-opacity-20 bg-'))}>
                                        {getStatusInfo(selectedOrder.status as keyof typeof ORDER_STATUSES).label}
                                    </Badge>
                                </div>
                                <div className="flex flex-wrap gap-y-2 items-center gap-x-6 text-sm font-medium text-muted-foreground">
                                    <div className="flex items-center gap-2">
                                        <Clock className="h-4 w-4" />
                                        {format(new Date(selectedOrder.createdAt), "d MMM, HH:mm", { locale: getDateLocale() })}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Truck className="h-4 w-4" />
                                        {t("free_delivery")}
                                    </div>
                                </div>
                            </div>

                            <div className="p-6 md:px-8 border-b border-border/50 bg-white dark:bg-black">
                                <div className="relative flex items-center justify-between w-full max-w-md mx-auto py-8">
                                    <div className="absolute top-1/2 left-0 right-0 h-1 bg-zinc-100 dark:bg-zinc-800 -translate-y-1/2 z-0 rounded-full" />

                                    <div
                                        className={cn(
                                            "absolute top-1/2 left-0 h-1 bg-primary -translate-y-1/2 z-0 transition-all duration-700 rounded-full",
                                            selectedOrder.status === 'DELIVERED' ? "w-[75%]" :
                                                selectedOrder.status === 'CONFIRMED' || selectedOrder.status === 'COMPLETED' ? "w-full" :
                                                    selectedOrder.status === 'ESCROW_HOLD' ? "w-[50%]" :
                                                        selectedOrder.status === 'PAID' ? "w-[25%]" : "w-0"
                                        )}
                                    />

                                    {[
                                        { s: 'PAID', i: CheckCircle, l: t("payment") },
                                        { s: 'ESCROW_HOLD', i: ShieldCheck, l: t("safekeeping") },
                                        { s: 'DELIVERED', i: Truck, l: t("delivery") },
                                        { s: 'CONFIRMED', i: CheckCircle2, l: t("confirmation") }
                                    ].map((step, idx) => {
                                        const isActive = (
                                            (selectedOrder.status === 'CONFIRMED' || selectedOrder.status === 'COMPLETED') ||
                                            (selectedOrder.status === 'DELIVERED' && idx <= 2) ||
                                            (selectedOrder.status === 'ESCROW_HOLD' && idx <= 1) ||
                                            (selectedOrder.status === 'PAID' && idx === 0)
                                        );
                                        const Icon = step.i;

                                        return (
                                            <div key={idx} className="relative z-10 flex flex-col items-center gap-3">
                                                <div className={cn(
                                                    "h-10 w-10 rounded-full flex items-center justify-center border-4 transition-all duration-300",
                                                    isActive
                                                        ? "bg-primary border-primary text-white scale-110 shadow-lg shadow-primary/20"
                                                        : "bg-white dark:bg-zinc-900 border-zinc-100 dark:border-zinc-800 text-zinc-300 dark:text-zinc-700"
                                                )}>
                                                    <Icon className="h-4 w-4" />
                                                </div>
                                                <span className={cn(
                                                    "text-[10px] md:text-xs font-bold whitespace-nowrap",
                                                    isActive ? "text-primary" : "text-muted-foreground"
                                                )}>
                                                    {step.l}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="p-6 md:p-8 bg-white dark:bg-black space-y-6">
                                <h4 className="font-bold flex items-center gap-2">
                                    {t("purchased_products")}
                                    <Badge variant="secondary" className="rounded-full">{selectedOrder.items?.length || 0}</Badge>
                                </h4>
                                <div className="space-y-4">
                                    {selectedOrder.items?.map((item: any) => (
                                        <div key={item.id} className="flex items-center gap-4 bg-zinc-50 dark:bg-zinc-900 p-3 rounded-2xl border border-border/10">
                                            <div
                                                className="h-16 w-16 md:h-20 md:w-20 rounded-xl overflow-hidden bg-white shrink-0 cursor-pointer"
                                                onClick={() => navigate(`/product/${item.productId}`)}
                                            >
                                                {item.product?.image ? (
                                                    <img src={item.product.image} className="h-full w-full object-cover" alt={item.product.title} />
                                                ) : (
                                                    <div className="h-full w-full flex items-center justify-center">
                                                        <Package className="h-6 w-6 text-muted-foreground" />
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <h5
                                                    className="font-bold text-sm truncate cursor-pointer hover:text-primary transition-colors"
                                                    onClick={() => navigate(`/product/${item.productId}`)}
                                                >
                                                    {item.product?.title || t("unknown_product")}
                                                </h5>
                                                <p className="text-xs text-muted-foreground mt-0.5">{t("quantity_label", { count: item.quantity })}</p>
                                                <p className="text-sm md:text-base font-black text-primary mt-1">
                                                    {formatCurrency(item.price * item.quantity, item.currency)}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <Separator className="opacity-50" />

                                <div className="grid md:grid-cols-2 gap-8 pt-2">
                                    <div className="space-y-3">
                                        <div>
                                            <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-1">{t("address")}</p>
                                            <p className="text-sm font-semibold">{selectedOrder.customerAddress}</p>
                                        </div>
                                        {selectedOrder.notes && (
                                            <div>
                                                <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-1">{t("comments")}</p>
                                                <p className="text-sm md:text-xs text-zinc-500 bg-muted/30 p-2 rounded-lg italic">
                                                    "{selectedOrder.notes}"
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                    <div className="bg-primary/5 p-6 rounded-3xl space-y-3">
                                        <div className="flex justify-between text-sm">
                                            <span className="text-muted-foreground font-medium">{t("order_products_label")}:</span>
                                            <span className="font-bold">{formatCurrency(selectedOrder.totalAmount, selectedOrder.currency)}</span>
                                        </div>
                                        <div className="flex justify-between text-sm">
                                            <span className="text-muted-foreground font-medium">{t("delivery_label")}:</span>
                                            <span className="text-green-600 font-bold">{t("free")}</span>
                                        </div>
                                        <Separator className="bg-primary/10" />
                                        <div className="flex justify-between items-center pt-1">
                                            <span className="text-base font-black">{t("total")}:</span>
                                            <span className="text-2xl font-black text-primary">
                                                {formatCurrency(selectedOrder.totalAmount, selectedOrder.currency)}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="p-6 md:p-8 border-t border-border/50 bg-white dark:bg-black flex flex-col md:flex-row gap-3">
                                {selectedOrder.status === 'DELIVERED' && (
                                    <>
                                        <Button
                                            className="flex-1 rounded-full h-12 gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-black"
                                            onClick={async () => {
                                                const res = await escrowService.confirmReceipt(selectedOrder.id);
                                                if (res.success) {
                                                    toast.success(t("order_confirmed_toast"));
                                                    setDetailsOpen(false);
                                                    fetchOrders();
                                                } else {
                                                    toast.error(res.error || t("error_unknown"));
                                                }
                                            }}
                                        >
                                            <CheckCircle2 className="h-5 w-5" />
                                            {t("confirm_escrow")}
                                        </Button>
                                        <Button
                                            className="flex-1 rounded-full h-12 gap-2 text-red-500 bg-red-50 hover:bg-red-100 border-red-100 font-bold"
                                            variant="outline"
                                            onClick={() => {
                                                const reason = prompt(t("dispute_reason_prompt"));
                                                if (reason) {
                                                    escrowService.openDispute({
                                                        orderId: selectedOrder.id,
                                                        reason,
                                                        evidenceUrls: []
                                                    }).then(res => {
                                                        if (res.success) {
                                                            toast.warning(t("dispute_opened_toast"));
                                                            setDetailsOpen(false);
                                                            fetchOrders();
                                                        }
                                                    });
                                                }
                                            }}
                                        >
                                            <AlertTriangle className="h-5 w-5" />
                                            {t("issue_exists")}
                                        </Button>
                                    </>
                                )}

                                {selectedOrder.status !== 'DELIVERED' && (
                                    <Button className="flex-1 rounded-full h-12 gap-2" variant="outline" onClick={() => navigate('/messages')}>
                                        <MessageSquare className="h-4 w-4" />
                                        {t("chat_support")}
                                    </Button>
                                )}

                                <Button
                                    className="flex-[0.5] rounded-full h-12"
                                    onClick={() => setDetailsOpen(false)}
                                >
                                    {t("close")}
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
