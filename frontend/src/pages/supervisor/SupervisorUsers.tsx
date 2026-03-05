import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supervisorService } from "@/services/api/supervisor";
import { Search, Shield, ShieldOff, Clock, AlertCircle, User, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { uz } from "date-fns/locale";

// Oldindan belgilangan blok muddatlari
const BLOCK_PRESETS = [
    { label: "1 soat", minutes: 60 },
    { label: "6 soat", minutes: 360 },
    { label: "12 soat", minutes: 720 },
    { label: "1 kun", minutes: 1440 },
    { label: "3 kun", minutes: 4320 },
    { label: "1 hafta", minutes: 10080 },
    { label: "1 oy", minutes: 43200 },
    { label: "Doimiy", minutes: null },
];

function BlockDialog({ user, onClose }: { user: any; onClose: () => void }) {
    const qc = useQueryClient();
    const [reason, setReason] = useState("");
    const [selectedDuration, setSelectedDuration] = useState<number | null>(1440); // default 1 kun
    const [customDays, setCustomDays] = useState("");
    const [customHours, setCustomHours] = useState("");
    const [customMinutes, setCustomMinutes] = useState("");
    const [useCustom, setUseCustom] = useState(false);

    const blockMutation = useMutation({
        mutationFn: () => {
            let minutes: number | null;
            if (useCustom) {
                minutes = (parseInt(customDays || "0") * 1440)
                    + (parseInt(customHours || "0") * 60)
                    + parseInt(customMinutes || "0");
                if (minutes === 0) minutes = null; // 0 = permanent
            } else {
                minutes = selectedDuration;
            }
            return supervisorService.blockUser({ userId: user.id, durationMinutes: minutes, reason });
        },
        onSuccess: () => {
            toast.success(`${user.full_name || user.username} bloklandi`);
            qc.invalidateQueries({ queryKey: ["supervisor-users"] });
            onClose();
        },
        onError: (e: any) => toast.error(e.message || "Xatolik yuz berdi"),
    });

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-card border border-border rounded-2xl w-full max-w-md p-6 space-y-5 shadow-2xl animate-in zoom-in-95">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-red-500/10 flex items-center justify-center">
                        <Shield className="h-5 w-5 text-red-500" />
                    </div>
                    <div>
                        <h3 className="font-black">Foydalanuvchini bloklash</h3>
                        <p className="text-sm text-muted-foreground">{user.full_name || user.username}</p>
                    </div>
                </div>

                {/* Muddatni tanlash */}
                <div className="space-y-3">
                    <p className="text-sm font-bold">Blok muddati</p>
                    <div className="grid grid-cols-4 gap-2">
                        {BLOCK_PRESETS.map((p) => (
                            <button
                                key={p.label}
                                onClick={() => { setSelectedDuration(p.minutes); setUseCustom(false); }}
                                className={cn(
                                    "px-2 py-1.5 rounded-lg text-xs font-bold border transition-all",
                                    !useCustom && selectedDuration === p.minutes
                                        ? "bg-red-500 text-white border-red-500"
                                        : "border-border text-muted-foreground hover:bg-muted"
                                )}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>

                    {/* Custom muddat */}
                    <button
                        onClick={() => setUseCustom(true)}
                        className={cn(
                            "w-full py-2 rounded-lg text-xs font-bold border transition-all",
                            useCustom
                                ? "bg-amber-500 text-white border-amber-500"
                                : "border-dashed border-border text-muted-foreground hover:bg-muted"
                        )}
                    >
                        <Clock className="h-3.5 w-3.5 inline mr-1.5" />
                        Maxsus muddat belgilash
                    </button>

                    {useCustom && (
                        <div className="grid grid-cols-3 gap-2">
                            <div>
                                <p className="text-[10px] text-muted-foreground mb-1 font-bold">Kun</p>
                                <Input
                                    type="number" min={0} placeholder="0"
                                    value={customDays} onChange={(e) => setCustomDays(e.target.value)}
                                    className="h-9 text-center font-bold"
                                />
                            </div>
                            <div>
                                <p className="text-[10px] text-muted-foreground mb-1 font-bold">Soat</p>
                                <Input
                                    type="number" min={0} max={23} placeholder="0"
                                    value={customHours} onChange={(e) => setCustomHours(e.target.value)}
                                    className="h-9 text-center font-bold"
                                />
                            </div>
                            <div>
                                <p className="text-[10px] text-muted-foreground mb-1 font-bold">Daqiqa</p>
                                <Input
                                    type="number" min={0} max={59} placeholder="0"
                                    value={customMinutes} onChange={(e) => setCustomMinutes(e.target.value)}
                                    className="h-9 text-center font-bold"
                                />
                            </div>
                        </div>
                    )}
                </div>

                {/* Sabab */}
                <div className="space-y-2">
                    <p className="text-sm font-bold">Sabab (ixtiyoriy)</p>
                    <textarea
                        placeholder="Blok sababi..."
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        rows={2}
                        className="w-full px-3 py-2 rounded-xl bg-muted text-sm resize-none border-0 focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                </div>

                <div className="flex gap-3">
                    <Button variant="outline" onClick={onClose} className="flex-1">Bekor</Button>
                    <Button
                        variant="destructive"
                        onClick={() => blockMutation.mutate()}
                        disabled={blockMutation.isPending}
                        className="flex-1"
                    >
                        {blockMutation.isPending ? (
                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        ) : "Bloklash"}
                    </Button>
                </div>
            </div>
        </div>
    );
}

export default function SupervisorUsers() {
    const qc = useQueryClient();
    const [search, setSearch] = useState("");
    const [roleFilter, setRoleFilter] = useState("");
    const [blockedFilter, setBlockedFilter] = useState<boolean | undefined>(undefined);
    const [blockTarget, setBlockTarget] = useState<any>(null);

    const { data: users = [], isLoading } = useQuery({
        queryKey: ["supervisor-users", search, roleFilter, blockedFilter],
        queryFn: () => supervisorService.getUsers({
            search: search || undefined,
            role: roleFilter || undefined,
            isBlocked: blockedFilter,
            limit: 50,
        }),
        staleTime: 10000,
    });

    const unblockMutation = useMutation({
        mutationFn: (userId: string) => supervisorService.unblockUser(userId, "Supervisor tomonidan blok olib tashlandi"),
        onSuccess: () => {
            toast.success("Foydalanuvchi bloki olib tashlandi");
            qc.invalidateQueries({ queryKey: ["supervisor-users"] });
        },
        onError: (e: any) => toast.error(e.message),
    });

    const ROLE_LABELS: Record<string, string> = {
        user: "Foydalanuvchi", blogger: "Blogger",
        seller: "Sotuvchi", super_admin: "Admin", supervisor: "Supervisor"
    };

    return (
        <div className="space-y-5">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-black tracking-tight">Foydalanuvchilar</h1>
                <p className="text-sm text-muted-foreground mt-1">Nazorat va blok boshqaruvi</p>
            </div>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder="Ism, username yoki email..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="pl-9 h-10 rounded-xl"
                    />
                </div>
                <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="h-10 px-3 rounded-xl bg-muted text-sm font-medium border-0 outline-none"
                >
                    <option value="">Barcha rollar</option>
                    <option value="user">Foydalanuvchi</option>
                    <option value="blogger">Blogger</option>
                    <option value="seller">Sotuvchi</option>
                </select>
                <select
                    value={blockedFilter === undefined ? "" : String(blockedFilter)}
                    onChange={(e) => setBlockedFilter(e.target.value === "" ? undefined : e.target.value === "true")}
                    className="h-10 px-3 rounded-xl bg-muted text-sm font-medium border-0 outline-none"
                >
                    <option value="">Barchasi</option>
                    <option value="false">Aktiv</option>
                    <option value="true">Bloklangan</option>
                </select>
            </div>

            {/* Users list */}
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
                {isLoading ? (
                    <div className="flex items-center justify-center py-16">
                        <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
                    </div>
                ) : users.length === 0 ? (
                    <div className="py-16 text-center">
                        <User className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                        <p className="text-sm text-muted-foreground font-medium">Foydalanuvchilar topilmadi</p>
                    </div>
                ) : (
                    <div className="divide-y divide-border">
                        {users.map((u: any) => (
                            <div key={u.id} className="flex items-center gap-4 px-4 py-3 hover:bg-muted/30 transition-colors">
                                <Avatar className="h-10 w-10 shrink-0">
                                    <AvatarImage src={u.avatar_url} />
                                    <AvatarFallback className="font-black text-xs">
                                        {u.full_name?.charAt(0) || u.username?.charAt(0) || "U"}
                                    </AvatarFallback>
                                </Avatar>

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <p className="text-sm font-bold truncate">{u.full_name || u.username || "Noma'lum"}</p>
                                        <span className={cn(
                                            "text-[10px] font-black px-2 py-0.5 rounded-full",
                                            u.role === 'super_admin' ? "bg-purple-500/10 text-purple-500" :
                                                u.role === 'blogger' ? "bg-blue-500/10 text-blue-500" :
                                                    u.role === 'seller' ? "bg-green-500/10 text-green-500" :
                                                        "bg-muted text-muted-foreground"
                                        )}>
                                            {ROLE_LABELS[u.role] || u.role}
                                        </span>
                                        {u.is_blocked && (
                                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-red-500/10 text-red-500">
                                                Bloklangan
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-muted-foreground truncate">
                                        @{u.username} · {u.email}
                                        {u.blocked_until && ` · ${new Date(u.blocked_until) > new Date() ? `${formatDistanceToNow(new Date(u.blocked_until), { locale: uz })} qoldi` : 'muddat o\'tgan'}`}
                                    </p>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    {u.role !== 'super_admin' && u.role !== 'supervisor' && (
                                        u.is_blocked ? (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => unblockMutation.mutate(u.id)}
                                                disabled={unblockMutation.isPending}
                                                className="h-8 rounded-lg text-xs gap-1.5"
                                            >
                                                <ShieldOff className="h-3.5 w-3.5" />
                                                Blokni ochish
                                            </Button>
                                        ) : (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => setBlockTarget(u)}
                                                className="h-8 rounded-lg text-xs gap-1.5 border-red-500/30 text-red-500 hover:bg-red-500/10"
                                            >
                                                <Shield className="h-3.5 w-3.5" />
                                                Bloklash
                                            </Button>
                                        )
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Block Dialog */}
            {blockTarget && (
                <BlockDialog user={blockTarget} onClose={() => setBlockTarget(null)} />
            )}
        </div>
    );
}
