import { useState, useEffect } from "react";
import { badgesService } from "@/services/api/badges";
import { Badge as BadgeType } from "@/types/marketing";
import { supabase } from "@/lib/supabase";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
    Trophy, Plus, Edit2, Users, RefreshCw, Star, ShoppingCart,
    MessageSquare, Zap, Award, Shield, Crown, Flame, Target,
    BookOpen, Heart, Gem, Rocket, TrendingUp, Package,
    Clock, CheckCircle, X
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// ── Professional icon system (no emojis) ────────────────────────────────────
const BADGE_ICONS = {
    trophy:       { Icon: Trophy,       label: "Kubog" },
    star:         { Icon: Star,         label: "Yulduz" },
    crown:        { Icon: Crown,        label: "Toj" },
    shield:       { Icon: Shield,       label: "Qalqon" },
    gem:          { Icon: Gem,          label: "Olmos" },
    flame:        { Icon: Flame,        label: "Olov" },
    rocket:       { Icon: Rocket,       label: "Raketa" },
    target:       { Icon: Target,       label: "Nishon" },
    award:        { Icon: Award,        label: "Mukofot" },
    zap:          { Icon: Zap,          label: "Chaqmoq" },
    heart:        { Icon: Heart,        label: "Yurak" },
    trending_up:  { Icon: TrendingUp,   label: "O'sish" },
    cart:         { Icon: ShoppingCart, label: "Savat" },
    package:      { Icon: Package,      label: "Paket" },
    message:      { Icon: MessageSquare,label: "Sharh" },
    book:         { Icon: BookOpen,     label: "Kitob" },
    clock:        { Icon: Clock,        label: "Vaqt" },
    users:        { Icon: Users,        label: "Foydalanuvchi" },
} as const;
type IconKey = keyof typeof BADGE_ICONS;

function BadgeIcon({ iconKey, color, size = "md" }: { iconKey: string; color: string; size?: "sm" | "md" | "lg" }) {
    const entry = BADGE_ICONS[iconKey as IconKey] ?? BADGE_ICONS.trophy;
    const { Icon } = entry;
    const sz = size === "sm" ? "h-9 w-9" : size === "lg" ? "h-14 w-14" : "h-11 w-11";
    const iconSz = size === "sm" ? "h-4 w-4" : size === "lg" ? "h-7 w-7" : "h-5 w-5";
    return (
        <div className={cn("rounded-xl flex items-center justify-center shrink-0", sz)}
            style={{ backgroundColor: color + "22", border: `1.5px solid ${color}55` }}>
            <Icon className={iconSz} style={{ color }} strokeWidth={2} />
        </div>
    );
}

const CRITERIA_TYPES = [
    { value: "order_count",    label: "Buyurtmalar soni",  Icon: ShoppingCart },
    { value: "review_count",   label: "Sharhlar soni",     Icon: MessageSquare },
    { value: "account_age_days", label: "Hisob yoshi (kun)", Icon: Clock },
    { value: "sales_count",    label: "Sotuvlar soni",     Icon: Zap },
    { value: "manual",         label: "Qo'lda berish",     Icon: Award },
];

const DEFAULT_COLORS = [
    "#F59E0B", "#10B981", "#3B82F6", "#8B5CF6",
    "#EF4444", "#06B6D4", "#EC4899", "#64748B",
];

const STAT_CARDS = (badges: BadgeType[], stats: any[]) => [
    { label: "Jami nishonlar", value: badges.length, Icon: Trophy, color: "#F59E0B" },
    { label: "Faol",           value: badges.filter(b => b.is_active).length, Icon: CheckCircle, color: "#10B981" },
    { label: "Berilgan",       value: stats.reduce((s, x) => s + x.count, 0), Icon: Users, color: "#3B82F6" },
    { label: "Avtomatik",      value: badges.filter(b => b.criteria?.type !== "manual").length, Icon: Zap, color: "#8B5CF6" },
];

const EMPTY_FORM = {
    name: "", name_uz: "", description: "", description_uz: "",
    icon_url: "trophy", color: "#F59E0B",
    criteria_type: "manual", criteria_value: "",
};

