/**
 * Full-screen Notification Panel — Professional mobile design
 * Covers entire screen with smooth slide-down animation
 */

import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Bell, BellDot, CheckCheck, Info, ShoppingBag, Tag, Megaphone, Settings } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { uz } from "date-fns/locale";
import { useNotificationStore } from "@/store/notificationStore";
import { Notification } from "@/services/api/notifications";
import { useAuthStore } from "@/store/authStore";
import { cn } from "@/lib/utils";

interface NotificationPanelProps {
    open: boolean;
    onClose: () => void;
}

function getNotificationIcon(title: string) {
    const t = title.toLowerCase();
    if (t.includes("buyurtma") || t.includes("order")) return { icon: ShoppingBag, color: "#3b82f6", bg: "#3b82f620" };
    if (t.includes("chegirma") || t.includes("aksiya") || t.includes("discount")) return { icon: Tag, color: "#f59e0b", bg: "#f59e0b20" };
    if (t.includes("admin") || t.includes("xabar")) return { icon: Megaphone, color: "#8b5cf6", bg: "#8b5cf620" };
    if (t.includes("sozlama") || t.includes("hisob")) return { icon: Settings, color: "#6b7280", bg: "#6b728020" };
    return { icon: Info, color: "#10b981", bg: "#10b98120" };
}

export function NotificationPanel({ open, onClose }: NotificationPanelProps) {
    const { notifications, unreadCount, isLoading, markAsRead, markAllAsRead } = useNotificationStore();
    const { user } = useAuthStore();

    // Lock scroll when open
    useEffect(() => {
        if (open) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "";
        }
        return () => { document.body.style.overflow = ""; };
    }, [open]);

    const isUnread = (n: Notification) => !n.read_by?.includes(user?.id || "");
    const unread = notifications.filter(isUnread);
    const read = notifications.filter((n) => !isUnread(n));

    return (
        <AnimatePresence>
            {open && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-sm"
                        onClick={onClose}
                    />

                    {/* Panel */}
                    <motion.div
                        initial={{ y: "-100%", opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: "-100%", opacity: 0 }}
                        transition={{ type: "spring", damping: 28, stiffness: 300 }}
                        className="fixed inset-x-0 top-0 z-[160] flex flex-col bg-background"
                        style={{ maxHeight: "92dvh", height: "92dvh" }}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between px-4 py-4 border-b border-border/60 bg-background shrink-0">
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={onClose}
                                    className="h-9 w-9 rounded-full flex items-center justify-center hover:bg-muted transition-colors"
                                >
                                    <ArrowLeft className="h-5 w-5" />
                                </button>
                                <div>
                                    <h2 className="font-black text-[17px] tracking-tight">Bildirishnomalar</h2>
                                    {unreadCount > 0 && (
                                        <p className="text-[11px] text-muted-foreground font-medium">{unreadCount} ta o'qilmagan</p>
                                    )}
                                </div>
                            </div>

                            {unreadCount > 0 && (
                                <button
                                    onClick={async (e) => { e.stopPropagation(); await markAllAsRead(); }}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-[12px] font-bold hover:bg-primary/20 transition-colors"
                                >
                                    <CheckCheck className="h-3.5 w-3.5" />
                                    Barchasini o'qildi
                                </button>
                            )}
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto overscroll-contain">
                            {isLoading ? (
                                <div className="flex flex-col items-center justify-center gap-4 py-20">
                                    <div className="h-10 w-10 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                                    <p className="text-sm text-muted-foreground font-medium">Yuklanmoqda...</p>
                                </div>
                            ) : notifications.length === 0 ? (
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.15 }}
                                    className="flex flex-col items-center justify-center gap-4 py-24 px-8 text-center"
                                >
                                    <div className="h-20 w-20 rounded-full bg-muted/50 flex items-center justify-center">
                                        <Bell className="h-10 w-10 text-muted-foreground/40" />
                                    </div>
                                    <div>
                                        <p className="font-black text-lg">Hech narsa yo'q</p>
                                        <p className="text-sm text-muted-foreground mt-1">Bildirishnomalar shu yerda ko'rinadi</p>
                                    </div>
                                </motion.div>
                            ) : (
                                <div className="pb-8">
                                    {/* Unread section */}
                                    {unread.length > 0 && (
                                        <div>
                                            <div className="px-4 pt-4 pb-2">
                                                <span className="text-[11px] font-black uppercase tracking-[2px] text-muted-foreground flex items-center gap-2">
                                                    <BellDot className="h-3 w-3 text-primary" />
                                                    O'qilmagan — {unread.length}
                                                </span>
                                            </div>
                                            <div className="space-y-1 px-3">
                                                {unread.map((n, i: number) => (
                                                    <NotificationItem
                                                        key={n.id}
                                                        notification={n}
                                                        isUnread={true}
                                                        index={i}
                                                        onRead={() => markAsRead(n.id)}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Read section */}
                                    {read.length > 0 && (
                                        <div className={unread.length > 0 ? "mt-4" : ""}>
                                            {unread.length > 0 && (
                                                <div className="px-4 pt-2 pb-2">
                                                    <span className="text-[11px] font-black uppercase tracking-[2px] text-muted-foreground">
                                                        O'qilgan — {read.length}
                                                    </span>
                                                </div>
                                            )}
                                            <div className="space-y-1 px-3">
                                                {read.map((n, i: number) => (
                                                    <NotificationItem
                                                        key={n.id}
                                                        notification={n}
                                                        isUnread={false}
                                                        index={i}
                                                        onRead={() => {}}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Bottom handle indicator */}
                        <div className="flex justify-center pb-3 pt-2 shrink-0">
                            <div className="h-1 w-12 rounded-full bg-border" />
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}

function NotificationItem({
    notification: n,
    isUnread,
    index,
    onRead,
}: {
    notification: Notification;
    isUnread: boolean;
    index: number;
    onRead: () => void;
}) {
    const { icon: Icon, color, bg } = getNotificationIcon(n.title || "");

    return (
        <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.04, duration: 0.25 }}
            onClick={isUnread ? onRead : undefined}
            className={cn(
                "flex items-start gap-3.5 p-3.5 rounded-2xl transition-all cursor-pointer active:scale-[0.98]",
                isUnread
                    ? "bg-primary/[0.06] dark:bg-primary/[0.08]"
                    : "bg-muted/30 hover:bg-muted/50"
            )}
        >
            {/* Icon */}
            <div
                className="h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 mt-0.5"
                style={{ backgroundColor: bg, border: `1.5px solid ${color}30` }}
            >
                <Icon className="h-5 w-5" style={{ color }} />
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                    <h4 className={cn(
                        "text-[14px] leading-snug",
                        isUnread ? "font-black text-foreground" : "font-bold text-foreground/80"
                    )}>
                        {n.title}
                    </h4>
                    {isUnread && (
                        <span className="h-2 w-2 rounded-full bg-primary shrink-0 mt-1.5" />
                    )}
                </div>
                <p className="text-[13px] text-muted-foreground mt-0.5 leading-relaxed line-clamp-2">
                    {n.message}
                </p>
                <span className="text-[11px] text-muted-foreground/60 font-medium mt-1.5 block">
                    {formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: uz })}
                </span>
            </div>
        </motion.div>
    );
}
