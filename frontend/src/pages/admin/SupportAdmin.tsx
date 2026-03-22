import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
    Settings as SettingsIcon, Send as SendIcon, Inbox, Clock, CheckCircle,
    User, Plus, Search, Trash2, Edit, Loader2, AlertCircle, X, Check, Info,
    ToggleLeft, ToggleRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";

import { messagesApi } from "@/services/api/messages";
import { emailCampaignsApi } from "@/services/api/emailCampaigns";
import { supportTicketsApi } from "@/services/api/supportTickets";
import { platformSettingsApi } from "@/services/api/platformSettings";

interface SupportAdminProps {
    type: 'messages' | 'email' | 'support' | 'settings';
}

const inputCls = "w-full h-11 rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40 placeholder-slate-600";
const selectCls = "w-full h-11 rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40";

export default function SupportAdmin({ type }: SupportAdminProps) {
    const queryClient = useQueryClient();

    // ─── Messages Page ───────────────────────────────────────────────────────
    const MessagesPage = () => {
        const [messageText, setMessageText] = useState("");
        const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
        const [showSendForm, setShowSendForm] = useState(false);
        const [userSearchQuery, setUserSearchQuery] = useState("");

        const { data: stats, isLoading: statsLoading } = useQuery({ queryKey: ['messages-stats'], queryFn: messagesApi.getStats });
        const { data: messages = [], isLoading } = useQuery({ queryKey: ['admin-messages'], queryFn: messagesApi.getMessages });

        const { data: allUsers = [], isLoading: usersLoading } = useQuery({
            queryKey: ['all-users', userSearchQuery],
            queryFn: async () => {
                const { data, error } = await supabase
                    .from('profiles')
                    .select('id, full_name, username, avatar_url')
                    .or(`full_name.ilike.%${userSearchQuery}%,username.ilike.%${userSearchQuery}%`)
                    .limit(20);
                if (error) throw error;
                return data || [];
            },
            enabled: showSendForm,
        });

        const sendMessageMutation = useMutation({
            mutationFn: (data: { toUserId: string; message: string }) => messagesApi.sendMessage(data.toUserId, data.message),
            onSuccess: () => {
                queryClient.invalidateQueries({ queryKey: ['admin-messages'] });
                queryClient.invalidateQueries({ queryKey: ['messages-stats'] });
                toast.success("Xabar muvaffaqiyatli yuborildi!");
                setMessageText(""); setSelectedUserId(null); setShowSendForm(false);
            },
            onError: (err: any) => toast.error(err.message || "Xabar yuborishda xatolik"),
        });

        const handleSendMessage = () => {
            if (!selectedUserId || !messageText.trim()) { toast.error("Foydalanuvchi va xabar matnini kiriting"); return; }
            sendMessageMutation.mutate({ toUserId: selectedUserId, message: messageText.trim() });
        };

        if (isLoading || statsLoading) {
            return <div className="h-[60vh] flex items-center justify-center"><Loader2 className="h-8 w-8 text-[#3C50E0] animate-spin" /></div>;
        }

        const selectedUser = allUsers.find((u: any) => u.id === selectedUserId);

        return (
            <div className="space-y-4 pb-6">
                {/* Header */}
                <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                    <div className="flex items-center justify-between">
                        <div>
                            <div className="flex items-center gap-2 mb-0.5">
                                <Inbox className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                                <h1 className="text-xl font-black text-slate-100 tracking-tight">Xabarlar Markazi</h1>
                            </div>
                            <p className="text-slate-500 text-xs">Foydalanuvchilar bilan real-time muloqot</p>
                        </div>
                        <button
                            onClick={() => setShowSendForm(true)}
                            className="h-9 w-9 rounded-xl bg-[#3C50E0] flex items-center justify-center"
                        >
                            <Plus className="h-4 w-4 text-white" />
                        </button>
                    </div>
                </div>

                {/* Stats 3-col */}
                <div className="grid grid-cols-3 gap-3 lg:gap-4">
                    {[
                        { icon: Inbox, label: "Jami", value: stats?.total || 0, color: "#3B82F6" },
                        { icon: Clock, label: "Kutayotgan", value: stats?.pending || 0, color: "#F59E0B" },
                        { icon: CheckCircle, label: "Javob", value: stats?.replied || 0, color: "#10B981" },
                    ].map((s, i) => (
                        <div key={i} className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-3 text-center">
                            <div className="h-8 w-8 rounded-xl flex items-center justify-center mx-auto mb-1.5" style={{ backgroundColor: s.color + "20" }}>
                                <s.icon className="h-4 w-4" style={{ color: s.color }} />
                            </div>
                            <p className="text-xl font-black text-slate-100 leading-none">{s.value}</p>
                            <p className="text-[9px] font-black text-slate-600 uppercase tracking-wider mt-0.5">{s.label}</p>
                        </div>
                    ))}
                </div>

                {/* Messages list */}
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <p className="text-sm font-black text-slate-100">Kiruvchi xabarlar</p>
                    </div>
                    {messages.length === 0 ? (
                        <div className="py-16 flex flex-col items-center gap-3">
                            <AlertCircle className="h-8 w-8 text-slate-700" />
                            <p className="text-slate-600 text-sm font-bold">Xabarlar topilmadi</p>
                        </div>
                    ) : (
                        <div className="divide-y divide-white/[0.04]">
                            {messages.map((msg) => (
                                <div key={msg.id} className={cn(
                                    "p-4 transition-colors",
                                    msg.status === 'unread' && "bg-blue-500/[0.04]"
                                )}>
                                    <div className="flex items-start gap-3">
                                        <div className="h-9 w-9 rounded-full bg-[#3C50E0]/10 border border-[#3C50E0]/20 flex items-center justify-center shrink-0">
                                            <User className="h-4 w-4 text-[#3C50E0]" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-start justify-between gap-2 mb-0.5">
                                                <p className="text-sm font-black text-slate-100 truncate">{msg.from_user?.full_name || 'Unknown'}</p>
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <span className="text-[9px] text-slate-600">{new Date(msg.created_at).toLocaleDateString()}</span>
                                                    <span className={cn(
                                                        "text-[9px] font-black uppercase px-1.5 py-0.5 rounded",
                                                        msg.status === 'unread' && "bg-blue-500/10 text-blue-400",
                                                        msg.status === 'replied' && "bg-emerald-500/10 text-emerald-400",
                                                        msg.status === 'pending' && "bg-amber-500/10 text-amber-400",
                                                    )}>{msg.status}</span>
                                                </div>
                                            </div>
                                            <p className="text-xs text-slate-500 leading-relaxed">{msg.message}</p>
                                            {msg.source === 'telegram' && (
                                                <span className="inline-flex items-center gap-1 mt-1.5 px-1.5 py-0.5 rounded text-[9px] font-black bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                                    <SendIcon className="h-2.5 w-2.5" /> Telegram
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Send form bottom sheet */}
                {showSendForm && (
                    <div className="fixed inset-0 z-50 flex items-end" onClick={() => setShowSendForm(false)}>
                        <div className="absolute inset-0 bg-black/60" />
                        <div className="relative w-full bg-[#0e1829] rounded-t-3xl p-5 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                            <div className="flex items-center justify-between mb-4">
                                <p className="text-base font-black text-slate-100">Foydalanuvchiga xabar yuborish</p>
                                <button onClick={() => setShowSendForm(false)} className="h-8 w-8 rounded-xl bg-white/[0.06] flex items-center justify-center">
                                    <X className="h-4 w-4 text-slate-400" />
                                </button>
                            </div>

                            {/* Search */}
                            <div className="mb-3">
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Foydalanuvchini qidirish</label>
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                                    <input
                                        placeholder="Ism yoki username..."
                                        value={userSearchQuery}
                                        onChange={e => setUserSearchQuery(e.target.value)}
                                        className="w-full h-11 rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm pl-10 pr-3 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40 placeholder-slate-600"
                                    />
                                </div>
                            </div>

                            {/* User list */}
                            <div className="bg-[#070d1a] rounded-xl border border-white/[0.08] max-h-[220px] overflow-y-auto mb-3">
                                {usersLoading ? (
                                    <div className="py-8 flex flex-col items-center gap-2">
                                        <Loader2 className="h-5 w-5 animate-spin text-[#3C50E0]" />
                                        <p className="text-xs text-slate-600">Qidirilmoqda...</p>
                                    </div>
                                ) : allUsers.length === 0 ? (
                                    <div className="py-8 text-center">
                                        <p className="text-sm text-slate-600">Foydalanuvchi topilmadi</p>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-white/[0.04]">
                                        {allUsers.map((u: any) => (
                                            <button
                                                key={u.id}
                                                onClick={() => setSelectedUserId(u.id)}
                                                className={cn(
                                                    "w-full flex items-center gap-3 p-3 transition-colors text-left",
                                                    selectedUserId === u.id ? "bg-[#3C50E0]/10 border-l-2 border-[#3C50E0]" : "hover:bg-white/[0.03]"
                                                )}
                                            >
                                                <div className="h-8 w-8 rounded-full bg-[#3C50E0]/10 border border-[#3C50E0]/20 flex items-center justify-center shrink-0 overflow-hidden">
                                                    {u.avatar_url
                                                        ? <img src={u.avatar_url} alt="" className="h-full w-full object-cover" />
                                                        : <span className="text-[10px] font-black text-[#3C50E0]">{(u.full_name || u.username || "U").charAt(0)}</span>
                                                    }
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-black text-slate-200 truncate">{u.username || u.full_name}</p>
                                                    {u.full_name && u.username && <p className="text-[10px] text-slate-600 truncate">{u.full_name}</p>}
                                                </div>
                                                {selectedUserId === u.id && <Check className="h-4 w-4 text-[#3C50E0] shrink-0" />}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Selected user */}
                            {selectedUser && (
                                <div className="flex items-center justify-between p-3 bg-[#3C50E0]/10 border border-[#3C50E0]/20 rounded-xl mb-3">
                                    <div className="flex items-center gap-2">
                                        <User className="h-4 w-4 text-[#3C50E0]" />
                                        <span className="text-sm font-black text-slate-200">
                                            {(selectedUser as any).full_name || (selectedUser as any).username}
                                        </span>
                                    </div>
                                    <button onClick={() => setSelectedUserId(null)} className="h-6 w-6 rounded-lg bg-white/[0.06] flex items-center justify-center">
                                        <X className="h-3.5 w-3.5 text-slate-400" />
                                    </button>
                                </div>
                            )}

                            {/* Message text */}
                            <div className="mb-4">
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Xabar matni</label>
                                <textarea
                                    placeholder="Xabar matnini kiriting..."
                                    value={messageText}
                                    onChange={e => setMessageText(e.target.value)}
                                    rows={4}
                                    className="w-full rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40 placeholder-slate-600 resize-none"
                                />
                            </div>

                            <div className="flex gap-3">
                                <button
                                    onClick={() => { setShowSendForm(false); setSelectedUserId(null); setMessageText(""); setUserSearchQuery(""); }}
                                    className="flex-1 h-11 rounded-2xl border border-white/[0.08] text-slate-400 text-sm font-black"
                                >
                                    Bekor
                                </button>
                                <button
                                    onClick={handleSendMessage}
                                    disabled={!selectedUserId || !messageText.trim() || sendMessageMutation.isPending}
                                    className="flex-1 h-11 rounded-2xl bg-[#3C50E0] text-white text-sm font-black flex items-center justify-center gap-2 disabled:opacity-50"
                                >
                                    {sendMessageMutation.isPending
                                        ? <Loader2 className="h-4 w-4 animate-spin" />
                                        : <SendIcon className="h-4 w-4" />
                                    }
                                    Yuborish
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    // ─── Email Page ──────────────────────────────────────────────────────────
    const EmailPage = () => {
        const [title, setTitle] = useState("");
        const [content, setContent] = useState("");
        const [targetAudience, setTargetAudience] = useState<'all' | 'admin' | 'seller' | 'premium'>('all');

        const { data: campaigns = [], isLoading } = useQuery({ queryKey: ['email-campaigns'], queryFn: emailCampaignsApi.getCampaigns });

        const createMutation = useMutation({
            mutationFn: emailCampaignsApi.createCampaign,
            onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['email-campaigns'] }); toast.success("Kampaniya yaratildi!"); setTitle(""); setContent(""); },
            onError: () => toast.error("Xatolik yuz berdi"),
        });
        const sendMutation = useMutation({
            mutationFn: emailCampaignsApi.sendCampaign,
            onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['email-campaigns'] }); toast.success("Kampaniya yuborildi!"); },
            onError: () => toast.error("Yuborishda xatolik"),
        });

        if (isLoading) return <div className="h-[60vh] flex items-center justify-center"><Loader2 className="h-8 w-8 text-[#3C50E0] animate-spin" /></div>;

        return (
            <div className="space-y-4 pb-6">
                <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                    <h1 className="text-xl font-black text-slate-100 tracking-tight">Email Marketing</h1>
                    <p className="text-slate-500 text-xs mt-0.5">Email kampaniyalarini boshqarish</p>
                </div>

                {/* Create form */}
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <p className="text-sm font-black text-slate-100">Yangi Email Yaratish</p>
                    </div>
                    <div className="p-4 space-y-3">
                        <div>
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Mavzu</label>
                            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Email mavzusini kiriting..." className={inputCls} />
                        </div>
                        <div>
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Maqsad Auditoriya</label>
                            <select value={targetAudience} onChange={e => setTargetAudience(e.target.value as any)} className={selectCls}>
                                <option value="all">Barcha foydalanuvchilar</option>
                                <option value="admin">Faqat adminlar</option>
                                <option value="seller">Sellers</option>
                                <option value="premium">Premium users</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Xabar</label>
                            <textarea
                                rows={5}
                                value={content}
                                onChange={e => setContent(e.target.value)}
                                placeholder="Email mazmunini yozing..."
                                className="w-full rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40 placeholder-slate-600 resize-none"
                            />
                        </div>
                        <button
                            onClick={() => { if (!title || !content) { toast.error("Barcha maydonlarni to'ldiring"); return; } createMutation.mutate({ title, content, target_audience: targetAudience }); }}
                            disabled={createMutation.isPending}
                            className="w-full h-11 rounded-2xl bg-[#3C50E0] text-white text-sm font-black flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendIcon className="h-4 w-4" />}
                            Yaratish
                        </button>
                    </div>
                </div>

                {/* Campaigns list */}
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-white/[0.04]">
                        <p className="text-sm font-black text-slate-100">Oxirgi Kampaniyalar</p>
                    </div>
                    {campaigns.length === 0 ? (
                        <div className="py-16 flex flex-col items-center gap-3">
                            <AlertCircle className="h-8 w-8 text-slate-700" />
                            <p className="text-slate-600 text-sm font-bold">Kampaniyalar topilmadi</p>
                        </div>
                    ) : (
                        <div className="divide-y divide-white/[0.04]">
                            {campaigns.map((campaign) => (
                                <div key={campaign.id} className="p-4 flex items-start justify-between gap-3">
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-black text-slate-100 truncate">{campaign.title}</p>
                                        <p className="text-[10px] text-slate-500 mt-0.5">{campaign.sent_count} ta • {new Date(campaign.created_at).toLocaleDateString()}</p>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <span className={cn(
                                            "text-[9px] font-black uppercase px-1.5 py-0.5 rounded border",
                                            campaign.status === 'sent'
                                                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                                : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                                        )}>{campaign.status}</span>
                                        {campaign.status === 'draft' && (
                                            <button
                                                onClick={() => sendMutation.mutate(campaign.id)}
                                                disabled={sendMutation.isPending}
                                                className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#3C50E0] hover:bg-[#3C50E0]/10 transition-all"
                                            >
                                                <SendIcon className="h-3.5 w-3.5" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    // ─── Support Page ────────────────────────────────────────────────────────
    const SupportPage = () => {
        const [selectedFilter, setSelectedFilter] = useState<'all' | 'open' | 'pending' | 'resolved'>('all');

        const { data: tickets = [], isLoading } = useQuery({
            queryKey: ['support-tickets', selectedFilter],
            queryFn: () => supportTicketsApi.getTickets(selectedFilter === 'all' ? undefined : selectedFilter as any),
        });
        const deleteMutation = useMutation({
            mutationFn: supportTicketsApi.deleteTicket,
            onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['support-tickets'] }); toast.success("Tiket o'chirildi!"); },
            onError: () => toast.error("Xatolik yuz berdi"),
        });

        const PRIORITY_CLS: Record<string, string> = {
            urgent: "bg-red-500/10 text-red-400 border-red-500/20",
            high: "bg-orange-500/10 text-orange-400 border-orange-500/20",
            medium: "bg-amber-500/10 text-amber-400 border-amber-500/20",
            low: "bg-blue-500/10 text-blue-400 border-blue-500/20",
        };
        const STATUS_CLS: Record<string, string> = {
            open: "bg-blue-500/10 text-blue-400 border-blue-500/20",
            pending: "bg-amber-500/10 text-amber-400 border-amber-500/20",
            resolved: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
        };

        if (isLoading) return <div className="h-[60vh] flex items-center justify-center"><Loader2 className="h-8 w-8 text-[#3C50E0] animate-spin" /></div>;

        return (
            <div className="space-y-4 pb-6">
                <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                    <h1 className="text-xl font-black text-slate-100 tracking-tight">Yordam Markazi</h1>
                    <p className="text-slate-500 text-xs mt-0.5">Support tiketlarini boshqarish</p>
                </div>

                {/* Filter pills */}
                <div className="flex gap-2 overflow-x-auto scrollbar-none pb-0.5">
                    {['all', 'open', 'pending', 'resolved'].map(filter => (
                        <button
                            key={filter}
                            onClick={() => setSelectedFilter(filter as any)}
                            className={cn(
                                "shrink-0 h-9 px-4 rounded-xl text-xs font-black border transition-all",
                                selectedFilter === filter
                                    ? "bg-[#3C50E0] text-white border-[#3C50E0]"
                                    : "bg-[#0e1829] text-slate-500 border-white/[0.06]"
                            )}
                        >
                            {filter}
                        </button>
                    ))}
                </div>

                {/* Tickets */}
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    {tickets.length === 0 ? (
                        <div className="py-16 flex flex-col items-center gap-3">
                            <AlertCircle className="h-8 w-8 text-slate-700" />
                            <p className="text-slate-600 text-sm font-bold">Tiketlar topilmadi</p>
                        </div>
                    ) : (
                        <>
                            {/* Mobile cards */}
                            <div className="lg:hidden divide-y divide-white/[0.04]">
                                {tickets.map((ticket) => (
                                    <div key={ticket.id} className="p-4">
                                        <div className="flex items-start justify-between gap-3 mb-2">
                                            <div>
                                                <span className="text-xs font-black text-[#3C50E0]">{ticket.ticket_number}</span>
                                                <p className="text-sm font-black text-slate-100 mt-0.5">{ticket.issue_title}</p>
                                                <p className="text-[10px] text-slate-500 mt-0.5">{ticket.user?.full_name || 'Unknown'}</p>
                                            </div>
                                            <div className="flex gap-1 shrink-0">
                                                <button className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-600 hover:text-slate-300 hover:bg-white/[0.06] transition-all">
                                                    <Edit className="h-3.5 w-3.5" />
                                                </button>
                                                <button onClick={() => deleteMutation.mutate(ticket.id)} className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-all">
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className={cn("text-[9px] font-black uppercase px-1.5 py-0.5 rounded border", PRIORITY_CLS[ticket.priority] || PRIORITY_CLS.low)}>
                                                {ticket.priority}
                                            </span>
                                            <span className={cn("text-[9px] font-black uppercase px-1.5 py-0.5 rounded border", STATUS_CLS[ticket.status] || STATUS_CLS.open)}>
                                                {ticket.status}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop table */}
                            <div className="hidden lg:block">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b border-white/[0.06]">
                                            <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Tiket</th>
                                            <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Muammo</th>
                                            <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Foydalanuvchi</th>
                                            <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Ustuvorlik</th>
                                            <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Holat</th>
                                            <th className="text-right px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Amallar</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/[0.04]">
                                        {tickets.map((ticket) => (
                                            <tr key={ticket.id} className="group hover:bg-white/[0.02] transition-colors">
                                                <td className="px-5 py-3.5">
                                                    <span className="text-[11px] font-black text-[#3C50E0] font-mono">{ticket.ticket_number}</span>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <p className="text-[13px] font-bold text-slate-100 truncate max-w-[280px]">{ticket.issue_title}</p>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <span className="text-[12px] text-slate-500 flex items-center gap-1.5">
                                                        <User className="h-3 w-3" />
                                                        {ticket.user?.full_name || 'Unknown'}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <span className={cn("text-[9px] font-black uppercase px-2 py-0.5 rounded border", PRIORITY_CLS[ticket.priority] || PRIORITY_CLS.low)}>
                                                        {ticket.priority}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <span className={cn("text-[9px] font-black uppercase px-2 py-0.5 rounded border", STATUS_CLS[ticket.status] || STATUS_CLS.open)}>
                                                        {ticket.status}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <div className="flex items-center gap-1.5 justify-end">
                                                        <button className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-600 hover:text-slate-300 hover:bg-white/[0.06] transition-all">
                                                            <Edit className="h-3.5 w-3.5" />
                                                        </button>
                                                        <button onClick={() => deleteMutation.mutate(ticket.id)} className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-all">
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                </div>
            </div>
        );
    };

    // ─── Settings Page ───────────────────────────────────────────────────────
    const SettingsPage = () => {
        const { data: settings = [], isLoading, error } = useQuery({ queryKey: ['platform-settings'], queryFn: platformSettingsApi.getSettings });

        const toggleMutation = useMutation({
            mutationFn: platformSettingsApi.toggleSetting,
            onSuccess: (data) => { queryClient.invalidateQueries({ queryKey: ['platform-settings'] }); toast.success(`${data.setting_key} ${data.is_enabled ? 'yoqildi' : "o'chirildi"}`); },
            onError: (err: any) => toast.error("Xatolik: " + err.message),
        });

        if (isLoading) return <div className="h-[60vh] flex items-center justify-center"><Loader2 className="h-8 w-8 text-[#3C50E0] animate-spin" /></div>;

        if (error) {
            const isTableMissing = (error as any).message?.includes("relation \"platform_settings\" does not exist");
            return (
                <div className="space-y-4 pb-6">
                    <div className="bg-[#0e1829] rounded-2xl border border-red-500/20 p-6 text-center">
                        <div className="h-14 w-14 rounded-2xl bg-red-500/10 flex items-center justify-center mx-auto mb-4">
                            <AlertCircle className="h-7 w-7 text-red-400" />
                        </div>
                        <h3 className="text-base font-black text-slate-100 mb-2">Sozlamalarni yuklashda xatolik</h3>
                        <p className="text-xs text-slate-500 leading-relaxed mb-4">
                            {isTableMissing
                                ? "Ma'lumotlar bazasida 'platform_settings' jadvali topilmadi."
                                : ((error as any).message || "Noma'lum xatolik")}
                        </p>
                        <button
                            onClick={() => queryClient.invalidateQueries({ queryKey: ['platform-settings'] })}
                            className="h-11 px-6 rounded-2xl bg-[#3C50E0] text-white text-sm font-black"
                        >
                            Qayta urinish
                        </button>
                    </div>
                </div>
            );
        }

        const groupedSettings = settings.reduce((acc, s) => {
            if (!acc[s.category]) acc[s.category] = [];
            acc[s.category].push(s);
            return acc;
        }, {} as Record<string, typeof settings>);

        const categoryLabels: Record<string, string> = {
            'asosiy_sozlamalar': 'Asosiy Sozlamalar',
            'xavfsizlik': 'Xavfsizlik',
            'mahsulotlar': 'Mahsulotlar',
        };

        return (
            <div className="space-y-4 pb-6">
                <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                    <div className="flex items-center gap-2 mb-0.5">
                        <SettingsIcon className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                        <h1 className="text-xl font-black text-slate-100 tracking-tight">Tizim Sozlamalari</h1>
                    </div>
                    <p className="text-slate-500 text-xs">Platforma sozlamalari va konfiguratsiyasini boshqaring</p>
                </div>

                {Object.entries(groupedSettings).map(([category, categorySettings]) => (
                    <div key={category} className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                        <div className="px-4 py-3.5 border-b border-white/[0.04]">
                            <p className="text-xs font-black text-slate-500 uppercase tracking-wider">
                                {categoryLabels[category] || category}
                            </p>
                        </div>
                        <div className="divide-y divide-white/[0.04]">
                            {categorySettings.map((setting) => (
                                <div key={setting.id} className="flex items-center justify-between px-4 py-4 gap-4">
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-0.5">
                                            <p className="text-sm font-black text-slate-200">
                                                {setting.setting_key.split('_').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                                            </p>
                                            {setting.is_enabled && (
                                                <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Faol</span>
                                            )}
                                        </div>
                                        <p className="text-xs text-slate-500 leading-relaxed">{setting.description || "Sozlama haqida ma'lumot"}</p>
                                        {setting.updated_at && (
                                            <p className="text-[9px] text-slate-700 mt-1">{new Date(setting.updated_at).toLocaleString('uz-UZ')}</p>
                                        )}
                                    </div>
                                    <button
                                        onClick={() => toggleMutation.mutate(setting.setting_key)}
                                        disabled={toggleMutation.isPending}
                                        className="shrink-0"
                                    >
                                        {toggleMutation.isPending ? (
                                            <Loader2 className="h-9 w-9 text-[#3C50E0] animate-spin" />
                                        ) : setting.is_enabled ? (
                                            <ToggleRight className="h-9 w-9 text-[#3C50E0]" />
                                        ) : (
                                            <ToggleLeft className="h-9 w-9 text-slate-600" />
                                        )}
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}

                {/* Info note */}
                <div className="bg-[#0e1829] rounded-2xl border border-blue-500/20 p-4 flex items-start gap-3">
                    <Info className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-slate-500 leading-relaxed">
                        Sozlamalarni o'zgartirganda o'zgarishlar darhol kuchga kiradi. Ehtiyotkorlik bilan ishlating.
                    </p>
                </div>
            </div>
        );
    };

    if (type === 'messages') return <MessagesPage />;
    if (type === 'email') return <EmailPage />;
    if (type === 'support') return <SupportPage />;
    if (type === 'settings') return <SettingsPage />;
    return null;
}