export default function BadgesAdmin() {
    const [badges, setBadges] = useState<BadgeType[]>([]);
    const [stats, setStats] = useState<{ badge_id: string; count: number }[]>([]);
    const [loading, setLoading] = useState(true);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingBadge, setEditingBadge] = useState<BadgeType | null>(null);
    const [saving, setSaving] = useState(false);
    const [formData, setFormData] = useState({ ...EMPTY_FORM });

    useEffect(() => { loadData(); }, []);

    async function loadData() {
        setLoading(true);
        try {
            const [b, s] = await Promise.all([badgesService.getAllBadges(), badgesService.getBadgeStats()]);
            setBadges(b);
            setStats(s);
        } catch { toast.error("Xatolik yuz berdi"); }
        finally { setLoading(false); }
    }

    function openCreate() { setFormData({ ...EMPTY_FORM }); setEditingBadge(null); setDialogOpen(true); }
    function openEdit(badge: BadgeType) {
        setEditingBadge(badge);
        setFormData({
            name: badge.name, name_uz: badge.name_uz || "",
            description: badge.description || "", description_uz: badge.description_uz || "",
            icon_url: badge.icon_url || "trophy", color: badge.color,
            criteria_type: badge.criteria?.type || "manual",
            criteria_value: badge.criteria?.value?.toString() || "",
        });
        setDialogOpen(true);
    }
    function closeDialog() { setDialogOpen(false); setEditingBadge(null); }

    async function handleSave() {
        if (!formData.name) { toast.error("Nom kiritish shart"); return; }
        setSaving(true);
        try {
            // Only send columns that exist in the badges table.
            // name_uz / description_uz may not exist in DB — only include if non-empty.
            // criteria: send null (not undefined) to explicitly clear it.
            const payload: Record<string, any> = {
                name: formData.name,
                icon_url: formData.icon_url,
                color: formData.color,
                criteria: formData.criteria_type === "manual"
                    ? null
                    : { type: formData.criteria_type, value: parseInt(formData.criteria_value) || null },
            };
            if (formData.description)    payload.description    = formData.description;
            if (formData.name_uz)        payload.name_uz        = formData.name_uz;
            if (formData.description_uz) payload.description_uz = formData.description_uz;

            if (editingBadge) {
                // Use supabase directly to avoid the service adding `updated_at`
                // which may not exist in the schema (PGRST204).
                const { error } = await supabase
                    .from("badges")
                    .update(payload)
                    .eq("id", editingBadge.id);
                if (error) {
                    // If PGRST204 (unknown column), retry without optional uz fields
                    if (error.code === "PGRST204") {
                        const safe = { name: payload.name, icon_url: payload.icon_url, color: payload.color, criteria: payload.criteria };
                        const { error: e2 } = await supabase.from("badges").update(safe).eq("id", editingBadge.id);
                        if (e2) throw e2;
                    } else throw error;
                }
                toast.success("Nishon yangilandi");
            } else {
                await badgesService.createBadge(payload);
                toast.success("Nishon yaratildi");
            }
            closeDialog();
            loadData();
        } catch { toast.error("Saqlashda xato"); }
        finally { setSaving(false); }
    }

    async function handleToggle(badge: BadgeType) {
        try {
            await badgesService.toggleBadge(badge.id, !badge.is_active);
            setBadges(prev => prev.map(b => b.id === badge.id ? { ...b, is_active: !b.is_active } : b));
        } catch { toast.error("O'zgartirishda xato"); }
    }

    function getBadgeCount(id: string) { return stats.find(s => s.badge_id === id)?.count || 0; }
    function set(key: string, val: string) { setFormData(p => ({ ...p, [key]: val })); }

    if (loading) {
        return (
            <div className="space-y-3 pb-6">
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-5">
                    <div className="h-6 w-40 bg-white/[0.06] rounded-lg animate-pulse mb-2" />
                    <div className="h-3 w-56 bg-white/[0.04] rounded animate-pulse" />
                </div>
                {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="bg-[#0e1829] rounded-2xl border border-white/[0.06] p-4 flex gap-3 animate-pulse">
                        <div className="h-11 w-11 rounded-xl bg-white/[0.06]" />
                        <div className="flex-1 space-y-2">
                            <div className="h-3 bg-white/[0.06] rounded w-1/3" />
                            <div className="h-2.5 bg-white/[0.04] rounded w-1/2" />
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="space-y-4 pb-6">
            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-start justify-between gap-3 mb-5">
                    <div>
                        <div className="flex items-center gap-2 mb-0.5">
                            <Trophy className="h-5 w-5 text-amber-400" strokeWidth={2} />
                            <h1 className="text-xl font-black text-slate-100 tracking-tight">Nishonlar boshqaruvi</h1>
                        </div>
                        <p className="text-slate-500 text-xs">Gamifikatsiya tizimini boshqaring</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            onClick={loadData}
                            className="h-9 w-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-center transition-colors"
                        >
                            <RefreshCw className="h-4 w-4 text-slate-400" />
                        </button>
                        <button
                            onClick={openCreate}
                            className="h-9 px-4 rounded-xl bg-[#3C50E0] hover:bg-[#3C50E0]/90 text-white text-xs font-black flex items-center gap-1.5 transition-colors shadow-lg shadow-[#3C50E0]/20"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            Yangi
                        </button>
                    </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 lg:gap-4">
                    {STAT_CARDS(badges, stats).map(({ label, value, Icon, color }) => (
                        <div key={label} className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                            <div className="flex items-center gap-2 mb-1">
                                <Icon className="h-3.5 w-3.5" style={{ color }} strokeWidth={2.5} />
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{label}</span>
                            </div>
                            <p className="text-2xl font-black text-slate-100">{value}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Badges list */}
            {badges.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3 bg-[#0e1829] rounded-2xl border border-white/[0.06]">
                    <div className="h-14 w-14 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                        <Trophy className="h-7 w-7 text-slate-700" />
                    </div>
                    <p className="text-slate-600 font-bold text-sm">Hali nishonlar yo'q</p>
                    <button
                        onClick={openCreate}
                        className="h-9 px-5 rounded-xl bg-[#3C50E0] text-white text-xs font-black"
                    >
                        Birinchi nishon yaratish
                    </button>
                </div>
            ) : (
                <div className="space-y-2">
                    {badges.map(badge => {
                        const count = getBadgeCount(badge.id);
                        const criteria = badge.criteria;
                        const criteriaLabel = CRITERIA_TYPES.find(c => c.value === criteria?.type)?.label;
                        return (
                            <div
                                key={badge.id}
                                className={cn(
                                    "relative bg-[#0e1829] rounded-2xl border border-white/[0.06] p-4 transition-all overflow-hidden",
                                    !badge.is_active && "opacity-50"
                                )}
                            >
                                <div className="flex items-start gap-3">
                                    <BadgeIcon iconKey={badge.icon_url || "trophy"} color={badge.color} />

                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-[13px] font-black text-slate-100 truncate">{badge.name}</p>
                                                {badge.name_uz && (
                                                    <p className="text-[11px] text-slate-500 truncate">{badge.name_uz}</p>
                                                )}
                                            </div>
                                            <Switch
                                                checked={badge.is_active}
                                                onCheckedChange={() => handleToggle(badge)}
                                                className="shrink-0 mt-0.5"
                                            />
                                        </div>

                                        {badge.description && (
                                            <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed line-clamp-2">
                                                {badge.description}
                                            </p>
                                        )}

                                        <div className="flex items-center justify-between mt-3">
                                            <div className="flex items-center gap-2">
                                                <span className="flex items-center gap-1 text-[10px] font-bold text-slate-500 bg-white/[0.05] px-2 py-1 rounded-lg border border-white/[0.06]">
                                                    <Users className="h-3 w-3" />
                                                    {count} foydalanuvchi
                                                </span>
                                                {criteria && criteria.type !== "manual" && (
                                                    <span className="text-[10px] font-bold text-slate-600 bg-white/[0.03] px-2 py-1 rounded-lg border border-white/[0.04]">
                                                        {criteria.type}: {criteria.value}
                                                    </span>
                                                )}
                                                {(!criteria || criteria.type === "manual") && (
                                                    <span className="text-[10px] font-bold text-slate-600 bg-white/[0.03] px-2 py-1 rounded-lg border border-white/[0.04]">
                                                        Qo'lda
                                                    </span>
                                                )}
                                            </div>
                                            <button
                                                onClick={() => openEdit(badge)}
                                                className="h-7 w-7 rounded-lg bg-white/[0.05] hover:bg-[#3C50E0]/10 hover:text-[#3C50E0] flex items-center justify-center transition-colors text-slate-500"
                                            >
                                                <Edit2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* Left color accent */}
                                <div
                                    className="absolute left-0 top-4 bottom-4 w-[3px] rounded-r-full"
                                    style={{ backgroundColor: badge.color }}
                                />
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Create / Edit Dialog */}
            <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) closeDialog(); }}>
                {/* [&>button]:hidden — hides the shadcn built-in X so only our custom one shows */}
                <DialogContent className="w-[calc(100%-2rem)] max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-[#070d1a] border-white/[0.08] p-0 [&>button]:hidden">
                    <DialogHeader className="px-5 pt-5 pb-0">
                        <div className="flex items-center justify-between">
                            <DialogTitle className="text-base font-black text-slate-100">
                                {editingBadge ? "Nishonni tahrirlash" : "Yangi nishon yaratish"}
                            </DialogTitle>
                            <button onClick={closeDialog} className="h-7 w-7 rounded-lg bg-white/[0.05] flex items-center justify-center text-slate-400 hover:text-slate-200">
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    </DialogHeader>

                    <div className="px-5 py-4 space-y-4">
                        {/* Preview */}
                        <div className="flex justify-center py-2">
                            <BadgeIcon iconKey={formData.icon_url} color={formData.color} size="lg" />
                        </div>

                        {/* Icon selector */}
                        <div className="space-y-2">
                            <Label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Icon tanlang</Label>
                            <div className="grid grid-cols-6 gap-1.5">
                                {(Object.keys(BADGE_ICONS) as IconKey[]).map(key => {
                                    const { Icon } = BADGE_ICONS[key];
                                    const active = formData.icon_url === key;
                                    return (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => set("icon_url", key)}
                                            className={cn(
                                                "h-9 rounded-xl flex items-center justify-center border transition-all",
                                                active
                                                    ? "border-[#3C50E0] bg-[#3C50E0]/15 text-[#3C50E0]"
                                                    : "border-white/[0.08] bg-white/[0.04] text-slate-500 hover:text-slate-300 hover:border-white/[0.15]"
                                            )}
                                        >
                                            <Icon className="h-4 w-4" strokeWidth={2} />
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Color */}
                        <div className="space-y-2">
                            <Label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Rang</Label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="color"
                                    value={formData.color}
                                    onChange={e => set("color", e.target.value)}
                                    className="h-9 w-10 rounded-lg border border-white/[0.08] bg-transparent cursor-pointer p-0.5"
                                />
                                <div className="flex gap-1.5 flex-wrap">
                                    {DEFAULT_COLORS.map(c => (
                                        <button
                                            key={c}
                                            type="button"
                                            onClick={() => set("color", c)}
                                            className={cn(
                                                "h-7 w-7 rounded-lg border-2 transition-all",
                                                formData.color === c ? "border-white scale-110" : "border-transparent"
                                            )}
                                            style={{ backgroundColor: c }}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Names */}
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Nom (EN)</Label>
                                <Input
                                    value={formData.name}
                                    onChange={e => set("name", e.target.value)}
                                    placeholder="Expert Buyer"
                                    className="bg-white/[0.04] border-white/[0.08] text-slate-100 h-9 text-sm rounded-xl"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Nom (UZ)</Label>
                                <Input
                                    value={formData.name_uz}
                                    onChange={e => set("name_uz", e.target.value)}
                                    placeholder="Ekspert Xaridor"
                                    className="bg-white/[0.04] border-white/[0.08] text-slate-100 h-9 text-sm rounded-xl"
                                />
                            </div>
                        </div>

                        {/* Description */}
                        <div className="space-y-1.5">
                            <Label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Tavsif</Label>
                            <Textarea
                                value={formData.description}
                                onChange={e => set("description", e.target.value)}
                                placeholder="Nishon haqida qisqacha..."
                                rows={2}
                                className="bg-white/[0.04] border-white/[0.08] text-slate-100 text-sm rounded-xl resize-none"
                            />
                        </div>

                        {/* Criteria */}
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Mezon turi</Label>
                                <Select value={formData.criteria_type} onValueChange={v => set("criteria_type", v)}>
                                    <SelectTrigger className="bg-white/[0.04] border-white/[0.08] text-slate-100 h-9 rounded-xl text-sm">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="bg-[#0e1829] border-white/[0.08] rounded-xl">
                                        {CRITERIA_TYPES.map(t => (
                                            <SelectItem key={t.value} value={t.value} className="text-slate-300 text-sm">
                                                {t.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            {formData.criteria_type !== "manual" && (
                                <div className="space-y-1.5">
                                    <Label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Qiymat</Label>
                                    <Input
                                        type="number"
                                        value={formData.criteria_value}
                                        onChange={e => set("criteria_value", e.target.value)}
                                        placeholder="10"
                                        className="bg-white/[0.04] border-white/[0.08] text-slate-100 h-9 text-sm rounded-xl"
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    <DialogFooter className="px-5 pb-5 flex gap-2">
                        <button
                            onClick={closeDialog}
                            className="flex-1 h-11 rounded-xl border border-white/[0.08] text-slate-400 hover:text-slate-200 text-sm font-bold transition-colors"
                        >
                            Bekor qilish
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="flex-1 h-11 rounded-xl bg-[#3C50E0] hover:bg-[#3C50E0]/90 text-white text-sm font-black transition-all shadow-lg shadow-[#3C50E0]/20 disabled:opacity-50"
                        >
                            {saving ? "Saqlanmoqda..." : "Saqlash"}
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
