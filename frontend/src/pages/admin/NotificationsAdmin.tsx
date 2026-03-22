import { useState } from "react";
import { Bell, Send as SendIcon, Trash2, Mail, Info, AlertTriangle, CheckCircle, Smartphone, Globe, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { notificationService } from "@/services/api/notifications";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { uz } from "date-fns/locale";

export default function NotificationsAdmin() {
    const [activeTab, setActiveTab] = useState('all');
    const [title, setTitle] = useState("");
    const [message, setMessage] = useState("");
    const [type, setType] = useState<'info' | 'success' | 'warning' | 'error'>('info');
    const [target, setTarget] = useState<'all' | 'admin' | 'seller'>('all');

    const queryClient = useQueryClient();

    const { data: notifications = [], isLoading } = useQuery({
        queryKey: ['admin-notifications'],
        queryFn: notificationService.getNotifications,
    });

    const sendMutation = useMutation({
        mutationFn: notificationService.sendNotification,
        onSuccess: () => {
            toast.success("Bildirishnoma muvaffaqiyatli yuborildi!");
            setTitle(""); setMessage("");
            queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
        },
        onError: () => toast.error("Xabar yuborishda xatolik yuz berdi"),
    });

    const deleteMutation = useMutation({
        mutationFn: notificationService.deleteNotification,
        onSuccess: () => {
            toast.success("O'chirildi");
            queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
        },
    });

    const handleSend = () => {
        if (!title || !message) { toast.error("Sarlavha va matnni to'ldiring"); return; }
        sendMutation.mutate({ title, message, type, target });
    };

    type Notification = {
        id: string; title: string; message: string;
        type: 'info' | 'success' | 'warning' | 'error';
        target: string; created_at: string; read_by?: string[];
    };

    const sortedNotifications: Notification[] = (notifications as Notification[])
        .filter(n => {
            if (activeTab === 'all') return true;
            if (activeTab === 'unread') return !n.read_by || n.read_by.length === 0;
            if (activeTab === 'read') return n.read_by && n.read_by.length > 0;
            return true;
        })
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const inputCls = "w-full h-11 rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40 placeholder-slate-600";
    const selectCls = "w-full h-11 rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40";

    const TYPE_ICONS = {
        info: { Icon: Info, cls: "bg-blue-500/10 border-blue-500/20 text-blue-400" },
        error: { Icon: AlertTriangle, cls: "bg-red-500/10 border-red-500/20 text-red-400" },
        success: { Icon: CheckCircle, cls: "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" },
        warning: { Icon: Bell, cls: "bg-amber-500/10 border-amber-500/20 text-amber-400" },
    };

    const CHANNELS = [
        { icon: Smartphone, label: "Push Notifications", status: "ACTIVE", active: true },
        { icon: Mail, label: "Email Integration", status: "PAUSED", active: false },
        { icon: Globe, label: "Web Socket", status: "ACTIVE", active: true },
    ];

    return (
        <div className="space-y-4 pb-6">
            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-center gap-2 mb-0.5">
                    <Bell className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                    <h1 className="text-xl font-black text-slate-100 tracking-tight">Xabarnomalar Markazi</h1>
                </div>
                <p className="text-slate-500 text-xs">Tizim bildirishnomalarini yuborish va monitoring qilish</p>
            </div>

            {/* Send form */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04]">
                    <div className="flex items-center gap-2">
                        <SendIcon className="h-4 w-4 text-[#3C50E0]" />
                        <p className="text-sm font-black text-slate-100">Yangi Xabar Yuborish</p>
                    </div>
                </div>
                <div className="p-4 space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0 lg:items-start">
                    <div className="lg:space-y-3">
                        <div>
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Sarlavha</label>
                            <input
                                value={title}
                                onChange={e => setTitle(e.target.value)}
                                placeholder="Xabar mavzusi..."
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Xabar matni</label>
                            <textarea
                                value={message}
                                onChange={e => setMessage(e.target.value)}
                                placeholder="Xabarni shu yerga yozing..."
                                rows={3}
                                className="w-full rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40 placeholder-slate-600 resize-none"
                            />
                        </div>
                    </div>
                    <div className="space-y-3 mt-3 lg:mt-0">
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Turi</label>
                                <select value={type} onChange={e => setType(e.target.value as any)} className={selectCls}>
                                    <option value="info">Ma'lumot (Info)</option>
                                    <option value="warning">Ogohlantirish</option>
                                    <option value="error">Xatolik</option>
                                    <option value="success">Muvaffaqiyat</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Maqsad</label>
                                <select value={target} onChange={e => setTarget(e.target.value as any)} className={selectCls}>
                                    <option value="all">Barcha foydalanuvchilar</option>
                                    <option value="admin">Faqat adminlar</option>
                                    <option value="seller">Sotuvchilar</option>
                                </select>
                            </div>
                        </div>
                        <button
                            onClick={handleSend}
                            disabled={sendMutation.isPending}
                            className="w-full h-11 rounded-2xl bg-[#3C50E0] hover:bg-[#2b3cb5] text-white text-sm font-black flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
                        >
                            {sendMutation.isPending
                                ? <Loader2 className="h-4 w-4 animate-spin" />
                                : <SendIcon className="h-4 w-4" />
                            }
                            Xabarni yuborish
                        </button>
                    </div>
                </div>
            </div>

            {/* Delivery Channels */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04]">
                    <p className="text-sm font-black text-slate-100">Yuborish Kanallari</p>
                </div>
                <div className="divide-y divide-white/[0.04]">
                    {CHANNELS.map((c, i) => (
                        <div key={i} className="flex items-center justify-between px-4 py-3">
                            <div className="flex items-center gap-3">
                                <c.icon className={cn("h-4 w-4", c.active ? "text-emerald-400" : "text-slate-600")} />
                                <span className="text-sm font-black text-slate-300">{c.label}</span>
                            </div>
                            <span className={cn("text-[10px] font-black", c.active ? "text-emerald-400" : "text-slate-600")}>
                                {c.status}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Notifications list */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Bell className="h-4 w-4 text-orange-400" />
                        <p className="text-sm font-black text-slate-100">Oxirgi bildirishnomalar</p>
                    </div>
                    <div className="flex gap-1.5">
                        {['all', 'unread', 'read'].map(tab => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={cn(
                                    "text-[10px] font-black uppercase px-2.5 py-1 rounded-lg border transition-all",
                                    activeTab === tab
                                        ? "bg-[#3C50E0] text-white border-[#3C50E0]"
                                        : "text-slate-500 border-white/[0.06] bg-transparent"
                                )}
                            >{tab}</button>
                        ))}
                    </div>
                </div>

                {isLoading ? (
                    <div className="py-16 flex flex-col items-center gap-3">
                        <Loader2 className="h-7 w-7 animate-spin text-[#3C50E0]" />
                        <p className="text-slate-600 font-bold text-sm">Yuklanmoqda...</p>
                    </div>
                ) : sortedNotifications.length === 0 ? (
                    <div className="py-16 text-center">
                        <p className="text-slate-600 font-bold text-sm">Xabarlar topilmadi</p>
                    </div>
                ) : (
                    <div className="divide-y divide-white/[0.04]">
                        {sortedNotifications.map(n => {
                            const { Icon, cls } = TYPE_ICONS[n.type] || TYPE_ICONS.info;
                            return (
                                <div key={n.id} className="p-4">
                                    <div className="flex items-start gap-3">
                                        <div className={cn("h-9 w-9 rounded-xl flex items-center justify-center border shrink-0", cls)}>
                                            <Icon className="h-4 w-4" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-start justify-between gap-2 mb-1">
                                                <p className="text-sm font-black text-slate-100 leading-tight truncate">{n.title}</p>
                                                <span className="text-[10px] text-slate-600 shrink-0">
                                                    {formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: uz })}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-500 leading-relaxed">{n.message}</p>
                                            <div className="flex items-center gap-2 mt-2">
                                                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 bg-white/[0.04] text-slate-600 rounded">
                                                    To: {n.target}
                                                </span>
                                                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 bg-blue-500/10 text-blue-500 rounded">
                                                    Views: {n.read_by?.length || 0}
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => n.id && deleteMutation.mutate(n.id)}
                                            className="h-8 w-8 rounded-xl flex items-center justify-center text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-all shrink-0"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
