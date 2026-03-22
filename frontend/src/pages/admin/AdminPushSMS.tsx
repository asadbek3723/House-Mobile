import { useState } from "react";
import { Megaphone, Send, Smartphone, Bell, Loader2, CheckCircle, Globe, Mail } from "lucide-react";
import { Helmet } from "react-helmet-async";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function AdminPushSMS() {
    const [loading, setLoading] = useState(false);
    const [type, setType] = useState<'push' | 'sms'>('push');
    const [title, setTitle] = useState("");
    const [message, setMessage] = useState("");

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setTimeout(() => {
            toast.success(`${type.toUpperCase()} xabari barcha tanlangan foydalanuvchilarga yuborildi!`);
            setLoading(false);
            setTitle("");
            setMessage("");
        }, 1500);
    };

    const inputCls = "w-full h-11 rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40 placeholder-slate-600";

    const CHANNELS = [
        { icon: Smartphone, label: "Push Notifications", status: "ACTIVE", active: true },
        { icon: Mail, label: "Email Integration", status: "PAUSED", active: false },
        { icon: Globe, label: "Web Socket", status: "ACTIVE", active: true },
    ];

    return (
        <div className="space-y-4 pb-6">
            <Helmet><title>Xabarnomalar Markazi</title></Helmet>

            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-center gap-2 mb-0.5">
                    <Megaphone className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                    <h1 className="text-xl font-black text-slate-100 tracking-tight">Xabarnomalar Markazi</h1>
                </div>
                <p className="text-slate-500 text-xs">Tizim bildirishnomalarini yuborish va monitoring qilish</p>
            </div>

            {/* Type toggle */}
            <div className="flex gap-2">
                <button
                    onClick={() => setType('push')}
                    className={cn(
                        "flex-1 h-11 rounded-xl text-sm font-black flex items-center justify-center gap-2 border transition-all",
                        type === 'push'
                            ? "bg-blue-500/20 text-blue-300 border-blue-500/30"
                            : "bg-[#0e1829] text-slate-500 border-white/[0.06]"
                    )}
                >
                    <Bell className="h-4 w-4" /> Push Notification
                </button>
                <button
                    onClick={() => setType('sms')}
                    className={cn(
                        "flex-1 h-11 rounded-xl text-sm font-black flex items-center justify-center gap-2 border transition-all",
                        type === 'sms'
                            ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                            : "bg-[#0e1829] text-slate-500 border-white/[0.06]"
                    )}
                >
                    <Smartphone className="h-4 w-4" /> SMS Xabarnoma
                </button>
            </div>

            {/* Send form */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04]">
                    <div className="flex items-center gap-2">
                        <Send className="h-4 w-4 text-[#3C50E0]" />
                        <p className="text-sm font-black text-slate-100">Yangi Xabar Yuborish</p>
                    </div>
                </div>
                <form onSubmit={handleSend} className="p-4 space-y-4 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0 lg:items-start">
                    {type === 'push' && (
                        <div>
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Sarlavha</label>
                            <input
                                required
                                value={title}
                                onChange={e => setTitle(e.target.value)}
                                placeholder="Xabar mavzusi..."
                                className={inputCls}
                            />
                        </div>
                    )}

                    <div>
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Xabar matni</label>
                        <textarea
                            required
                            value={message}
                            onChange={e => setMessage(e.target.value)}
                            placeholder="Xabarni shu yerga yozing..."
                            rows={4}
                            className="w-full rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40 placeholder-slate-600 resize-none"
                        />
                        {type === 'sms' && (
                            <p className="text-[10px] text-slate-600 text-right mt-1">{message.length} / 160 belgi</p>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Turi</label>
                            <select className="w-full h-11 rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40">
                                <option>Ma'lumot (Info)</option>
                                <option>Ogohlantirish</option>
                                <option>Xatolik</option>
                                <option>Muvaffaqiyat</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5 block">Maqsad</label>
                            <select className="w-full h-11 rounded-xl bg-[#070d1a] border border-white/[0.08] text-slate-200 text-sm px-3 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40">
                                <option>Barcha foydalanuvchilar</option>
                                <option>Faol mijozlar (12,500)</option>
                                <option>VIP mijozlar (1,800)</option>
                                <option>Sotuvchilar (450)</option>
                            </select>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#3C50E0] to-blue-600 text-white text-sm font-black flex items-center justify-center gap-2 disabled:opacity-50 transition-opacity"
                    >
                        {loading
                            ? <Loader2 className="h-4 w-4 animate-spin" />
                            : <Send className="h-4 w-4" />
                        }
                        {type === 'push' ? 'Xabarni Yuborish' : 'SMS Kampaniyani Boshlash'}
                    </button>
                </form>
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
                                <div className={cn(
                                    "h-8 w-8 rounded-xl flex items-center justify-center",
                                    c.active ? "bg-emerald-500/10" : "bg-white/[0.04]"
                                )}>
                                    <c.icon className={cn("h-4 w-4", c.active ? "text-emerald-400" : "text-slate-600")} />
                                </div>
                                <span className="text-sm font-black text-slate-300">{c.label}</span>
                            </div>
                            <span className={cn(
                                "text-[10px] font-black",
                                c.active ? "text-emerald-400" : "text-slate-600"
                            )}>{c.status}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
