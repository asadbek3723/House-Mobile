import { useState, useEffect } from "react";
import { useAuthStore } from "@/store/authStore";
import { AdminPagination, PageSize } from "@/components/admin/AdminPagination";
import {
    ShoppingBag, Loader2, Clock, CheckCircle2, Truck,
    Search, Eye, PackageCheck, PackageX, RefreshCw,
    ShieldCheck, AlertTriangle, ChevronDown, ChevronRight, Download,
} from "lucide-react";
import { ExportModal } from "@/components/admin/ExportModal";
import { getExportFilename } from "@/lib/exportUtils";
import { useNavigate } from "react-router-dom";
import { cn, formatPriceNumber } from "@/lib/utils";
import { toast } from "sonner";
import { Helmet } from "react-helmet-async";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { orderService } from "@/services/api/orders";
import { formatDistanceToNow } from "date-fns";
import { uz } from "date-fns/locale";

const STATUS_CONFIG = {
    CREATED:     { label: "Yig'ilyabdi",    short: "Yangi",     color: "#F59E0B", bg: "bg-amber-500/10",   text: "text-amber-400",   border: "border-amber-500/20",   Icon: Clock },
    PAID:        { label: "To'landi",        short: "To'landi",  color: "#3B82F6", bg: "bg-blue-500/10",    text: "text-blue-400",    border: "border-blue-500/20",    Icon: CheckCircle2 },
    ESCROW_HOLD: { label: "Escrow",          short: "Escrow",    color: "#10B981", bg: "bg-emerald-500/10", text: "text-emerald-400", border: "border-emerald-500/20", Icon: ShieldCheck },
    DELIVERED:   { label: "Yetkazildi",      short: "Yetkazil.", color: "#6366F1", bg: "bg-indigo-500/10",  text: "text-indigo-400",  border: "border-indigo-500/20",  Icon: Truck },
    CONFIRMED:   { label: "Qabul qilindi",   short: "Qabul",     color: "#22C55E", bg: "bg-green-500/10",   text: "text-green-400",   border: "border-green-500/20",   Icon: PackageCheck },
    DISPUTE:     { label: "Muammo",          short: "Muammo",    color: "#EF4444", bg: "bg-red-500/10",     text: "text-red-400",     border: "border-red-500/20",     Icon: AlertTriangle },
    REFUNDED:    { label: "Qaytarildi",      short: "Qaytaril.", color: "#64748B", bg: "bg-slate-500/10",   text: "text-slate-400",   border: "border-slate-500/20",   Icon: PackageX },
    COMPLETED:   { label: "Yakunlandi",      short: "Yakunlan.", color: "#16A34A", bg: "bg-green-700/10",   text: "text-green-500",   border: "border-green-700/20",   Icon: CheckCircle2 },
} as const;

type StatusKey = keyof typeof STATUS_CONFIG;

const FILTER_TABS = [
    { key: "all",         label: "Barchasi" },
    { key: "CREATED",     label: "Yangi" },
    { key: "ESCROW_HOLD", label: "Escrow" },
    { key: "DELIVERED",   label: "Yetkazildi" },
    { key: "DISPUTE",     label: "Muammo" },
    { key: "COMPLETED",   label: "Yakunlandi" },
] as const;

function StatusBadge({ status }: { status: string }) {
    const cfg = STATUS_CONFIG[status as StatusKey] ?? STATUS_CONFIG.CREATED;
    return (
        <span className={cn("flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border", cfg.bg, cfg.text, cfg.border)}>
            <cfg.Icon className="h-2.5 w-2.5" />
            {cfg.label}
        </span>
    );
}

function StatusMenu({ order, onUpdate }: { order: any; onUpdate: (id: string, status: string) => void }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="relative">
            <button
                onClick={() => setOpen(v => !v)}
                className="h-8 px-2.5 rounded-lg bg-white/[0.05] border border-white/[0.08] text-slate-400 hover:text-slate-200 text-[11px] font-bold flex items-center gap-1 transition-colors"
            >
                <ChevronDown className="h-3 w-3" />
                Holat
            </button>
            {open && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
                    <div className="absolute right-0 bottom-10 z-50 w-52 bg-[#0e1829] border border-white/[0.08] rounded-2xl shadow-2xl overflow-hidden">
                        <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest px-3 pt-3 pb-1">Holatni o'zgartir</p>
                        {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                            <button
                                key={key}
                                onClick={() => { onUpdate(order.id, key); setOpen(false); }}
                                className={cn(
                                    "w-full flex items-center gap-2.5 px-3 py-2.5 text-left hover:bg-white/[0.04] transition-colors",
                                    order.status === key && "bg-white/[0.03]"
                                )}
                            >
                                <div className={cn("h-7 w-7 rounded-lg flex items-center justify-center shrink-0", cfg.bg, cfg.border, "border")}>
                                    <cfg.Icon className="h-3.5 w-3.5" style={{ color: cfg.color }} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className={cn("text-[11px] font-black truncate", order.status === key ? cfg.text : "text-slate-300")}>{cfg.label}</p>
                                </div>
                                {order.status === key && <div className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: cfg.color }} />}
                            </button>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}

