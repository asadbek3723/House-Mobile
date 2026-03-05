import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { supervisorService } from "@/services/api/supervisor";
import {
    Shield, Search, UserCheck, UserX, ClipboardList,
    Eye, Clock, CheckCircle, AlertTriangle, RotateCcw, ChevronDown, ChevronUp
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { uz } from "date-fns/locale";

const ACTION_LABELS: Record<string, string> = {
    block_user: "Foydalanuvchi bloklandi", unblock_user: "Block olib tashlandi",
    delete_content: "Kontent o'chirildi", block_content: "Kontent bloklandi",
    unblock_content: "Kontent bloki olib tashlandi", cancel_order: "Buyurtma bekor qilindi",
    approve_blogger: "Blogger ariza tasdiqlandi", reject_blogger: "Blogger ariza rad etildi",
    update_cpv_rate: "CPV stavka yangilandi",
};

function SupervisorLogs({ supervisorId }: { supervisorId: string }) {
    const qc = useQueryClient();
    const [expandLog, setExpandLog] = useState<string | null>(null);
    const [revertId, setRevertId] = useState<string | null>(null);
    const [revertReason, setRevertReason] = useState("");

    const { data: logs = [], isLoading } = useQuery({
        queryKey: ["admin-supervisor-logs", supervisorId],
        queryFn: () => supervisorService.getAllAuditLogs({ supervisorId, limit: 50 }),
    });

    const revertMutation = useMutation({
        mutationFn: () => supervisorService.revertAction(revertId!, revertReason),
        onSuccess: () => {
            toast.success("Amal bekor qilindi!");
            qc.invalidateQueries({ queryKey: ["admin-supervisor-logs", supervisorId] });
            setRevertId(null); setRevertReason("");
        },
        onError: (e: any) => toast.error(e.message),
    });

    if (isLoading) return <div className="flex justify-center py-8"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;

    return (
        <div className="space-y-2">
            {logs.length === 0 && <p className="text-center text-sm text-muted-foreground py-8">Hali hech qanday amal bajarilmagan</p>}
            {logs.map((log: any) => (
                <div key={log.id} className={cn("border border-border rounded-xl overflow-hidden", log.reverted_by && "opacity-60")}>
                    <div
                        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30"
                        onClick={() => setExpandLog(expandLog === log.id ? null : log.id)}
                    >
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-sm font-bold">{ACTION_LABELS[log.action_type] || log.action_type}</p>
                                {log.reverted_by && (
                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-muted text-muted-foreground">Bekor qilindi</span>
                                )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {log.created_at ? formatDistanceToNow(new Date(log.created_at), { addSuffix: true, locale: uz }) : ""}
                                {log.reason && ` · "${log.reason}"`}
                            </p>
                        </div>
                        {!log.reverted_by && (
                            <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setRevertId(log.id); setRevertReason(""); }}
                                className="h-8 rounded-lg text-xs gap-1.5 shrink-0 border-amber-500/30 text-amber-600 hover:bg-amber-500/10">
                                <RotateCcw className="h-3.5 w-3.5" />Bekor qilish
                            </Button>
                        )}
                        {expandLog === log.id ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
                    </div>
                    {expandLog === log.id && (
                        <div className="bg-muted/30 px-4 py-3 border-t border-border text-xs space-y-1">
                            <p><span className="font-bold">Target:</span> {log.target_type} / {log.target_id}</p>
                            {log.duration_minutes && <p><span className="font-bold">Muddat:</span> {log.duration_minutes} daqiqa</p>}
                            {log.expires_at && <p><span className="font-bold">Muddati:</span> {new Date(log.expires_at).toLocaleString('uz-UZ')}</p>}
                            {log.target_meta && <p><span className="font-bold">Meta:</span> {JSON.stringify(log.target_meta)}</p>}
                        </div>
                    )}
                </div>
            ))}

            {/* Revert dialog */}
            {revertId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-card border border-border rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-2xl animate-in zoom-in-95">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
                                <RotateCcw className="h-5 w-5 text-amber-500" />
                            </div>
                            <div>
                                <h3 className="font-black">Amalni bekor qilish</h3>
                                <p className="text-xs text-muted-foreground">Bu faqat log'da belgilanadi</p>
                            </div>
                        </div>
                        <textarea placeholder="Bekor qilish sababi..." value={revertReason}
                            onChange={e => setRevertReason(e.target.value)} rows={2}
                            className="w-full px-3 py-2 rounded-xl bg-muted text-sm resize-none border-0 focus:outline-none focus:ring-2 focus:ring-primary" />
                        <div className="flex gap-3">
                            <Button variant="outline" onClick={() => setRevertId(null)} className="flex-1">Bekor</Button>
                            <Button onClick={() => revertMutation.mutate()} disabled={revertMutation.isPending} className="flex-1 bg-amber-500 hover:bg-amber-600">Tasdiqlash</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function SupervisorsAdmin() {
    const qc = useQueryClient();
    const [search, setSearch] = useState("");
    const [selectedSupervisor, setSelectedSupervisor] = useState<any>(null);
    const [assignTarget, setAssignTarget] = useState<any>(null);
    const [demoteTarget, setDemoteTarget] = useState<any>(null);

    // Barcha supervisorlar
    const { data: supervisors = [], isLoading: svLoading } = useQuery({
        queryKey: ["admin-supervisors"],
        queryFn: async () => {
            const { data, error } = await supabase.from('profiles')
                .select('id, full_name, username, email, avatar_url, created_at, is_blocked')
                .eq('role', 'supervisor').order('created_at', { ascending: false });
            if (error) throw error; return data || [];
        },
    });

    // Yangi supervisor tayinlash uchun foydalanuvchilar qidirish
    const { data: assignCandidates = [] } = useQuery({
        queryKey: ["admin-assign-candidates", search],
        queryFn: async () => {
            if (!search.trim()) return [];
            const { data, error } = await supabase.from('profiles')
                .select('id, full_name, username, email, avatar_url, role')
                .neq('role', 'supervisor').neq('role', 'super_admin')
                .or(`full_name.ilike.%${search}%,username.ilike.%${search}%,email.ilike.%${search}%`)
                .limit(10);
            if (error) throw error; return data || [];
        },
        enabled: search.trim().length > 1,
    });

    const assignMutation = useMutation({
        mutationFn: async (userId: string) => {
            const { error } = await supabase.from('profiles').update({ role: 'supervisor' }).eq('id', userId);
            if (error) throw error;
        },
        onSuccess: () => { toast.success("Supervisor tayinlandi!"); qc.invalidateQueries({ queryKey: ["admin-supervisors"] }); setAssignTarget(null); setSearch(""); },
        onError: (e: any) => toast.error(e.message),
    });

    const demoteMutation = useMutation({
        mutationFn: async (userId: string) => {
            const { error } = await supabase.from('profiles').update({ role: 'user' }).eq('id', userId);
            if (error) throw error;
        },
        onSuccess: () => { toast.success("Supervisor roli olib tashlandi."); qc.invalidateQueries({ queryKey: ["admin-supervisors"] }); setDemoteTarget(null); setSelectedSupervisor(null); },
        onError: (e: any) => toast.error(e.message),
    });

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black tracking-tight">Supervisorlar</h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Jami: <span className="font-bold text-foreground">{supervisors.length}</span> ta supervisor
                    </p>
                </div>
                <Button onClick={() => setAssignTarget(true)} className="gap-2 rounded-xl">
                    <UserCheck className="h-4 w-4" /> Supervisor tayinlash
                </Button>
            </div>

            {/* Supervisors list */}
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
                {svLoading ? (
                    <div className="flex justify-center py-16"><div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" /></div>
                ) : supervisors.length === 0 ? (
                    <div className="py-16 text-center">
                        <Shield className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                        <p className="text-sm font-medium text-muted-foreground">Hali supervisorlar yo'q</p>
                    </div>
                ) : (
                    <div className="divide-y divide-border">
                        {supervisors.map((sv: any) => (
                            <div key={sv.id} className="flex items-center gap-4 px-4 py-3.5 hover:bg-muted/20 transition-colors">
                                <Avatar className="h-10 w-10 shrink-0">
                                    <AvatarImage src={sv.avatar_url} />
                                    <AvatarFallback className="bg-amber-500/20 text-amber-600 font-black text-xs">{sv.full_name?.charAt(0) || "S"}</AvatarFallback>
                                </Avatar>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-bold">{sv.full_name || sv.username}</p>
                                    <p className="text-xs text-muted-foreground">@{sv.username} · {sv.email}</p>
                                </div>
                                <div className="flex gap-2 shrink-0">
                                    <Button size="sm" variant="outline" onClick={() => setSelectedSupervisor(selectedSupervisor?.id === sv.id ? null : sv)}
                                        className="h-8 rounded-lg text-xs gap-1.5">
                                        <ClipboardList className="h-3.5 w-3.5" />
                                        {selectedSupervisor?.id === sv.id ? "Yopish" : "Loglar"}
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => setDemoteTarget(sv)}
                                        className="h-8 rounded-lg text-xs gap-1.5 border-red-500/30 text-red-500 hover:bg-red-500/10">
                                        <UserX className="h-3.5 w-3.5" />Olish
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Supervisor Logs Accordion */}
            {selectedSupervisor && (
                <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
                    <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9"><AvatarImage src={selectedSupervisor.avatar_url} />
                            <AvatarFallback className="bg-amber-500/20 text-amber-600 font-black text-xs">{selectedSupervisor.full_name?.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <div>
                            <p className="font-black text-sm">{selectedSupervisor.full_name} — Harakatlar logi</p>
                            <p className="text-xs text-muted-foreground">@{selectedSupervisor.username}</p>
                        </div>
                    </div>
                    <SupervisorLogs supervisorId={selectedSupervisor.id} />
                </div>
            )}

            {/* Assign Dialog */}
            {assignTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-card border border-border rounded-2xl w-full max-w-md p-6 space-y-5 shadow-2xl animate-in zoom-in-95">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
                                <Shield className="h-5 w-5 text-amber-500" />
                            </div>
                            <h3 className="font-black">Yangi Supervisor tayinlash</h3>
                        </div>
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input placeholder="Ism, username yoki email..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-10 rounded-xl" autoFocus />
                        </div>
                        {assignCandidates.length > 0 && (
                            <div className="border border-border rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                                {assignCandidates.map((u: any) => (
                                    <div key={u.id} className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/40 cursor-pointer transition-colors"
                                        onClick={() => assignMutation.mutate(u.id)}>
                                        <Avatar className="h-8 w-8"><AvatarImage src={u.avatar_url} />
                                            <AvatarFallback className="font-black text-xs">{u.full_name?.charAt(0)}</AvatarFallback>
                                        </Avatar>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-bold">{u.full_name || u.username}</p>
                                            <p className="text-xs text-muted-foreground">@{u.username} · {u.role}</p>
                                        </div>
                                        <CheckCircle className="h-4 w-4 text-muted-foreground shrink-0" />
                                    </div>
                                ))}
                            </div>
                        )}
                        {search.length > 1 && assignCandidates.length === 0 && (
                            <p className="text-center text-sm text-muted-foreground py-4">Foydalanuvchi topilmadi</p>
                        )}
                        <Button variant="outline" onClick={() => { setAssignTarget(null); setSearch(""); }} className="w-full">Yopish</Button>
                    </div>
                </div>
            )}

            {/* Demote Confirm */}
            {demoteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-card border border-border rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-2xl animate-in zoom-in-95">
                        <div className="flex items-center gap-3">
                            <AlertTriangle className="h-8 w-8 text-red-500" />
                            <div>
                                <h3 className="font-black">Supervisor rolini olish</h3>
                                <p className="text-sm text-muted-foreground">{demoteTarget.full_name || demoteTarget.username}</p>
                            </div>
                        </div>
                        <p className="text-sm text-muted-foreground">Bu foydalanuvchi supervisor panelga kirolmay qoladi. Uning barcha avvalgi log'lari saqlanib qoladi.</p>
                        <div className="flex gap-3">
                            <Button variant="outline" onClick={() => setDemoteTarget(null)} className="flex-1">Bekor</Button>
                            <Button variant="destructive" onClick={() => demoteMutation.mutate(demoteTarget.id)} disabled={demoteMutation.isPending} className="flex-1">Rolni olish</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
