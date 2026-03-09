import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/authStore";
import {
    ShoppingBag,
    Loader2,
    Clock,
    CheckCircle2,
    Package,
    Truck,
    Search,
    Eye,
    Download,
    MessageSquare,
    MoreVertical,
    ArrowUpDown,
    PackageCheck,
    PackageX,
    AlertCircle,
    Phone,
    MapPin,
    Calendar,
    ShieldCheck,
    RefreshCw,
    LayoutList,
    Kanban,
    GripVertical,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { cn, formatPriceNumber } from "@/lib/utils";
import { toast } from "sonner";
import { Helmet } from "react-helmet-async";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";

// DB bilan mos keluvchi to'g'ri statuslar
type OrderStatus = 'CREATED' | 'PAID' | 'ESCROW_HOLD' | 'DELIVERED' | 'CONFIRMED' | 'COMPLETED' | 'REFUNDED' | 'DISPUTE';

const STATUS_CONFIG: Record<OrderStatus, { label: string; color: string; icon: React.ElementType; desc: string }> = {
    CREATED: { label: 'Yangi', color: 'bg-amber-500/10 text-amber-600 border-amber-500/20', icon: Clock, desc: 'Yangi buyurtma' },
    PAID: { label: "To'landi", color: 'bg-blue-500/10 text-blue-600 border-blue-500/20', icon: CheckCircle2, desc: "To'lov qabul qilindi" },
    ESCROW_HOLD: { label: 'Qabul qilindi', color: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20', icon: ShieldCheck, desc: 'Sotuvchi tasdiqladi' },
    DELIVERED: { label: 'Yetkazildi', color: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20', icon: Truck, desc: 'Mijozga yetkazildi' },
    CONFIRMED: { label: 'Tasdiq', color: 'bg-green-500/10 text-green-600 border-green-500/20', icon: PackageCheck, desc: 'Mijoz sifatni tasdiqladi' },
    COMPLETED: { label: 'Yakunlandi', color: 'bg-green-700/10 text-green-700 border-green-700/20', icon: CheckCircle2, desc: 'Muvaffaqiyatli bitim' },
    DISPUTE: { label: 'Muammo', color: 'bg-red-500/10 text-red-600 border-red-500/20', icon: AlertCircle, desc: 'Mijoz shikoyat qildi' },
    REFUNDED: { label: 'Qaytarildi', color: 'bg-zinc-500/10 text-zinc-600 border-zinc-500/20', icon: PackageX, desc: "To'lov qaytarildi" },
};

// Sotuvchi amalga oshira oladigan o'tishlar
const SELLER_TRANSITIONS: Partial<Record<OrderStatus, { next: OrderStatus; label: string; icon: React.ElementType; color: string }[]>> = {
    CREATED: [
        { next: 'ESCROW_HOLD', label: 'Qabul qilish', icon: PackageCheck, color: 'text-emerald-600' },
        { next: 'REFUNDED', label: 'Rad etish', icon: PackageX, color: 'text-red-600' },
    ],
    PAID: [
        { next: 'ESCROW_HOLD', label: 'Qabul qilish', icon: PackageCheck, color: 'text-emerald-600' },
        { next: 'REFUNDED', label: 'Rad etish', icon: PackageX, color: 'text-red-600' },
    ],
    ESCROW_HOLD: [
        { next: 'DELIVERED', label: 'Yetkazildi', icon: Truck, color: 'text-indigo-600' },
        { next: 'REFUNDED', label: 'Bekor qilish', icon: PackageX, color: 'text-red-600' },
    ],
};

interface OrderItem {
    id: string;
    product_id: string;
    quantity: number;
    price: number;
    product?: { title: string; media?: { url: string }[] };
}

interface Order {
    id: string;
    order_number: string;
    customer_name: string;
    customer_phone: string;
    customer_address: string;
    total_amount: number;
    currency: string;
    status: OrderStatus;
    created_at: string;
    updated_at: string;
    user_id: string;
    items?: OrderItem[];
}

export default function SellerOrders() {
    const { user } = useAuthStore();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [orders, setOrders] = useState<Order[]>([]);
    const [filteredOrders, setFilteredOrders] = useState<Order[]>([]);
    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
    const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
    const [updatingId, setUpdatingId] = useState<string | null>(null);

    const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
    const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);

    useEffect(() => {
        if (!user || (user.role !== 'blogger' && user.role !== 'super_admin' && user.role !== 'seller')) {
            navigate("/");
            return;
        }
        fetchOrders();
    }, [user, navigate]);

    useEffect(() => {
        let filtered = [...orders];
        if (searchQuery) {
            filtered = filtered.filter(o =>
                o.order_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
                o.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                o.customer_phone.includes(searchQuery)
            );
        }
        if (statusFilter !== 'all') {
            filtered = filtered.filter(o => o.status === statusFilter);
        }
        filtered.sort((a, b) => {
            const diff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
            return sortOrder === 'desc' ? diff : -diff;
        });
        setFilteredOrders(filtered);
    }, [orders, searchQuery, statusFilter, sortOrder]);

    const toggleSelectAll = () => {
        if (selectedOrderIds.length === filteredOrders.length) {
            setSelectedOrderIds([]);
        } else {
            setSelectedOrderIds(filteredOrders.map(o => o.id));
        }
    };

    const toggleSelect = (id: string) => {
        setSelectedOrderIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    };

    const bulkUpdateStatus = async (newStatus: OrderStatus) => {
        if (selectedOrderIds.length === 0) return;
        try {
            setLoading(true);
            const { error } = await supabase
                .from('orders')
                .update({ status: newStatus, updated_at: new Date().toISOString() })
                .in('id', selectedOrderIds);
            if (error) throw error;
            toast.success(`${selectedOrderIds.length} ta buyurtma holati yangilandi: ${STATUS_CONFIG[newStatus].label}`);
            setOrders(prev => prev.map(o => selectedOrderIds.includes(o.id) ? { ...o, status: newStatus } : o));
            setSelectedOrderIds([]);
        } catch {
            toast.error("Ommaviy yangilashda xatolik");
        } finally {
            setLoading(false);
        }
    };

    const handleDragStart = (e: React.DragEvent, orderId: string) => {
        e.dataTransfer.setData("orderId", orderId);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
    };

    const handleDrop = (e: React.DragEvent, newStatus: OrderStatus) => {
        e.preventDefault();
        const orderId = e.dataTransfer.getData("orderId");
        if (!orderId) return;
        const order = orders.find(o => o.id === orderId);
        if (order && order.status !== newStatus) {
            updateOrderStatus(orderId, newStatus);
        }
    };

    const fetchOrders = useCallback(async () => {
        if (!user) return;
        try {
            setLoading(true);
            const { data: products, error: pe } = await supabase
                .from('products').select('id').eq('seller_id', user.id);
            if (pe) throw pe;

            const productIds = products?.map(p => p.id) || [];
            if (productIds.length === 0) { setOrders([]); setFilteredOrders([]); return; }

            const { data: orderItems, error: ie } = await supabase
                .from('order_items')
                .select('order_id, product_id, quantity, price, product:products(title, media:product_media(url))')
                .in('product_id', productIds);
            if (ie) throw ie;

            const uniqueOrderIds = Array.from(new Set((orderItems || []).map(oi => oi.order_id)));
            if (uniqueOrderIds.length === 0) { setOrders([]); setFilteredOrders([]); return; }

            const { data: ordersData, error: oe } = await supabase
                .from('orders').select('*').in('id', uniqueOrderIds).order('created_at', { ascending: false });
            if (oe) throw oe;

            const combined: Order[] = (ordersData || []).map(o => ({
                ...o,
                status: o.status as OrderStatus,
                items: (orderItems || []).filter(i => i.order_id === o.id).map(i => ({
                    id: `${i.product_id}-${i.order_id}`,
                    product_id: i.product_id,
                    quantity: i.quantity,
                    price: i.price,
                    product: i.product as any,
                })),
            }));
            setOrders(combined);
            setFilteredOrders(combined);
        } catch (error) {
            console.error("Orders fetch:", error);
            toast.error("Buyurtmalarni yuklashda xatolik");
        } finally {
            setLoading(false);
        }
    }, [user]);

    const updateOrderStatus = async (orderId: string, newStatus: OrderStatus) => {
        try {
            setUpdatingId(orderId);
            const { error } = await supabase
                .from('orders')
                .update({ status: newStatus, updated_at: new Date().toISOString() })
                .eq('id', orderId);
            if (error) throw error;
            toast.success(`Holat: ${STATUS_CONFIG[newStatus].label}`);
            setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
            if (selectedOrder?.id === orderId) {
                setSelectedOrder(prev => prev ? { ...prev, status: newStatus } : null);
            }
        } catch {
            toast.error("Holat yangilashda xatolik");
        } finally {
            setUpdatingId(null);
        }
    };

    const counts = {
        all: orders.length,
        new: orders.filter(o => o.status === 'CREATED' || o.status === 'PAID').length,
        escrow: orders.filter(o => o.status === 'ESCROW_HOLD').length,
        delivered: orders.filter(o => o.status === 'DELIVERED').length,
        completed: orders.filter(o => o.status === 'CONFIRMED' || o.status === 'COMPLETED').length,
        problem: orders.filter(o => o.status === 'DISPUTE' || o.status === 'REFUNDED').length,
        totalSale: orders.filter(o => o.status !== 'REFUNDED').reduce((s, o) => s + o.total_amount, 0),
    };

    const exportCSV = () => {
        const rows = [
            ['Raqam', 'Mijoz', 'Telefon', 'Manzil', 'Summa', 'Valyuta', 'Holat', 'Sana'],
            ...filteredOrders.map(o => [
                o.order_number, o.customer_name, o.customer_phone, o.customer_address,
                o.total_amount.toString(), o.currency,
                STATUS_CONFIG[o.status]?.label || o.status,
                new Date(o.created_at).toLocaleDateString('uz-UZ'),
            ])
        ];
        const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `buyurtmalar-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success("CSV fayl yuklab olindi");
    };

    if (loading) {
        return (
            <div className="h-screen flex flex-col items-center justify-center gap-4">
                <Loader2 className="h-12 w-12 text-primary animate-spin" />
                <p className="text-muted-foreground font-semibold animate-pulse">Buyurtmalar yuklanmoqda...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 pb-24 md:pb-12 pt-20">
            <Helmet><title>Buyurtmalar — House Mobile</title></Helmet>

            <div className="max-w-[1600px] mx-auto px-4 md:px-6 lg:px-8">
                {/* Header */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-3xl lg:text-4xl font-black tracking-tight bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent">
                            Buyurtmalar
                        </h1>
                        <p className="text-muted-foreground mt-1">Mahsulotlaringiz uchun kelgan barcha buyurtmalar</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="bg-muted p-1 rounded-lg flex items-center mr-2">
                            <Button
                                variant={viewMode === 'table' ? 'default' : 'ghost'}
                                size="sm"
                                className="h-8 px-3 rounded-md shadow-none"
                                onClick={() => setViewMode('table')}
                            >
                                <LayoutList className="h-4 w-4 mr-1.5" />
                                Jadvalli
                            </Button>
                            <Button
                                variant={viewMode === 'kanban' ? 'default' : 'ghost'}
                                size="sm"
                                className="h-8 px-3 rounded-md shadow-none"
                                onClick={() => setViewMode('kanban')}
                            >
                                <Kanban className="h-4 w-4 mr-1.5" />
                                Doska
                            </Button>
                        </div>
                        <Button variant="outline" size="icon" className="rounded-lg" onClick={fetchOrders} title="Yangilash">
                            <RefreshCw className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" className="rounded-lg font-semibold text-sm" onClick={exportCSV}>
                            <Download className="mr-2 h-4 w-4" />
                            CSV Export
                        </Button>
                    </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
                    {([
                        { label: 'Jami', count: counts.all, color: 'text-primary', filter: 'all', icon: ShoppingBag },
                        { label: 'Yangi', count: counts.new, color: 'text-amber-500', filter: 'CREATED', icon: Clock },
                        { label: 'Qabul', count: counts.escrow, color: 'text-emerald-500', filter: 'ESCROW_HOLD', icon: ShieldCheck },
                        { label: "Yo'lda", count: counts.delivered, color: 'text-indigo-500', filter: 'DELIVERED', icon: Truck },
                        { label: 'Yakunlangan', count: counts.completed, color: 'text-green-600', filter: 'CONFIRMED', icon: PackageCheck },
                        { label: 'Muammo', count: counts.problem, color: 'text-red-500', filter: 'DISPUTE', icon: AlertCircle },
                    ] as const).map(({ label, count, color, filter, icon: Icon }) => (
                        <Card
                            key={filter}
                            className={cn("shadow-sm hover:shadow-md transition-all cursor-pointer", statusFilter === filter && "ring-2 ring-primary")}
                            onClick={() => setStatusFilter(filter)}
                        >
                            <CardContent className="pt-5 pb-4 px-4">
                                <div className="flex items-center gap-2 mb-1">
                                    <Icon className={cn("h-4 w-4", color)} />
                                    <span className={cn("text-2xl font-black", color)}>{count}</span>
                                </div>
                                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{label}</p>
                            </CardContent>
                        </Card>
                    ))}
                </div>



                {/* Filters */}
                <Card className="shadow-sm mb-5">
                    <CardContent className="pt-5 pb-4">
                        <div className="flex flex-col md:flex-row gap-3">
                            <div className="flex-1 relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Raqam, mijoz nomi yoki telefon..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-10 rounded-lg"
                                />
                            </div>
                            <Select value={statusFilter} onValueChange={setStatusFilter}>
                                <SelectTrigger className="w-full md:w-[220px] rounded-lg">
                                    <SelectValue placeholder="Holat bo'yicha" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Barcha buyurtmalar</SelectItem>
                                    {(Object.keys(STATUS_CONFIG) as OrderStatus[]).map(s => (
                                        <SelectItem key={s} value={s}>{STATUS_CONFIG[s].label}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button variant="outline" size="icon" className="rounded-lg shrink-0"
                                onClick={() => setSortOrder(s => s === 'asc' ? 'desc' : 'asc')}
                                title={sortOrder === 'desc' ? 'Eng yangi birinchi' : 'Eng eski birinchi'}
                            >
                                <ArrowUpDown className="h-4 w-4" />
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                {/* Bulk Actions Header (Table Mode) */}
                {viewMode === 'table' && selectedOrderIds.length > 0 && (
                    <div className="mb-4 p-4 bg-primary/10 border border-primary/20 rounded-xl flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <Badge className="bg-primary text-primary-foreground text-sm py-1">
                                {selectedOrderIds.length} ta tanlandi
                            </Badge>
                            <span className="text-sm font-semibold text-foreground">Ommaviy amal:</span>
                        </div>
                        <div className="flex items-center gap-2">
                            {['PAID', 'ESCROW_HOLD', 'DELIVERED'].map((status) => (
                                <Button
                                    key={status}
                                    size="sm"
                                    variant="outline"
                                    className={cn("text-xs font-bold", STATUS_CONFIG[status as OrderStatus].color)}
                                    onClick={() => bulkUpdateStatus(status as OrderStatus)}
                                >
                                    {STATUS_CONFIG[status as OrderStatus].label}
                                </Button>
                            ))}
                            <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-foreground" onClick={() => setSelectedOrderIds([])}>
                                Bekor qilish
                            </Button>
                        </div>
                    </div>
                )}

                {/* Main View Area */}
                {viewMode === 'table' ? (
                    <Card className="shadow-sm overflow-hidden">
                        <CardContent className="p-0">
                            {filteredOrders.length > 0 ? (
                                <div className="overflow-x-auto">
                                    <Table>
                                        <TableHeader>
                                            <TableRow className="bg-muted/30 hover:bg-muted/30">
                                                <TableHead className="w-12 text-center">
                                                    <Checkbox
                                                        checked={selectedOrderIds.length === filteredOrders.length && filteredOrders.length > 0}
                                                        onCheckedChange={toggleSelectAll}
                                                    />
                                                </TableHead>
                                                <TableHead className="font-black text-[10px] uppercase tracking-widest">Buyurtma</TableHead>
                                                <TableHead className="font-black text-[10px] uppercase tracking-widest">Mijoz</TableHead>
                                                <TableHead className="font-black text-[10px] uppercase tracking-widest">Mahsulotlar</TableHead>
                                                <TableHead className="font-black text-[10px] uppercase tracking-widest">Summa</TableHead>
                                                <TableHead className="font-black text-[10px] uppercase tracking-widest">Holat</TableHead>
                                                <TableHead className="font-black text-[10px] uppercase tracking-widest">Sana</TableHead>
                                                <TableHead className="text-right font-black text-[10px] uppercase tracking-widest">Amallar</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredOrders.map((order) => {
                                                const cfg = STATUS_CONFIG[order.status] || STATUS_CONFIG.CREATED;
                                                const StatusIcon = cfg.icon;
                                                const transitions = SELLER_TRANSITIONS[order.status] || [];
                                                return (
                                                    <TableRow key={order.id} className="hover:bg-muted/30 transition-colors">
                                                        <TableCell className="text-center">
                                                            <Checkbox
                                                                checked={selectedOrderIds.includes(order.id)}
                                                                onCheckedChange={() => toggleSelect(order.id)}
                                                            />
                                                        </TableCell>
                                                        <TableCell className="font-mono text-sm font-bold text-primary">
                                                            #{order.order_number}
                                                        </TableCell>
                                                        <TableCell>
                                                            <p className="font-semibold text-sm">{order.customer_name}</p>
                                                            <p className="text-xs text-muted-foreground">{order.customer_phone}</p>
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="flex items-center gap-2 text-sm">
                                                                <Package className="h-4 w-4 text-muted-foreground" />
                                                                <span>{order.items?.length || 0} ta</span>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="font-bold">
                                                            {formatPriceNumber(order.total_amount)}{' '}
                                                            <span className="text-xs font-normal text-muted-foreground">{order.currency}</span>
                                                        </TableCell>
                                                        <TableCell>
                                                            <Badge variant="outline" className={cn("gap-1.5 text-[11px]", cfg.color)}>
                                                                <StatusIcon className="h-3 w-3" />
                                                                {cfg.label}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell className="text-sm text-muted-foreground">
                                                            {new Date(order.created_at).toLocaleDateString('uz-UZ')}
                                                        </TableCell>
                                                        <TableCell className="text-right">
                                                            <div className="flex items-center justify-end gap-1">
                                                                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg"
                                                                    onClick={() => { setSelectedOrder(order); setDetailsDialogOpen(true); }}>
                                                                    <Eye className="h-4 w-4" />
                                                                </Button>
                                                                {transitions.length > 0 && (
                                                                    <DropdownMenu>
                                                                        <DropdownMenuTrigger asChild>
                                                                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg"
                                                                                disabled={updatingId === order.id}>
                                                                                {updatingId === order.id
                                                                                    ? <Loader2 className="h-4 w-4 animate-spin" />
                                                                                    : <MoreVertical className="h-4 w-4" />}
                                                                            </Button>
                                                                        </DropdownMenuTrigger>
                                                                        <DropdownMenuContent align="end" className="w-52">
                                                                            <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-muted-foreground">
                                                                                Holatni o'zgartirish
                                                                            </DropdownMenuLabel>
                                                                            <DropdownMenuSeparator />
                                                                            {transitions.map((t) => {
                                                                                const TIcon = t.icon;
                                                                                return (
                                                                                    <DropdownMenuItem key={t.next}
                                                                                        onClick={() => updateOrderStatus(order.id, t.next)}
                                                                                        className={cn("gap-2", t.color)}>
                                                                                        <TIcon className="h-4 w-4" />
                                                                                        {t.label}
                                                                                    </DropdownMenuItem>
                                                                                );
                                                                            })}
                                                                        </DropdownMenuContent>
                                                                    </DropdownMenu>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </div>
                            ) : (
                                <div className="text-center py-16">
                                    <ShoppingBag className="h-16 w-16 text-muted-foreground mx-auto mb-4 opacity-20" />
                                    <h3 className="text-lg font-bold mb-2">Buyurtmalar topilmadi</h3>
                                    <p className="text-sm text-muted-foreground mb-4">
                                        {searchQuery || statusFilter !== 'all'
                                            ? "Filtrga mos buyurtmalar yo'q"
                                            : "Hozircha hech qanday buyurtma yo'q"}
                                    </p>
                                    {(searchQuery || statusFilter !== 'all') && (
                                        <Button variant="outline" onClick={() => { setSearchQuery(""); setStatusFilter("all"); }}>
                                            Filterni tozalash
                                        </Button>
                                    )}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                ) : (
                    /* Kanban Board */
                    <div className="flex overflow-x-auto pb-6 gap-4 min-h-[600px] items-start">
                        {(['CREATED', 'PAID', 'ESCROW_HOLD', 'DELIVERED', 'CONFIRMED'] as OrderStatus[]).map((status) => {
                            const columnOrders = filteredOrders.filter(o => o.status === status);
                            const cfg = STATUS_CONFIG[status];
                            const SIcon = cfg.icon;
                            return (
                                <div
                                    key={status}
                                    className="flex-shrink-0 w-80 bg-muted/40 rounded-xl border border-border flex flex-col pt-3 pb-2"
                                    onDragOver={handleDragOver}
                                    onDrop={(e) => handleDrop(e, status)}
                                >
                                    <div className="px-4 pb-3 flex items-center justify-between border-b border-border mb-3">
                                        <div className="flex items-center gap-2">
                                            <div className={cn("p-1.5 rounded-lg", cfg.color.split(' ')[0])}>
                                                <SIcon className={cn("h-4 w-4", cfg.color.split(' ')[1])} />
                                            </div>
                                            <span className="font-bold text-sm text-foreground">{cfg.label}</span>
                                        </div>
                                        <Badge variant="outline" className="bg-background font-mono">{columnOrders.length}</Badge>
                                    </div>
                                    <div className="flex-1 px-3 space-y-3 overflow-y-auto max-h-[70vh]">
                                        {columnOrders.map((order) => {
                                            const itemsCount = order.items?.length || 0;
                                            return (
                                                <Card
                                                    key={order.id}
                                                    draggable
                                                    onDragStart={(e) => handleDragStart(e, order.id)}
                                                    className="cursor-grab active:cursor-grabbing border hover:border-primary/50 hover:shadow-md transition-all pt-1 bg-card"
                                                    onClick={() => { setSelectedOrder(order); setDetailsDialogOpen(true); }}
                                                >
                                                    <CardContent className="p-3">
                                                        <div className="flex items-start justify-between mb-2 gap-2">
                                                            <div className="flex items-center gap-1.5 min-w-0">
                                                                <GripVertical className="h-4 w-4 text-muted-foreground/40 shrink-0 cursor-grab" />
                                                                <span className="font-mono text-xs font-bold text-primary truncate">#{order.order_number}</span>
                                                            </div>
                                                            <span className="text-[10px] text-muted-foreground whitespace-nowrap">{new Date(order.created_at).toLocaleDateString('uz-UZ')}</span>
                                                        </div>
                                                        <div className="mb-3">
                                                            <p className="font-semibold text-sm truncate">{order.customer_name}</p>
                                                            <p className="text-xs text-muted-foreground">{order.customer_phone}</p>
                                                        </div>
                                                        <div className="flex items-center justify-between border-t border-border pt-2">
                                                            <span className="text-xs text-muted-foreground flex items-center gap-1"><Package className="h-3 w-3" /> {itemsCount} ta tovar</span>
                                                            <span className="text-sm font-bold">{formatPriceNumber(order.total_amount)} <span className="text-[10px] font-normal text-muted-foreground">{order.currency}</span></span>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            )
                                        })}
                                        {columnOrders.length === 0 && (
                                            <div className="h-24 border-2 border-dashed border-border rounded-xl flex items-center justify-center text-muted-foreground/50 text-xs font-semibold p-4 text-center">
                                                Buyurtmani shu erga olib keling (Drag & Drop)
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>

            {/* Details Dialog */}
            <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col gap-0">
                    <DialogHeader className="shrink-0 pb-4">
                        <DialogTitle className="flex items-center gap-2">
                            <ShoppingBag className="h-5 w-5 text-primary" />
                            Buyurtma #{selectedOrder?.order_number}
                        </DialogTitle>
                        <DialogDescription>Buyurtma tafsilotlari va mijoz ma'lumotlari</DialogDescription>
                    </DialogHeader>

                    {selectedOrder && (
                        <ScrollArea className="flex-1 pr-1">
                            <div className="space-y-5">
                                {/* Status + actions */}
                                <div>
                                    <h4 className="text-sm font-bold mb-3">Hozirgi holat</h4>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {(() => {
                                            const cfg = STATUS_CONFIG[selectedOrder.status] || STATUS_CONFIG.CREATED;
                                            const SIcon = cfg.icon;
                                            return (
                                                <Badge variant="outline" className={cn("gap-2 py-1.5 px-3", cfg.color)}>
                                                    <SIcon className="h-4 w-4" />
                                                    {cfg.label}
                                                </Badge>
                                            );
                                        })()}
                                        {(SELLER_TRANSITIONS[selectedOrder.status] || []).map(t => {
                                            const TIcon = t.icon;
                                            return (
                                                <Button key={t.next} size="sm" variant="outline"
                                                    className={cn("gap-2 rounded-lg", t.color)}
                                                    disabled={updatingId === selectedOrder.id}
                                                    onClick={() => updateOrderStatus(selectedOrder.id, t.next)}>
                                                    {updatingId === selectedOrder.id
                                                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                        : <TIcon className="h-3.5 w-3.5" />}
                                                    {t.label}
                                                </Button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <Separator />

                                {/* Customer */}
                                <div>
                                    <h4 className="text-sm font-bold mb-3">Mijoz ma'lumotlari</h4>
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-3">
                                            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary to-blue-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                                                {selectedOrder.customer_name.charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <p className="font-semibold">{selectedOrder.customer_name}</p>
                                                <p className="text-sm text-muted-foreground flex items-center gap-1">
                                                    <Phone className="h-3 w-3" />
                                                    {selectedOrder.customer_phone}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-start gap-2 p-3 bg-muted/40 rounded-lg">
                                            <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                                            <p className="text-sm">{selectedOrder.customer_address}</p>
                                        </div>
                                    </div>
                                </div>

                                <Separator />

                                {/* Items */}
                                <div>
                                    <h4 className="text-sm font-bold mb-3">Buyurtma mahsulotlari</h4>
                                    <div className="space-y-3">
                                        {(selectedOrder.items || []).map(item => (
                                            <div key={item.id} className="flex items-center gap-4 p-3 bg-muted/30 rounded-xl">
                                                {item.product?.media?.[0]?.url ? (
                                                    <img src={item.product.media[0].url} alt={item.product.title}
                                                        className="h-14 w-14 object-cover rounded-lg shrink-0" />
                                                ) : (
                                                    <div className="h-14 w-14 bg-muted rounded-lg flex items-center justify-center shrink-0">
                                                        <Package className="h-5 w-5 text-muted-foreground" />
                                                    </div>
                                                )}
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-semibold text-sm truncate">{item.product?.title || "Noma'lum mahsulot"}</p>
                                                    <p className="text-xs text-muted-foreground">Miqdor: {item.quantity} ta</p>
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <p className="font-bold text-sm">{formatPriceNumber(item.price * item.quantity)} UZS</p>
                                                    <p className="text-xs text-muted-foreground">{formatPriceNumber(item.price)} × {item.quantity}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <Separator />

                                {/* Total */}
                                <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex items-center justify-between">
                                    <span className="font-semibold">Jami summa</span>
                                    <p className="text-2xl font-black">
                                        {formatPriceNumber(selectedOrder.total_amount)}{' '}
                                        <span className="text-sm font-normal text-muted-foreground">{selectedOrder.currency}</span>
                                    </p>
                                </div>

                                {/* Dates */}
                                <div className="grid grid-cols-2 gap-4 text-sm pb-2">
                                    <div className="flex items-center gap-2">
                                        <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
                                        <div>
                                            <p className="text-xs text-muted-foreground">Yaratilgan</p>
                                            <p className="font-medium">{new Date(selectedOrder.created_at).toLocaleString('uz-UZ')}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
                                        <div>
                                            <p className="text-xs text-muted-foreground">Yangilangan</p>
                                            <p className="font-medium">{new Date(selectedOrder.updated_at).toLocaleString('uz-UZ')}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </ScrollArea>
                    )}

                    <DialogFooter className="shrink-0 gap-2 pt-4 border-t mt-2">
                        <Button variant="outline" onClick={() => setDetailsDialogOpen(false)}>Yopish</Button>
                        {selectedOrder && (
                            <Button variant="outline" onClick={() => window.open(`tel:${selectedOrder.customer_phone}`)}>
                                <MessageSquare className="mr-2 h-4 w-4" />
                                Qo'ng'iroq
                            </Button>
                        )}
                        <Button onClick={() => {
                            if (!selectedOrder) return;
                            const rows = [
                                ['Buyurtma', 'Mijoz', 'Telefon', 'Manzil', 'Summa', 'Holat', 'Sana'],
                                [selectedOrder.order_number, selectedOrder.customer_name, selectedOrder.customer_phone,
                                selectedOrder.customer_address, selectedOrder.total_amount.toString(),
                                STATUS_CONFIG[selectedOrder.status]?.label || selectedOrder.status,
                                new Date(selectedOrder.created_at).toLocaleDateString('uz-UZ')]
                            ];
                            const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
                            const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url; a.download = `buyurtma-${selectedOrder.order_number}.csv`; a.click();
                            URL.revokeObjectURL(url);
                        }}>
                            <Download className="mr-2 h-4 w-4" />
                            CSV
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