export default function OrdersAdmin() {
    const { user } = useAuthStore();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [orders, setOrders] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [refreshing, setRefreshing] = useState(false);
    const [exportOpen, setExportOpen] = useState(false);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState<PageSize>(20);

    useEffect(() => {
        if (!user || user.role !== "super_admin") { navigate("/"); return; }
        fetchOrders();
    }, [user, navigate]);

    const fetchOrders = async () => {
        try {
            setLoading(true);
            const data = await orderService.getAllOrders();
            setOrders(data);
        } catch { toast.error("Buyurtmalarni yuklashda xatolik"); }
        finally { setLoading(false); }
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        await fetchOrders();
        setRefreshing(false);
        toast.info("Ma'lumotlar yangilandi");
    };

    const updateStatus = async (orderId: string, newStatus: string) => {
        try {
            await orderService.updateOrderStatus(orderId, newStatus as any);
            setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
            toast.success("Holat yangilandi");
        } catch (e: any) { toast.error(e.message || "Xatolik"); }
    };

    const filtered = orders.filter(o => {
        const q = searchQuery.toLowerCase();
        const matchSearch = !q ||
            (o.orderNumber?.toLowerCase() || "").includes(q) ||
            (o.customerName?.toLowerCase() || "").includes(q) ||
            (o.customerPhone || "").includes(q);
        const matchStatus = statusFilter === "all" || o.status === statusFilter;
        return matchSearch && matchStatus;
    });

    const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

    // Stats
    const disputeCount  = orders.filter(o => o.status === "DISPUTE").length;
    const newCount      = orders.filter(o => o.status === "CREATED").length;
    const doneCount     = orders.filter(o => o.status === "COMPLETED").length;

    if (loading) {
        return (
            <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
                <Loader2 className="h-8 w-8 text-[#3C50E0] animate-spin" />
                <p className="text-slate-500 text-sm font-medium">Buyurtmalar yuklanmoqda…</p>
            </div>
        );
    }

    const EXPORT_COLUMNS = [
        { key: "orderNumber", label: "Buyurtma #", width: 16 },
        { key: "customerName", label: "Mijoz", width: 22 },
        { key: "customerPhone", label: "Telefon", width: 16 },
        { key: "totalAmount", label: "Summa", width: 14 },
        { key: "currency", label: "Valyuta", width: 10 },
        { key: "status", label: "Holat", width: 16 },
        { key: "createdAt", label: "Sana", width: 22 },
    ];

    const exportRows = filtered.map(o => ({
        orderNumber: o.orderNumber ? `#${o.orderNumber}` : "—",
        customerName: o.customerName || "—",
        customerPhone: o.customerPhone || "—",
        totalAmount: o.totalAmount ?? 0,
        currency: o.currency || "—",
        status: STATUS_CONFIG[o.status as StatusKey]?.label ?? o.status ?? "—",
        createdAt: o.createdAt ? new Date(o.createdAt).toLocaleDateString("uz-UZ") : "—",
    }));

    return (
        <div className="space-y-4 pb-6">
            <Helmet><title>Buyurtmalar | House Admin</title></Helmet>

            <ExportModal
                open={exportOpen}
                onClose={() => setExportOpen(false)}
                title="Buyurtmalar Hisoboti"
                subtitle={`Jami ${filtered.length} ta buyurtma`}
                filename={getExportFilename("buyurtmalar")}
                columns={EXPORT_COLUMNS}
                rows={exportRows}
            />

            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-start justify-between gap-3 mb-5">
                    <div>
                        <div className="flex items-center gap-2 mb-0.5">
                            <ShoppingBag className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                            <h1 className="text-xl font-black text-slate-100 tracking-tight">Buyurtmalar Markazi</h1>
                        </div>
                        <p className="text-slate-500 text-xs">Barcha tranzaktsiya va yetkazib berishlar</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setExportOpen(true)}
                            className="h-9 px-3 rounded-xl bg-[#3C50E0]/10 hover:bg-[#3C50E0]/20 border border-[#3C50E0]/20 text-[#3C50E0] flex items-center gap-1.5 text-[11px] font-black transition-colors shrink-0"
                        >
                            <Download className="h-3.5 w-3.5" />
                            Eksport
                        </button>
                        <button
                            onClick={handleRefresh}
                            disabled={refreshing}
                            className="h-9 w-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-center transition-colors shrink-0"
                        >
                            <RefreshCw className={cn("h-4 w-4 text-slate-400", refreshing && "animate-spin")} />
                        </button>
                    </div>
                </div>

                {/* Stats grid */}
                <div className="grid grid-cols-3 gap-2">
                    <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-1.5 mb-1">
                            <ShoppingBag className="h-3.5 w-3.5 text-[#3C50E0]" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Jami</span>
                        </div>
                        <p className="text-2xl font-black text-slate-100">{orders.length}</p>
                    </div>
                    <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-1.5 mb-1">
                            <Clock className="h-3.5 w-3.5 text-amber-400" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Yangi</span>
                        </div>
                        <p className="text-2xl font-black text-amber-400">{newCount}</p>
                    </div>
                    <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-1.5 mb-1">
                            <AlertTriangle className="h-3.5 w-3.5 text-red-400" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Muammo</span>
                        </div>
                        <p className="text-2xl font-black text-red-400">{disputeCount}</p>
                    </div>
                </div>
            </div>

            {/* Search */}
            <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                    type="text"
                    placeholder="Buyurtma #, ism yoki telefon..."
                    value={searchQuery}
                    onChange={e => { setSearchQuery(e.target.value); setPage(1); }}
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#0e1829] border border-white/[0.08] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                />
            </div>

            {/* Status filter — horizontal scroll */}
            <div className="flex gap-2 overflow-x-auto pb-0.5 scrollbar-none">
                {FILTER_TABS.map(tab => {
                    const count = tab.key === "all" ? orders.length : orders.filter(o => o.status === tab.key).length;
                    const active = statusFilter === tab.key;
                    return (
                        <button
                            key={tab.key}
                            onClick={() => { setStatusFilter(tab.key); setPage(1); }}
                            className={cn(
                                "flex items-center gap-1.5 h-8 px-3 rounded-xl text-[11px] font-black whitespace-nowrap border transition-all shrink-0",
                                active
                                    ? "bg-[#3C50E0] border-[#3C50E0] text-white shadow-lg shadow-[#3C50E0]/20"
                                    : "bg-white/[0.04] border-white/[0.06] text-slate-500 hover:text-slate-300"
                            )}
                        >
                            {tab.label}
                            <span className={cn(
                                "text-[10px] px-1.5 py-0.5 rounded-full font-black",
                                active ? "bg-white/20" : "bg-white/[0.06]"
                            )}>
                                {count}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Order list */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">

                {/* ── EMPTY state ── */}
                {filtered.length === 0 && (
                    <div className="flex flex-col items-center py-16 gap-3">
                        <div className="h-14 w-14 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                            <ShoppingBag className="h-7 w-7 text-slate-700" />
                        </div>
                        <p className="text-slate-600 font-bold text-sm">
                            {searchQuery || statusFilter !== "all" ? "Buyurtma topilmadi" : "Hali buyurtmalar yo'q"}
                        </p>
                    </div>
                )}

                {filtered.length > 0 && (
                    <>
                        {/* ══ MOBILE card list ══════════════════════════════════ */}
                        <div className="lg:hidden divide-y divide-white/[0.04]">
                            {paginated.map((order: any) => {
                                const cfg = STATUS_CONFIG[order.status as StatusKey] ?? STATUS_CONFIG.CREATED;
                                return (
                                    <div key={order.id} className="p-4">
                                        <div className="flex items-start justify-between gap-2 mb-3">
                                            <div className="flex items-center gap-2">
                                                <div className="h-2 w-2 rounded-full shrink-0 mt-0.5" style={{ backgroundColor: cfg.color }} />
                                                <span className="text-[12px] font-black text-[#80CAEE] font-mono">#{order.orderNumber}</span>
                                            </div>
                                            <StatusBadge status={order.status} />
                                        </div>
                                        <div className="flex items-center gap-2.5 mb-3">
                                            <Avatar className="h-9 w-9 shrink-0">
                                                <AvatarImage src={order.user?.avatarUrl} />
                                                <AvatarFallback className="bg-white/[0.06] text-slate-400 font-black text-xs">
                                                    {order.customerName?.charAt(0) || "?"}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-[13px] font-black text-slate-100 truncate">{order.customerName}</p>
                                                <p className="text-[11px] text-slate-500">{order.customerPhone}</p>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <p className="text-[13px] font-black text-slate-100">{formatPriceNumber(order.totalAmount)}</p>
                                                <p className="text-[10px] text-slate-500 font-bold">{order.currency}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] text-slate-600 font-medium">
                                                {order.createdAt ? formatDistanceToNow(new Date(order.createdAt), { addSuffix: true, locale: uz }) : "—"}
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                <StatusMenu order={order} onUpdate={updateStatus} />
                                                <button
                                                    onClick={() => navigate(`/admin/orders/${order.id}`)}
                                                    className="h-8 w-8 rounded-lg bg-[#3C50E0]/10 border border-[#3C50E0]/20 text-[#3C50E0] flex items-center justify-center transition-colors hover:bg-[#3C50E0]/20"
                                                >
                                                    <ChevronRight className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* ══ DESKTOP table ═════════════════════════════════════ */}
                        <div className="hidden lg:block">
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-white/[0.06]">
                                        <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest w-40">Buyurtma #</th>
                                        <th className="text-left px-4 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Xaridor</th>
                                        <th className="text-left px-4 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest w-36">Summa</th>
                                        <th className="text-left px-4 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest w-44">Sana</th>
                                        <th className="text-center px-4 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest w-40">Holat</th>
                                        <th className="text-right px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest w-28">Amallar</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/[0.04]">
                                    {paginated.map((order: any) => {
                                        const cfg = STATUS_CONFIG[order.status as StatusKey] ?? STATUS_CONFIG.CREATED;
                                        return (
                                            <tr key={order.id} className="group hover:bg-white/[0.02] transition-colors">
                                                {/* Order # */}
                                                <td className="px-5 py-3.5">
                                                    <div className="flex items-center gap-2">
                                                        <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: cfg.color }} />
                                                        <span className="text-[12px] font-bold text-[#80CAEE] font-mono">#{order.orderNumber}</span>
                                                    </div>
                                                </td>
                                                {/* Customer */}
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center gap-2.5">
                                                        <Avatar className="h-8 w-8 shrink-0">
                                                            <AvatarImage src={order.user?.avatarUrl} />
                                                            <AvatarFallback className="bg-white/[0.06] text-slate-400 font-black text-xs">
                                                                {order.customerName?.charAt(0) || "?"}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="min-w-0">
                                                            <p className="text-[13px] font-semibold text-slate-100 truncate">{order.customerName}</p>
                                                            <p className="text-[11px] text-slate-500">{order.customerPhone}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                {/* Amount */}
                                                <td className="px-4 py-3.5">
                                                    <span className="text-[13px] font-semibold text-slate-100 tabular-nums">
                                                        {formatPriceNumber(order.totalAmount)}
                                                    </span>
                                                    <span className="text-[11px] text-slate-600 ml-1">{order.currency}</span>
                                                </td>
                                                {/* Date */}
                                                <td className="px-4 py-3.5">
                                                    <span className="text-[12px] text-slate-400">
                                                        {order.createdAt ? formatDistanceToNow(new Date(order.createdAt), { addSuffix: true, locale: uz }) : "—"}
                                                    </span>
                                                </td>
                                                {/* Status */}
                                                <td className="px-4 py-3.5 text-center">
                                                    <StatusBadge status={order.status} />
                                                </td>
                                                {/* Actions */}
                                                <td className="px-5 py-3.5">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <StatusMenu order={order} onUpdate={updateStatus} />
                                                        <button
                                                            onClick={() => navigate(`/admin/orders/${order.id}`)}
                                                            className="h-8 w-8 rounded-lg bg-[#3C50E0]/10 border border-[#3C50E0]/20 text-[#3C50E0] flex items-center justify-center transition-colors hover:bg-[#3C50E0]/20"
                                                        >
                                                            <ChevronRight className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        <div className="px-4 lg:px-5">
                            <AdminPagination
                                total={filtered.length}
                                page={page}
                                pageSize={pageSize}
                                onPageChange={setPage}
                                onPageSizeChange={s => { setPageSize(s); setPage(1); }}
                            />
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
