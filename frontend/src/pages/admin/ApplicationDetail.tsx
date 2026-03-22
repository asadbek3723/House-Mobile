import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { applicationService } from "@/services/api/applications";
import {
    ArrowLeft, CheckCircle, XCircle, Phone, Send,
    Instagram, Clock, Store, Film, BadgeCheck,
    ChevronRight, Loader2, AlertTriangle, Mail,
    User, Calendar, Hash, Users, FileText,
    ExternalLink, MessageSquare
} from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { toast } from "sonner";
import { format } from "date-fns";
import { uz } from "date-fns/locale";
import { cn } from "@/lib/utils";

const STATUS_CONFIG = {
    approved: { label: "Tasdiqlandi", color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20", dot: "bg-emerald-400" },
    rejected: { label: "Rad etildi", color: "bg-red-500/15 text-red-400 border-red-500/20", dot: "bg-red-400" },
    pending: { label: "Kutilmoqda", color: "bg-amber-500/15 text-amber-400 border-amber-500/20", dot: "bg-amber-400" },
} as const;

const TYPE_CONFIG = {
    seller: { label: "Sotuvchi", color: "bg-blue-500/15 text-blue-400 border-blue-500/20", accent: "bg-blue-500/60", Icon: Store },
    blogger: { label: "Blogger", color: "bg-purple-500/15 text-purple-400 border-purple-500/20", accent: "bg-purple-500/60", Icon: Film },
} as const;

function getStatus(s: string) { return STATUS_CONFIG[s as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.pending; }
function getType(t: string) { return TYPE_CONFIG[t as keyof typeof TYPE_CONFIG] ?? TYPE_CONFIG.seller; }

function InfoRow({ icon, label, value, href }: { icon: React.ReactNode; label: string; value?: string | null; href?: string }) {
    if (!value) return null;
    return (
        <div className="flex items-start gap-3 py-3 border-b border-white/[0.04] last:border-0">
            <div className="h-8 w-8 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center shrink-0 mt-0.5">
                {icon}
            </div>
            <div className="flex-1 min-w-0">
                <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider mb-0.5">{label}</p>
                {href ? (
                    <a href={href} target="_blank" rel="noopener noreferrer"
                        className="text-[13px] font-bold text-[#3C50E0] hover:underline flex items-center gap-1 truncate">
                        {value} <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                ) : (
                    <p className="text-[13px] font-bold text-slate-200 truncate">{value}</p>
                )}
            </div>
        </div>
    );
}

export default function ApplicationDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [app, setApp] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [acting, setActing] = useState(false);

    useEffect(() => { fetchApp(); }, [id]);

    const fetchApp = async () => {
        if (!id) return;
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from("role_applications")
                .select(`
                    id, user_id, type, status, full_name, phone, email,
                    telegram, instagram, business_name, business_description,
                    content_theme, audience_size, reason, created_at, updated_at,
                    profiles(full_name, avatar_url, username)
                `)
                .eq("id", id)
                .single();
            if (error) throw error;
            setApp({
                ...applicationService.mapApplication(data),
                user: data.profiles ? {
                    fullName: (data.profiles as any).full_name,
                    avatarUrl: (data.profiles as any).avatar_url,
                    username: (data.profiles as any).username,
                } : undefined,
            });
        } catch (error: any) {
            toast.error("Ariza ma'lumotlarini yuklab bo'lmadi: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleAction = async (status: "approved" | "rejected") => {
        if (!app) return;
        setActing(true);
        try {
            toast.loading("O'zgartirilmoqda...", { id: "app-action" });
            await applicationService.updateApplicationStatus(app.id, status);
            toast.success(status === "approved" ? "Ariza tasdiqlandi" : "Ariza rad etildi", { id: "app-action" });
            setApp((prev: any) => ({ ...prev, status }));
        } catch (error: any) {
            toast.error(error.message || "Xatolik yuz berdi", { id: "app-action" });
        } finally {
            setActing(false);
        }
    };

    if (loading) {
        return (
            <div className="h-[70vh] flex flex-col items-center justify-center gap-4">
                <Loader2 className="h-8 w-8 text-[#3C50E0] animate-spin" />
                <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">Yuklanmoqda...</p>
            </div>
        );
    }

    if (!app) {
        return (
            <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
                <AlertTriangle className="h-12 w-12 text-slate-600" />
                <p className="text-slate-500 font-bold text-sm">Ariza topilmadi</p>
                <Link to="/admin/applications" className="text-[#3C50E0] text-sm font-bold hover:underline">Orqaga qaytish</Link>
            </div>
        );
    }

    const st = getStatus(app.status);
    const tp = getType(app.type);
    const TypeIcon = tp.Icon;

    return (
        <div className="space-y-5 pb-10">

            {/* ── Top Bar ── */}
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => navigate("/admin/applications")}
                        className="h-9 w-9 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-slate-500 hover:text-slate-300 hover:bg-white/[0.06] transition-all"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div className="flex items-center gap-2 text-[10px] text-slate-600 font-bold uppercase tracking-wider">
                        <Link to="/admin/applications" className="hover:text-slate-400">Arizalar</Link>
                        <ChevronRight className="h-3 w-3" />
                        <span className="text-slate-400">{app.fullName}</span>
                    </div>
                </div>

                {/* Quick actions in header */}
                {app.status === "pending" && (
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => handleAction("rejected")}
                            disabled={acting}
                            className="h-9 px-4 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all disabled:opacity-50"
                        >
                            <XCircle className="h-3.5 w-3.5" /> Rad etish
                        </button>
                        <button
                            onClick={() => handleAction("approved")}
                            disabled={acting}
                            className="h-9 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all disabled:opacity-50 shadow-lg shadow-emerald-500/20"
                        >
                            <BadgeCheck className="h-3.5 w-3.5" /> Tasdiqlash
                        </button>
                    </div>
                )}
            </div>

            {/* ── Hero Card ── */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden relative">
                <div className={cn("absolute left-0 top-0 bottom-0 w-[3px] rounded-l-2xl", tp.accent)} />
                <div className="pl-9 pr-6 py-5 flex items-center gap-5">
                    <Avatar className="h-[60px] w-[60px] rounded-full border border-white/[0.08] shrink-0">
                        <AvatarImage src={app.user?.avatarUrl} />
                        <AvatarFallback className="bg-[#3C50E0]/20 text-[#3C50E0] font-black text-xl rounded-full">
                            {app.fullName?.charAt(0)}
                        </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
                            <h1 className="text-xl font-black text-slate-100 tracking-tight leading-none">{app.fullName}</h1>
                            <span className={cn("text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded border leading-none flex items-center gap-1", tp.color)}>
                                <TypeIcon className="h-2.5 w-2.5" /> {tp.label} ariza
                            </span>
                            <span className={cn("text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded border leading-none", st.color)}>
                                {st.label}
                            </span>
                        </div>
                        <div className="flex items-center gap-4 text-slate-500 text-[11px] font-bold flex-wrap">
                            {app.user?.username && <span className="flex items-center gap-1"><User className="h-3 w-3" />@{app.user.username}</span>}
                            {app.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{app.phone}</span>}
                            <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{format(new Date(app.createdAt), "d MMM, yyyy", { locale: uz })}</span>
                            <span className="flex items-center gap-1 font-mono text-slate-600"><Hash className="h-3 w-3" />{app.id?.slice(0, 8)}...</span>
                        </div>
                    </div>
                    {app.userId && (
                        <Link
                            to={`/admin/users/${app.userId}`}
                            className="h-9 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.08] text-slate-400 hover:text-slate-200 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all shrink-0"
                        >
                            <ExternalLink className="h-3.5 w-3.5" /> Profil
                        </Link>
                    )}
                </div>
            </div>

            {/* ── Main Grid ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

                {/* ── Left column: Contact & Profile info ── */}
                <div className="lg:col-span-1 space-y-4">

                    {/* Contact info */}
                    <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-white/[0.04]">
                            <p className="text-sm font-black text-slate-100">Bog'lanish ma'lumotlari</p>
                        </div>
                        <div className="px-5 py-1">
                            <InfoRow icon={<Phone className="h-3.5 w-3.5 text-[#3C50E0]" />} label="Telefon" value={app.phone} href={`tel:${app.phone}`} />
                            <InfoRow icon={<Mail className="h-3.5 w-3.5 text-emerald-400" />} label="Email" value={app.email} href={`mailto:${app.email}`} />
                            <InfoRow icon={<Send className="h-3.5 w-3.5 text-blue-400" />} label="Telegram" value={app.telegram}
                                href={app.telegram ? `https://t.me/${app.telegram.replace("@", "")}` : undefined} />
                            <InfoRow icon={<Instagram className="h-3.5 w-3.5 text-pink-400" />} label="Instagram" value={app.instagram}
                                href={app.instagram ? `https://instagram.com/${app.instagram.replace("@", "")}` : undefined} />
                        </div>
                    </div>

                    {/* Ariza vaqtlari */}
                    <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-white/[0.04]">
                            <p className="text-sm font-black text-slate-100">Vaqt ma'lumotlari</p>
                        </div>
                        <div className="px-5 py-1">
                            <InfoRow icon={<Clock className="h-3.5 w-3.5 text-amber-400" />} label="Yuborilgan sana"
                                value={format(new Date(app.createdAt), "d MMMM yyyy, HH:mm", { locale: uz })} />
                            {app.updatedAt && (
                                <InfoRow icon={<Calendar className="h-3.5 w-3.5 text-slate-500" />} label="Yangilangan"
                                    value={format(new Date(app.updatedAt), "d MMMM yyyy, HH:mm", { locale: uz })} />
                            )}
                        </div>
                    </div>

                    {/* Profil ma'lumotlari (if user exists) */}
                    {app.user?.username && (
                        <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                            <div className="px-5 py-3.5 border-b border-white/[0.04]">
                                <p className="text-sm font-black text-slate-100">Platforma profili</p>
                            </div>
                            <div className="px-5 py-1">
                                <InfoRow icon={<User className="h-3.5 w-3.5 text-slate-500" />} label="Username" value={`@${app.user.username}`} />
                            </div>
                        </div>
                    )}
                </div>

                {/* ── Right columns: Application details ── */}
                <div className="lg:col-span-2 space-y-4">

                    {/* Status banner */}
                    <div className={cn(
                        "rounded-2xl border px-6 py-4 flex items-center gap-4",
                        app.status === "approved" ? "bg-emerald-500/10 border-emerald-500/20"
                            : app.status === "rejected" ? "bg-red-500/10 border-red-500/20"
                                : "bg-amber-500/10 border-amber-500/20"
                    )}>
                        {app.status === "approved" ? <CheckCircle className="h-7 w-7 text-emerald-400 shrink-0" />
                            : app.status === "rejected" ? <XCircle className="h-7 w-7 text-red-400 shrink-0" />
                                : <Clock className="h-7 w-7 text-amber-400 shrink-0" />}
                        <div>
                            <p className={cn("font-black text-base",
                                app.status === "approved" ? "text-emerald-400"
                                    : app.status === "rejected" ? "text-red-400"
                                        : "text-amber-400"
                            )}>
                                {app.status === "approved" ? "Ariza tasdiqlangan"
                                    : app.status === "rejected" ? "Ariza rad etilgan"
                                        : "Ariza ko'rib chiqilmoqda"}
                            </p>
                            <p className="text-[12px] text-slate-500 mt-0.5">
                                {app.status === "approved"
                                    ? `Foydalanuvchiga ${tp.label} roli berildi`
                                    : app.status === "rejected"
                                        ? "Ariza rad etildi va foydalanuvchiga xabar yuborildi"
                                        : "Ariza hali admin tomonidan ko'rib chiqilmagan"}
                            </p>
                        </div>
                    </div>

                    {/* Type-specific info */}
                    {app.type === "seller" ? (
                        <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                            <div className="px-5 py-3.5 border-b border-white/[0.04] flex items-center gap-2">
                                <Store className="h-4 w-4 text-blue-400" />
                                <p className="text-sm font-black text-slate-100">Sotuvchi ma'lumotlari</p>
                            </div>
                            <div className="p-5 space-y-5">
                                {app.businessName && (
                                    <div>
                                        <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider mb-1.5">Do'kon / Brend nomi</p>
                                        <p className="text-xl font-black text-blue-400">{app.businessName}</p>
                                    </div>
                                )}
                                {app.businessDescription && (
                                    <div>
                                        <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider mb-2">Nima sotmoqchi (tavsif)</p>
                                        <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 text-[13px] text-slate-300 leading-relaxed">
                                            {app.businessDescription}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                            <div className="px-5 py-3.5 border-b border-white/[0.04] flex items-center gap-2">
                                <Film className="h-4 w-4 text-purple-400" />
                                <p className="text-sm font-black text-slate-100">Blogger ma'lumotlari</p>
                            </div>
                            <div className="p-5 space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4">
                                        <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider mb-1.5">Kontent mavzusi</p>
                                        <p className="text-lg font-black text-purple-400">{app.contentTheme || "—"}</p>
                                    </div>
                                    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4">
                                        <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider mb-1.5">Auditoriya hajmi</p>
                                        <div className="flex items-center gap-2">
                                            <Users className="h-5 w-5 text-purple-400" />
                                            <p className="text-lg font-black text-purple-400">{app.audienceSize || "—"}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Reason */}
                    {app.reason && (
                        <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                            <div className="px-5 py-3.5 border-b border-white/[0.04] flex items-center gap-2">
                                <MessageSquare className="h-4 w-4 text-slate-500" />
                                <p className="text-sm font-black text-slate-100">Ariza sababi</p>
                            </div>
                            <div className="p-5">
                                <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 text-[13px] text-slate-300 leading-relaxed italic">
                                    "{app.reason}"
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Action buttons */}
                    {app.status === "pending" ? (
                        <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-5">
                            <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider mb-3">Qaror qabul qilish</p>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => handleAction("rejected")}
                                    disabled={acting}
                                    className="flex-1 h-12 rounded-xl border border-red-500/40 text-red-400 hover:bg-red-500/10 font-black text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                                >
                                    {acting ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
                                    Rad etish
                                </button>
                                <button
                                    onClick={() => handleAction("approved")}
                                    disabled={acting}
                                    className="flex-1 h-12 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all disabled:opacity-50"
                                >
                                    {acting ? <Loader2 className="h-4 w-4 animate-spin" /> : <BadgeCheck className="h-4 w-4" />}
                                    Tasdiqlash
                                </button>
                            </div>
                        </div>
                    ) : null}

                    {/* Raw data (for admin transparency) */}
                    <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-white/[0.04] flex items-center gap-2">
                            <FileText className="h-4 w-4 text-slate-600" />
                            <p className="text-sm font-black text-slate-100">Texnik ma'lumotlar</p>
                        </div>
                        <div className="divide-y divide-white/[0.04]">
                            {[
                                { label: "Ariza ID", value: app.id },
                                { label: "Foydalanuvchi ID", value: app.userId },
                                { label: "Turi", value: app.type },
                                { label: "Holat", value: app.status },
                            ].map(row => (
                                <div key={row.label} className="flex items-center gap-3 px-5 py-2.5">
                                    <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider w-36 shrink-0">{row.label}</span>
                                    <span className="text-[12px] font-mono text-slate-400 truncate">{row.value}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
