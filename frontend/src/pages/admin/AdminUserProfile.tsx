import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import {
    User, Calendar, MapPin, ShoppingBag, MessageSquare, ArrowLeft, Loader2,
    Package, Send as SendIcon, Phone, Instagram, Facebook, Shield, Ban,
    CheckCircle2, Eye, Star, Tag, Clock, ChevronLeft, ChevronRight,
    Copy, ExternalLink, Activity, TrendingUp, Hash, Globe, AtSign,
    AlertTriangle, Verified
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { authApi } from "@/services/api/auth";
import { notificationService } from "@/services/api/notifications";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { SupabaseProfile, SupabaseProduct } from "@/types/api";

const ROLE_MAP: Record<string, { label: string; color: string; bg: string; border: string; accent: string }> = {
    user: { label: "Foydalanuvchi", color: "text-slate-400", bg: "bg-slate-500/10", border: "border-slate-500/20", accent: "bg-slate-500/60" },
    blogger: { label: "Blogger", color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20", accent: "bg-amber-500/60" },
    seller: { label: "Sotuvchi", color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20", accent: "bg-blue-500/60" },
    supervisor: { label: "Supervisor", color: "text-purple-400", bg: "bg-purple-500/10", border: "border-purple-500/20", accent: "bg-purple-500/60" },
    admin: { label: "Admin", color: "text-orange-400", bg: "bg-orange-500/10", border: "border-orange-500/20", accent: "bg-orange-500/60" },
    super_admin: { label: "Super Admin", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20", accent: "bg-red-500/60" },
};

const PRODUCTS_PER_PAGE = 6;
const PRODUCTS_PER_PAGE_DESKTOP = 8;

export default function AdminUserProfile() {
    const { id } = useParams();
    const [profile, setProfile] = useState<SupabaseProfile | null>(null);
    const [products, setProducts] = useState<SupabaseProduct[]>([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<"products" | "info" | "activity">("products");
    const [page, setPage] = useState(1);
    const [orderCount, setOrderCount] = useState(0);
    const [totalViews, setTotalViews] = useState(0);

    useEffect(() => {
        fetchUserData();
    }, [id]);

    const fetchUserData = async () => {
        setLoading(true);
        try {
            const [profileRes, productsRes] = await Promise.all([
                supabase.from('profiles').select('*').eq('id', id).single(),
                supabase.from('products').select('*').eq('seller_id', id).order('id', { ascending: false })
            ]);

            if (profileRes.error) throw profileRes.error;
            setProfile(profileRes.data);
            setProducts(productsRes.data || []);

            const views = (productsRes.data || []).reduce((a: number, p: SupabaseProduct) => a + (p.views || 0), 0);
            setTotalViews(views);

            const { count } = await supabase
                .from('orders')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', id);
            setOrderCount(count || 0);
        } catch (error) {
            const err = error as Error;
            toast.error("Ma'lumotlarni yuklashda xatolik: " + err.message);
        } finally {
            setLoading(false);
        }
    };

    const toggleBlock = async () => {
        if (!profile) return;
        try {
            await authApi.toggleBlock(profile.id, !profile.is_blocked);
            toast.success(profile.is_blocked ? "Foydalanuvchi blokdan chiqarildi" : "Foydalanuvchi bloklandi");
            fetchUserData();
        } catch (error) {
            const err = error as Error;
            toast.error("Xatolik: " + err.message);
        }
    };

    const handleSendMessage = async () => {
        if (!message.trim()) { toast.error("Xabar matnini kiriting"); return; }
        setIsSending(true);
        try {
            await notificationService.sendNotification({
                title: "Admin xabari",
                message: message.trim(),
                type: 'info',
                target: 'all',
                user_id: id,
            });
            toast.success("Xabar yuborildi");
            setMessage("");
            setDialogOpen(false);
        } catch (error) {
            const err = error as Error;
            toast.error("Xatolik: " + err.message);
        } finally {
            setIsSending(false);
        }
    };

    const copyId = () => {
        if (!id) return;
        navigator.clipboard.writeText(id);
        toast.success("ID nusxalandi");
    };

    const formatDate = (dateStr?: string) => {
        if (!dateStr) return "Noma'lum";
        const d = new Date(dateStr);
        return isNaN(d.getTime()) ? "Noma'lum" : d.toLocaleDateString('uz-UZ', { year: 'numeric', month: 'long', day: 'numeric' });
    };

    const daysSinceJoin = profile?.created_at
        ? Math.floor((Date.now() - new Date(profile.created_at).getTime()) / 86400000)
        : 0;

    if (loading) {
        return (
            <div className="h-[80vh] flex flex-col items-center justify-center gap-4">
                <Loader2 className="h-10 w-10 text-[#3C50E0] animate-spin" />
                <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Profil yuklanmoqda...</p>
            </div>
        );
    }

    if (!profile) return (
        <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
            <AlertTriangle className="h-12 w-12 text-slate-600" />
            <p className="text-slate-500 font-bold text-sm">Profil topilmadi</p>
            <Link to="/admin/users" className="text-[#3C50E0] text-sm font-bold hover:underline">Orqaga qaytish</Link>
        </div>
    );

    const role = ROLE_MAP[profile.role] || ROLE_MAP.user;
    const totalProductPages = Math.ceil(products.length / PRODUCTS_PER_PAGE);
    const totalProductPagesDesktop = Math.ceil(products.length / PRODUCTS_PER_PAGE_DESKTOP);
    const paginatedProducts = products.slice((page - 1) * PRODUCTS_PER_PAGE, page * PRODUCTS_PER_PAGE);
    const paginatedProductsDesktop = products.slice((page - 1) * PRODUCTS_PER_PAGE_DESKTOP, page * PRODUCTS_PER_PAGE_DESKTOP);

    const socialLinks = [
        profile.telegram && { icon: SendIcon, label: "Telegram", value: profile.telegram, href: `https://t.me/${profile.telegram.replace('@', '')}` },
        profile.instagram && { icon: Instagram, label: "Instagram", value: profile.instagram, href: `https://instagram.com/${profile.instagram}` },
        profile.facebook && { icon: Facebook, label: "Facebook", value: profile.facebook, href: profile.facebook.startsWith('http') ? profile.facebook : `https://facebook.com/${profile.facebook}` },
        profile.youtube && { icon: Globe, label: "YouTube", value: profile.youtube, href: profile.youtube.startsWith('http') ? profile.youtube : `https://youtube.com/${profile.youtube}` },
    ].filter(Boolean) as { icon: typeof SendIcon; label: string; value: string; href: string }[];

    const infoRows = [
        { icon: Hash, label: "User ID", value: id?.slice(0, 8) + "...", full: id },
        { icon: AtSign, label: "Username", value: profile.username ? `@${profile.username}` : "—" },
        { icon: Phone, label: "Telefon", value: profile.phone || "—" },
        { icon: MapPin, label: "Manzil", value: profile.address || "—" },
        { icon: Calendar, label: "Ro'yxatdan o'tgan", value: formatDate(profile.created_at) },
        { icon: Clock, label: "Platformadagi kunlar", value: `${daysSinceJoin} kun` },
        { icon: Shield, label: "Rol", value: role.label },
        { icon: Activity, label: "Holat", value: profile.is_blocked ? "Bloklangan" : "Aktiv" },
        { icon: Verified, label: "Professional", value: profile.is_professional ? "Ha" : "Yo'q" },
    ];

    /* ─────────────── MOBILE VIEW (unchanged) ─────────────── */
    const mobileView = (
        <div className="lg:hidden space-y-4 pb-6">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Link to="/admin/users">
                    <button className="h-10 w-10 rounded-full bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-slate-400">
                        <ArrowLeft className="h-5 w-5" />
                    </button>
                </Link>
                <h2 className="text-xl font-black text-slate-100 tracking-tight">Foydalanuvchi Profili</h2>
            </div>

            {/* Profile Card */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="h-28 bg-gradient-to-r from-[#3C50E0] to-[#80CAEE]" />
                <div className="px-5 pb-5 text-center">
                    <div className="relative -mt-14 mb-3 inline-block">
                        <div className="h-28 w-28 rounded-full border-4 border-[#0e1829] overflow-hidden bg-[#070d1a]">
                            {profile.avatar_url ? (
                                <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
                            ) : (
                                <User className="h-14 w-14 text-slate-700 m-auto mt-5" />
                            )}
                        </div>
                    </div>
                    <h3 className="text-lg font-black text-slate-100 leading-none mb-1">{profile.full_name || "Nomsiz"}</h3>
                    <span className={cn("text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border mt-2 inline-block", role.color, role.bg, role.border)}>
                        {role.label}
                    </span>
                    <div className="mt-3">
                        <span className={cn(
                            "text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border",
                            profile.is_blocked ? "text-red-400 bg-red-500/10 border-red-500/20" : "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                        )}>
                            {profile.is_blocked ? "Bloklangan" : "Aktiv"}
                        </span>
                    </div>

                    <div className="grid grid-cols-3 gap-3 mt-5 py-4 border-y border-white/[0.06]">
                        <div className="text-center">
                            <p className="text-lg font-black text-slate-100">{products.length}</p>
                            <p className="text-[9px] font-bold text-slate-600 uppercase">Mahsulot</p>
                        </div>
                        <div className="text-center">
                            <p className="text-lg font-black text-slate-100">{orderCount}</p>
                            <p className="text-[9px] font-bold text-slate-600 uppercase">Buyurtma</p>
                        </div>
                        <div className="text-center">
                            <p className="text-lg font-black text-slate-100">{totalViews}</p>
                            <p className="text-[9px] font-bold text-slate-600 uppercase">Ko'rishlar</p>
                        </div>
                    </div>

                    <div className="mt-4 space-y-3 text-left">
                        {profile.username && (
                            <div className="flex items-center gap-3 text-slate-400">
                                <User className="h-4 w-4 shrink-0" />
                                <span className="text-sm font-bold">@{profile.username}</span>
                            </div>
                        )}
                        {profile.phone && (
                            <div className="flex items-center gap-3 text-slate-400">
                                <Phone className="h-4 w-4 shrink-0" />
                                <span className="text-sm font-bold">{profile.phone}</span>
                            </div>
                        )}
                        <div className="flex items-center gap-3 text-slate-400">
                            <Calendar className="h-4 w-4 shrink-0" />
                            <span className="text-sm font-bold">Qo'shilgan: {formatDate(profile.created_at)}</span>
                        </div>
                        {profile.address && (
                            <div className="flex items-center gap-3 text-slate-400">
                                <MapPin className="h-4 w-4 shrink-0" />
                                <span className="text-sm font-bold">{profile.address}</span>
                            </div>
                        )}
                    </div>

                    {profile.bio && (
                        <div className="mt-4 p-3.5 bg-[#070d1a] rounded-xl text-left border border-white/[0.06]">
                            <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider mb-1.5">Bio</p>
                            <p className="text-sm text-slate-400 leading-relaxed">{profile.bio}</p>
                        </div>
                    )}

                    {socialLinks.length > 0 && (
                        <div className="mt-4 flex justify-center gap-3">
                            {socialLinks.map(s => (
                                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className="h-10 w-10 rounded-xl bg-[#070d1a] border border-white/[0.06] flex items-center justify-center text-slate-500 hover:text-[#3C50E0] transition-colors">
                                    <s.icon className="h-4 w-4" />
                                </a>
                            ))}
                        </div>
                    )}

                    <div className="mt-5 flex gap-2.5">
                        <button onClick={toggleBlock} className={cn(
                            "flex-1 h-11 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-2 border transition-all",
                            profile.is_blocked
                                ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20 hover:bg-emerald-500/20"
                                : "text-red-400 bg-red-500/10 border-red-500/20 hover:bg-red-500/20"
                        )}>
                            {profile.is_blocked ? <CheckCircle2 className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                            {profile.is_blocked ? "Blokdan yechish" : "Bloklash"}
                        </button>
                        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                            <DialogTrigger asChild>
                                <button className="flex-1 h-11 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-2 border bg-[#3C50E0]/10 text-[#3C50E0] border-[#3C50E0]/20 hover:bg-[#3C50E0]/20 transition-all">
                                    <MessageSquare className="h-4 w-4" />
                                    Xabar
                                </button>
                            </DialogTrigger>
                            <DialogContent className="bg-[#0e1829] border-white/[0.08]">
                                <DialogHeader>
                                    <DialogTitle className="text-slate-100">Foydalanuvchiga xabar yuborish</DialogTitle>
                                </DialogHeader>
                                <div className="py-3">
                                    <Textarea
                                        placeholder="Xabar matnini kiriting..."
                                        value={message}
                                        onChange={(e) => setMessage(e.target.value)}
                                        className="min-h-[120px] bg-[#070d1a] border-white/[0.08] text-slate-200"
                                    />
                                </div>
                                <DialogFooter>
                                    <button onClick={() => setDialogOpen(false)} className="px-4 py-2 rounded-lg text-sm text-slate-400 hover:text-slate-200">Bekor</button>
                                    <button onClick={handleSendMessage} disabled={isSending} className="px-4 py-2 rounded-lg text-sm font-bold bg-[#3C50E0] text-white disabled:opacity-50 flex items-center gap-2">
                                        {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendIcon className="h-4 w-4" />}
                                        Yuborish
                                    </button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </div>
                </div>
            </div>

            {/* Products */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <ShoppingBag className="h-4 w-4 text-[#3C50E0]" />
                        <p className="text-sm font-black text-slate-100">Mahsulotlar</p>
                    </div>
                    <span className="text-[10px] font-black text-[#3C50E0] bg-[#3C50E0]/10 px-2 py-0.5 rounded-full">{products.length}</span>
                </div>
                {products.length === 0 ? (
                    <div className="py-16 text-center">
                        <Package className="h-10 w-10 mx-auto text-slate-700 mb-2" />
                        <p className="text-slate-600 font-bold text-sm">Mahsulotlar mavjud emas</p>
                    </div>
                ) : (
                    <div className="divide-y divide-white/[0.04]">
                        {paginatedProducts.map(p => (
                            <Link key={p.id} to={`/product/${p.id}`} className="flex items-center gap-3.5 px-4 py-3 hover:bg-white/[0.02] transition-colors">
                                <div className="h-11 w-11 rounded-xl bg-[#070d1a] border border-white/[0.06] flex items-center justify-center shrink-0">
                                    <ShoppingBag className="h-5 w-5 text-slate-700" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-[13px] font-black text-slate-200 truncate">{p.title}</p>
                                    <p className="text-[11px] text-[#3C50E0] font-bold">{p.price?.toLocaleString()} {p.currency}</p>
                                </div>
                                <div className="text-right shrink-0">
                                    <span className={cn(
                                        "text-[9px] font-black uppercase px-1.5 py-0.5 rounded border",
                                        p.in_stock ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" : "text-red-400 bg-red-500/10 border-red-500/20"
                                    )}>
                                        {p.in_stock ? "Aktiv" : "Tugagan"}
                                    </span>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
                {totalProductPages > 1 && (
                    <div className="px-4 py-3 border-t border-white/[0.04] flex items-center justify-between">
                        <span className="text-[10px] text-slate-600 font-bold">{page} / {totalProductPages}</span>
                        <div className="flex gap-1.5">
                            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="h-8 w-8 rounded-lg border border-white/[0.06] flex items-center justify-center text-slate-500 disabled:opacity-30">
                                <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button onClick={() => setPage(p => Math.min(totalProductPages, p + 1))} disabled={page === totalProductPages} className="h-8 w-8 rounded-lg border border-white/[0.06] flex items-center justify-center text-slate-500 disabled:opacity-30">
                                <ChevronRight className="h-4 w-4" />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );

    /* ─────────────── DESKTOP VIEW ─────────────── */
    const desktopView = (
        <div className="hidden lg:block space-y-5 pb-8">

            {/* ── Top Bar ── */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Link to="/admin/users" className="h-10 w-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-slate-500 hover:text-slate-300 hover:bg-white/[0.06] transition-all">
                        <ArrowLeft className="h-4 w-4" />
                    </Link>
                    <div>
                        <div className="flex items-center gap-2 text-[10px] text-slate-600 font-bold uppercase tracking-wider">
                            <Link to="/admin/users" className="hover:text-slate-400">Foydalanuvchilar</Link>
                            <ChevronRight className="h-3 w-3" />
                            <span className="text-slate-400">{profile.full_name || "Profil"}</span>
                        </div>
                        <h1 className="text-xl font-black text-slate-100 tracking-tight mt-0.5">Foydalanuvchi Profili</h1>
                    </div>
                </div>
                <div className="flex items-center gap-2.5">
                    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                        <DialogTrigger asChild>
                            <button className="h-10 px-5 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-2 border bg-[#3C50E0]/10 text-[#3C50E0] border-[#3C50E0]/20 hover:bg-[#3C50E0]/20 transition-all">
                                <MessageSquare className="h-4 w-4" />
                                Xabar yuborish
                            </button>
                        </DialogTrigger>
                        <DialogContent className="bg-[#0e1829] border-white/[0.08]">
                            <DialogHeader>
                                <DialogTitle className="text-slate-100">Foydalanuvchiga xabar yuborish</DialogTitle>
                            </DialogHeader>
                            <div className="py-3">
                                <Textarea
                                    placeholder="Xabar matnini kiriting..."
                                    value={message}
                                    onChange={(e) => setMessage(e.target.value)}
                                    className="min-h-[120px] bg-[#070d1a] border-white/[0.08] text-slate-200"
                                />
                            </div>
                            <DialogFooter>
                                <button onClick={() => setDialogOpen(false)} className="px-4 py-2 rounded-lg text-sm text-slate-400 hover:text-slate-200">Bekor</button>
                                <button onClick={handleSendMessage} disabled={isSending} className="px-4 py-2 rounded-lg text-sm font-bold bg-[#3C50E0] text-white disabled:opacity-50 flex items-center gap-2">
                                    {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendIcon className="h-4 w-4" />}
                                    Yuborish
                                </button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                    <button onClick={toggleBlock} className={cn(
                        "h-10 px-5 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-2 border transition-all",
                        profile.is_blocked
                            ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20 hover:bg-emerald-500/20"
                            : "text-red-400 bg-red-500/10 border-red-500/20 hover:bg-red-500/20"
                    )}>
                        {profile.is_blocked ? <CheckCircle2 className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                        {profile.is_blocked ? "Blokdan yechish" : "Bloklash"}
                    </button>
                </div>
            </div>

            {/* ── Profile Hero Card ── */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden relative">
                {/* Role accent bar */}
                <div className={cn("absolute left-0 top-0 bottom-0 w-[3px] rounded-l-2xl", role.accent)} />

                <div className="pl-9 pr-6 py-5 flex items-center gap-5">
                    {/* Avatar */}
                    <div className="h-[60px] w-[60px] rounded-full border border-white/[0.08] overflow-hidden bg-[#070d1a] shrink-0">
                        {profile.avatar_url ? (
                            <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                            <div className="h-full w-full flex items-center justify-center">
                                <User className="h-7 w-7 text-slate-700" />
                            </div>
                        )}
                    </div>

                    {/* Name & meta */}
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
                            <h2 className="text-xl font-black text-slate-100 tracking-tight leading-none">{profile.full_name || "Nomsiz foydalanuvchi"}</h2>
                            <span className={cn("text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded border leading-none", role.color, role.bg, role.border)}>
                                {role.label}
                            </span>
                            <span className={cn(
                                "text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded border leading-none",
                                profile.is_blocked ? "text-red-400 bg-red-500/10 border-red-500/20" : "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                            )}>
                                {profile.is_blocked ? "Bloklangan" : "Aktiv"}
                            </span>
                            {profile.is_professional && (
                                <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded border leading-none text-cyan-400 bg-cyan-500/10 border-cyan-500/20">
                                    Pro
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-4 text-slate-500 text-[11px] font-bold flex-wrap">
                            {profile.username && <span className="flex items-center gap-1"><AtSign className="h-3 w-3" />{profile.username}</span>}
                            {profile.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{profile.phone}</span>}
                            <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{formatDate(profile.created_at)}</span>
                            {profile.address && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{profile.address}</span>}
                        </div>
                    </div>

                    {/* Copy ID */}
                    <button onClick={copyId} className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-slate-600 hover:text-slate-400 bg-white/[0.03] hover:bg-white/[0.06] px-3 py-1.5 rounded-lg border border-white/[0.06] transition-all shrink-0">
                        <Copy className="h-3 w-3" />
                        {id?.slice(0, 8)}...
                    </button>
                </div>
            </div>

            {/* ── Stats Row ── */}
            <div className="grid grid-cols-5 gap-3">
                {[
                    { icon: Package, label: "Jami mahsulotlar", value: products.length, color: "text-blue-400", bg: "bg-blue-500/10" },
                    { icon: ShoppingBag, label: "Buyurtmalar", value: orderCount, color: "text-emerald-400", bg: "bg-emerald-500/10" },
                    { icon: Eye, label: "Jami ko'rishlar", value: totalViews, color: "text-purple-400", bg: "bg-purple-500/10" },
                    { icon: TrendingUp, label: "O'rtacha narx", value: products.length > 0 ? Math.round(products.reduce((a, p) => a + p.price, 0) / products.length).toLocaleString() : "0", color: "text-amber-400", bg: "bg-amber-500/10" },
                    { icon: Clock, label: "Platformada", value: `${daysSinceJoin} kun`, color: "text-cyan-400", bg: "bg-cyan-500/10" },
                ].map(s => (
                    <div key={s.label} className="bg-[#0e1829] rounded-xl border border-white/[0.08] px-4 py-4">
                        <div className="flex items-center gap-2.5 mb-2">
                            <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center", s.bg)}>
                                <s.icon className={cn("h-4 w-4", s.color)} />
                            </div>
                            <span className="text-[10px] font-black text-slate-600 uppercase tracking-wider">{s.label}</span>
                        </div>
                        <p className="text-xl font-black text-slate-100">{s.value}</p>
                    </div>
                ))}
            </div>

            {/* ── Main Content Grid ── */}
            <div className="grid grid-cols-3 gap-5">

                {/* ── Left: Details ── */}
                <div className="col-span-1 space-y-4">

                    {/* Info Card */}
                    <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-white/[0.04]">
                            <p className="text-sm font-black text-slate-100">Asosiy ma'lumotlar</p>
                        </div>
                        <div className="divide-y divide-white/[0.04]">
                            {infoRows.map(row => (
                                <div key={row.label} className="flex items-center gap-3 px-5 py-3">
                                    <row.icon className="h-4 w-4 text-slate-600 shrink-0" />
                                    <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider w-28 shrink-0">{row.label}</span>
                                    <span className="text-[13px] font-bold text-slate-300 truncate flex-1">{row.value}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Bio */}
                    {profile.bio && (
                        <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                            <div className="px-5 py-3.5 border-b border-white/[0.04]">
                                <p className="text-sm font-black text-slate-100">Bio</p>
                            </div>
                            <div className="p-5">
                                <p className="text-[13px] text-slate-400 leading-relaxed">{profile.bio}</p>
                            </div>
                        </div>
                    )}

                    {/* Social */}
                    {socialLinks.length > 0 && (
                        <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                            <div className="px-5 py-3.5 border-b border-white/[0.04]">
                                <p className="text-sm font-black text-slate-100">Ijtimoiy tarmoqlar</p>
                            </div>
                            <div className="divide-y divide-white/[0.04]">
                                {socialLinks.map(s => (
                                    <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-5 py-3 hover:bg-white/[0.02] transition-colors group">
                                        <div className="h-8 w-8 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center">
                                            <s.icon className="h-4 w-4 text-slate-500" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">{s.label}</p>
                                            <p className="text-[13px] font-bold text-slate-300 truncate">{s.value}</p>
                                        </div>
                                        <ExternalLink className="h-3.5 w-3.5 text-slate-700 group-hover:text-slate-500 transition-colors" />
                                    </a>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* ── Right: Tabs Content ── */}
                <div className="col-span-2 space-y-4">

                    {/* Tab Buttons */}
                    <div className="bg-[#0e1829] rounded-xl border border-white/[0.08] px-2 py-1.5 flex gap-1">
                        {([
                            { key: "products", label: "Mahsulotlar", icon: Package, count: products.length },
                            { key: "info", label: "Batafsil", icon: User, count: null },
                            { key: "activity", label: "Faollik", icon: Activity, count: null },
                        ] as const).map(tab => (
                            <button
                                key={tab.key}
                                onClick={() => { setActiveTab(tab.key); setPage(1); }}
                                className={cn(
                                    "flex-1 h-9 rounded-lg text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all",
                                    activeTab === tab.key
                                        ? "bg-[#3C50E0] text-white shadow-lg shadow-[#3C50E0]/20"
                                        : "text-slate-500 hover:text-slate-300 hover:bg-white/[0.04]"
                                )}
                            >
                                <tab.icon className="h-3.5 w-3.5" />
                                {tab.label}
                                {tab.count !== null && (
                                    <span className={cn(
                                        "text-[9px] px-1.5 py-0.5 rounded-full",
                                        activeTab === tab.key ? "bg-white/20" : "bg-white/[0.06]"
                                    )}>{tab.count}</span>
                                )}
                            </button>
                        ))}
                    </div>

                    {/* Products Tab */}
                    {activeTab === "products" && (
                        <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                            {products.length === 0 ? (
                                <div className="py-24 text-center">
                                    <Package className="h-12 w-12 mx-auto text-slate-700 mb-3" />
                                    <p className="text-slate-500 font-bold text-sm">Hech qanday mahsulot topilmadi</p>
                                    <p className="text-slate-600 text-[11px] mt-1">Bu foydalanuvchi hali mahsulot joylashtirmagan</p>
                                </div>
                            ) : (
                                <>
                                    <table className="w-full">
                                        <thead>
                                            <tr className="border-b border-white/[0.06]">
                                                <th className="text-left text-[10px] font-black text-slate-600 uppercase tracking-wider px-5 py-3">Mahsulot</th>
                                                <th className="text-left text-[10px] font-black text-slate-600 uppercase tracking-wider px-5 py-3">Kategoriya</th>
                                                <th className="text-right text-[10px] font-black text-slate-600 uppercase tracking-wider px-5 py-3">Narx</th>
                                                <th className="text-center text-[10px] font-black text-slate-600 uppercase tracking-wider px-5 py-3">Ko'rishlar</th>
                                                <th className="text-center text-[10px] font-black text-slate-600 uppercase tracking-wider px-5 py-3">Reyting</th>
                                                <th className="text-center text-[10px] font-black text-slate-600 uppercase tracking-wider px-5 py-3">Holat</th>
                                                <th className="text-center text-[10px] font-black text-slate-600 uppercase tracking-wider px-5 py-3">Sana</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-white/[0.04]">
                                            {paginatedProductsDesktop.map(p => (
                                                <tr key={p.id} className="hover:bg-white/[0.02] transition-colors">
                                                    <td className="px-5 py-3.5">
                                                        <Link to={`/product/${p.id}`} className="flex items-center gap-3 group">
                                                            <div className="h-9 w-9 rounded-lg bg-[#070d1a] border border-white/[0.06] flex items-center justify-center shrink-0">
                                                                <ShoppingBag className="h-4 w-4 text-slate-700" />
                                                            </div>
                                                            <span className="text-[13px] font-bold text-slate-200 truncate max-w-[180px] group-hover:text-[#3C50E0] transition-colors">{p.title}</span>
                                                        </Link>
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
                                                            <Tag className="h-3 w-3" />{p.category || "—"}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right">
                                                        <span className="text-[13px] font-black text-slate-200">{p.price?.toLocaleString()}</span>
                                                        <span className="text-[10px] text-slate-600 ml-1">{p.currency}</span>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-center">
                                                        <span className="text-[12px] font-bold text-slate-400 flex items-center justify-center gap-1">
                                                            <Eye className="h-3 w-3 text-slate-600" />{p.views || 0}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-center">
                                                        <span className="text-[12px] font-bold text-slate-400 flex items-center justify-center gap-1">
                                                            <Star className="h-3 w-3 text-amber-500" />{p.rating?.toFixed(1) || "—"}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-center">
                                                        <span className={cn(
                                                            "text-[9px] font-black uppercase px-2 py-0.5 rounded-md border",
                                                            p.in_stock ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" : "text-red-400 bg-red-500/10 border-red-500/20"
                                                        )}>
                                                            {p.in_stock ? "Sotuvda" : "Tugagan"}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-center">
                                                        <span className="text-[11px] text-slate-600 font-bold">
                                                            {new Date(p.created_at).toLocaleDateString('uz-UZ', { day: '2-digit', month: 'short' })}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>

                                    {/* Desktop Pagination */}
                                    {totalProductPagesDesktop > 1 && (
                                        <div className="px-5 py-3.5 border-t border-white/[0.06] flex items-center justify-between">
                                            <p className="text-[11px] text-slate-600 font-bold">
                                                {(page - 1) * PRODUCTS_PER_PAGE_DESKTOP + 1}–{Math.min(page * PRODUCTS_PER_PAGE_DESKTOP, products.length)} / {products.length} ta mahsulot
                                            </p>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    onClick={() => setPage(1)}
                                                    disabled={page === 1}
                                                    className="h-8 px-2.5 rounded-lg border border-white/[0.06] text-[11px] font-bold text-slate-500 disabled:opacity-30 hover:bg-white/[0.04] transition-colors"
                                                >
                                                    Birinchi
                                                </button>
                                                <button
                                                    onClick={() => setPage(p => Math.max(1, p - 1))}
                                                    disabled={page === 1}
                                                    className="h-8 w-8 rounded-lg border border-white/[0.06] flex items-center justify-center text-slate-500 disabled:opacity-30 hover:bg-white/[0.04] transition-colors"
                                                >
                                                    <ChevronLeft className="h-4 w-4" />
                                                </button>
                                                {Array.from({ length: totalProductPagesDesktop }, (_, i) => i + 1)
                                                    .filter(n => n === 1 || n === totalProductPagesDesktop || Math.abs(n - page) <= 1)
                                                    .map((n, i, arr) => {
                                                        const prev = arr[i - 1];
                                                        const showEllipsis = prev !== undefined && n - prev > 1;
                                                        return (
                                                            <span key={n} className="contents">
                                                                {showEllipsis && <span className="text-slate-700 px-1">...</span>}
                                                                <button
                                                                    onClick={() => setPage(n)}
                                                                    className={cn(
                                                                        "h-8 w-8 rounded-lg text-[12px] font-black flex items-center justify-center transition-all",
                                                                        page === n
                                                                            ? "bg-[#3C50E0] text-white shadow-lg shadow-[#3C50E0]/20"
                                                                            : "border border-white/[0.06] text-slate-500 hover:bg-white/[0.04]"
                                                                    )}
                                                                >
                                                                    {n}
                                                                </button>
                                                            </span>
                                                        );
                                                    })}
                                                <button
                                                    onClick={() => setPage(p => Math.min(totalProductPagesDesktop, p + 1))}
                                                    disabled={page === totalProductPagesDesktop}
                                                    className="h-8 w-8 rounded-lg border border-white/[0.06] flex items-center justify-center text-slate-500 disabled:opacity-30 hover:bg-white/[0.04] transition-colors"
                                                >
                                                    <ChevronRight className="h-4 w-4" />
                                                </button>
                                                <button
                                                    onClick={() => setPage(totalProductPagesDesktop)}
                                                    disabled={page === totalProductPagesDesktop}
                                                    className="h-8 px-2.5 rounded-lg border border-white/[0.06] text-[11px] font-bold text-slate-500 disabled:opacity-30 hover:bg-white/[0.04] transition-colors"
                                                >
                                                    Oxirgi
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    )}

                    {/* Info Tab */}
                    {activeTab === "info" && (
                        <div className="space-y-4">
                            {/* Account Info */}
                            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                                <div className="px-5 py-3.5 border-b border-white/[0.04]">
                                    <p className="text-sm font-black text-slate-100">Hisob ma'lumotlari</p>
                                </div>
                                <div className="p-5 grid grid-cols-2 gap-4">
                                    {[
                                        { label: "To'liq ism", value: profile.full_name || "—" },
                                        { label: "Foydalanuvchi nomi", value: profile.username ? `@${profile.username}` : "—" },
                                        { label: "Telefon raqam", value: profile.phone || "—" },
                                        { label: "Manzil", value: profile.address || "—" },
                                        { label: "Rol", value: role.label },
                                        { label: "Professional", value: profile.is_professional ? "Tasdiqlangan" : "Oddiy" },
                                        { label: "Ro'yxatdan o'tgan", value: formatDate(profile.created_at) },
                                        { label: "Oxirgi yangilanish", value: formatDate(profile.updated_at) },
                                        { label: "User ID", value: id || "—" },
                                        { label: "Holat", value: profile.is_blocked ? "Bloklangan" : "Aktiv" },
                                    ].map(item => (
                                        <div key={item.label} className="p-3.5 rounded-xl bg-[#070d1a] border border-white/[0.06]">
                                            <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider mb-1">{item.label}</p>
                                            <p className="text-[13px] font-bold text-slate-300 truncate">{item.value}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Bio + Social */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                                    <div className="px-5 py-3.5 border-b border-white/[0.04]">
                                        <p className="text-sm font-black text-slate-100">Bio</p>
                                    </div>
                                    <div className="p-5">
                                        <p className="text-[13px] text-slate-400 leading-relaxed">{profile.bio || "Bio kiritilmagan"}</p>
                                    </div>
                                </div>
                                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                                    <div className="px-5 py-3.5 border-b border-white/[0.04]">
                                        <p className="text-sm font-black text-slate-100">Ijtimoiy tarmoqlar</p>
                                    </div>
                                    <div className="p-5">
                                        {socialLinks.length > 0 ? (
                                            <div className="space-y-3">
                                                {socialLinks.map(s => (
                                                    <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-2.5 rounded-xl bg-[#070d1a] border border-white/[0.06] hover:border-white/[0.12] transition-all group">
                                                        <s.icon className="h-4 w-4 text-slate-500 group-hover:text-[#3C50E0]" />
                                                        <span className="text-[12px] font-bold text-slate-400 flex-1 truncate">{s.value}</span>
                                                        <ExternalLink className="h-3 w-3 text-slate-700" />
                                                    </a>
                                                ))}
                                            </div>
                                        ) : (
                                            <p className="text-[13px] text-slate-600">Ijtimoiy tarmoqlar bog'lanmagan</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Activity Tab */}
                    {activeTab === "activity" && (
                        <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                            <div className="px-5 py-3.5 border-b border-white/[0.04]">
                                <p className="text-sm font-black text-slate-100">Faollik xulosasi</p>
                            </div>
                            <div className="p-5 grid grid-cols-2 gap-4">
                                {[
                                    { label: "Jami mahsulotlar", value: products.length, icon: Package, color: "text-blue-400", bg: "bg-blue-500/10" },
                                    { label: "Faol mahsulotlar", value: products.filter(p => p.in_stock).length, icon: CheckCircle2, color: "text-emerald-400", bg: "bg-emerald-500/10" },
                                    { label: "Tugagan mahsulotlar", value: products.filter(p => !p.in_stock).length, icon: AlertTriangle, color: "text-red-400", bg: "bg-red-500/10" },
                                    { label: "Jami ko'rishlar", value: totalViews, icon: Eye, color: "text-purple-400", bg: "bg-purple-500/10" },
                                    { label: "Jami buyurtmalar", value: orderCount, icon: ShoppingBag, color: "text-amber-400", bg: "bg-amber-500/10" },
                                    { label: "O'rtacha reyting", value: (() => { const rated = products.filter(p => p.rating); return rated.length > 0 ? (rated.reduce((a, p) => a + (p.rating || 0), 0) / rated.length).toFixed(1) : "—" })(), icon: Star, color: "text-yellow-400", bg: "bg-yellow-500/10" },
                                    { label: "O'rtacha narx", value: products.length > 0 ? Math.round(products.reduce((a, p) => a + p.price, 0) / products.length).toLocaleString() + " UZS" : "—", icon: TrendingUp, color: "text-cyan-400", bg: "bg-cyan-500/10" },
                                    { label: "Platformadagi kunlar", value: daysSinceJoin, icon: Clock, color: "text-indigo-400", bg: "bg-indigo-500/10" },
                                ].map(item => (
                                    <div key={item.label} className="flex items-center gap-3.5 p-4 rounded-xl bg-[#070d1a] border border-white/[0.06]">
                                        <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center shrink-0", item.bg)}>
                                            <item.icon className={cn("h-5 w-5", item.color)} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider">{item.label}</p>
                                            <p className="text-lg font-black text-slate-200">{item.value}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Product categories breakdown */}
                            {products.length > 0 && (
                                <div className="px-5 pb-5">
                                    <p className="text-[10px] font-black text-slate-600 uppercase tracking-wider mb-3">Kategoriyalar bo'yicha</p>
                                    <div className="flex flex-wrap gap-2">
                                        {Object.entries(
                                            products.reduce((acc: Record<string, number>, p) => {
                                                const cat = p.category || "Boshqa";
                                                acc[cat] = (acc[cat] || 0) + 1;
                                                return acc;
                                            }, {})
                                        ).map(([cat, count]) => (
                                            <div key={cat} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#070d1a] border border-white/[0.06]">
                                                <Tag className="h-3 w-3 text-slate-600" />
                                                <span className="text-[11px] font-bold text-slate-400">{cat}</span>
                                                <span className="text-[10px] font-black text-[#3C50E0] bg-[#3C50E0]/10 px-1.5 py-0.5 rounded-full">{count}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );

    return (
        <>
            {mobileView}
            {desktopView}
        </>
    );
}
