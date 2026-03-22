import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { supervisorService } from "@/services/api/supervisor";
import {
    Shield, Search, UserCheck, UserX, ClipboardList,
    RotateCcw, ChevronDown, ChevronUp, Plus, RefreshCw,
    CheckCircle, AlertTriangle, X, Clock, User, Mail,
    Calendar, Zap
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { uz } from "date-fns/locale";
import { AdminPagination, PageSize } from "@/components/admin/AdminPagination";

const ACTION_LABELS: Record<string, { label: string; color: string }> = {
    block_user:          { label: "Foydalanuvchi bloklandi",      color: "#EF4444" },
    unblock_user:        { label: "Block olib tashlandi",          color: "#10B981" },
    delete_content:      { label: "Kontent o'chirildi",            color: "#EF4444" },
    block_content:       { label: "Kontent bloklandi",             color: "#F59E0B" },
    unblock_content:     { label: "Kontent bloki olib tashlandi",  color: "#10B981" },
    cancel_order:        { label: "Buyurtma bekor qilindi",        color: "#EF4444" },
    approve_blogger:     { label: "Blogger ariza tasdiqlandi",     color: "#10B981" },
    reject_blogger:      { label: "Blogger ariza rad etildi",      color: "#EF4444" },
    update_cpv_rate:     { label: "CPV stavka yangilandi",         color: "#3B82F6" },
};

// ── Supervisor logs (expanded panel) ─────────────────────────────────────────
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

    if (isLoading) return (
        <div className="flex justify-center py-8">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#3C50E0] border-t-transparent" />
        </div>
    );

    return (
        <div className="space-y-2">
            {logs.length === 0 && (
                <div className="flex flex-col items-center py-10 gap-2">
                    <div className="h-10 w-10 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                        <ClipboardList className="h-5 w-5 text-slate-700" />
                    </div>
                    <p className="text-sm text-slate-600 font-bold">Hali hech qanday amal bajarilmagan</p>
                </div>
            )}
            {logs.map((log: any) => {
                const meta = ACTION_LABELS[log.action_type];
                const isExpanded = expandLog === log.id;
                return (
                    <div
                        key={log.id}
                        className={cn(
                            "bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden transition-all",
                            log.reverted_by && "opacity-50"
                        )}
                    >
                        <div
                            className="flex items-center gap-3 px-3 py-3 cursor-pointer"
                            onClick={() => setExpandLog(isExpanded ? null : log.id)}
                        >
                            <div
                                className="h-2 w-2 rounded-full shrink-0"
                                style={{ backgroundColor: meta?.color || "#64748B" }}
                            />
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <p className="text-[12px] font-black text-slate-200">
                                        {meta?.label || log.action_type}
                                    </p>
                                    {log.reverted_by && (
                                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-white/[0.05] text-slate-500">
                                            Bekor qilindi
                                        </span>
                                    )}
                                </div>
                                <p className="text-[10px] text-slate-600 mt-0.5">
                                    {log.created_at
                                        ? formatDistanceToNow(new Date(log.created_at), { addSuffix: true, locale: uz })
                                        : ""}
                                    {log.reason && ` · "${log.reason}"`}
                                </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                                {!log.reverted_by && (
                                    <button
                                        onClick={(e) => { e.stopPropagation(); setRevertId(log.id); setRevertReason(""); }}
                                        className="h-7 px-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-500 text-[10px] font-black flex items-center gap-1"
                                    >
                                        <RotateCcw className="h-3 w-3" />
                                        Bekor
                                    </button>
                                )}
                                {isExpanded
                                    ? <ChevronUp className="h-3.5 w-3.5 text-slate-600" />
                                    : <ChevronDown className="h-3.5 w-3.5 text-slate-600" />
                                }
                            </div>
                        </div>
                        {isExpanded && (
                            <div className="bg-white/[0.02] px-3 py-2.5 border-t border-white/[0.04] space-y-1">
                                <p className="text-[11px] text-slate-500">
                                    <span className="font-bold text-slate-400">Target:</span> {log.target_type} / {log.target_id?.slice(0, 8)}…
                                </p>
                                {log.duration_minutes && (
                                    <p className="text-[11px] text-slate-500">
                                        <span className="font-bold text-slate-400">Muddat:</span> {log.duration_minutes} daqiqa
                                    </p>
                                )}
                                {log.expires_at && (
                                    <p className="text-[11px] text-slate-500">
                                        <span className="font-bold text-slate-400">Muddati:</span> {new Date(log.expires_at).toLocaleString("uz-UZ")}
                                    </p>
                                )}
                                {log.target_meta && (
                                    <p className="text-[11px] text-slate-500 break-all">
                                        <span className="font-bold text-slate-400">Meta:</span> {JSON.stringify(log.target_meta)}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                );
            })}

            {/* Revert dialog */}
            {revertId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl w-[calc(100%-2rem)] max-w-sm p-5 space-y-4 shadow-2xl">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                                <RotateCcw className="h-5 w-5 text-amber-500" />
                            </div>
                            <div>
                                <h3 className="font-black text-slate-100">Amalni bekor qilish</h3>
                                <p className="text-xs text-slate-500">Bu faqat log'da belgilanadi</p>
                            </div>
                        </div>
                        <textarea
                            placeholder="Bekor qilish sababi..."
                            value={revertReason}
                            onChange={e => setRevertReason(e.target.value)}
                            rows={2}
                            className="w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.08] text-slate-200 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                        />
                        <div className="flex gap-2">
                            <button
                                onClick={() => setRevertId(null)}
                                className="flex-1 h-10 rounded-xl border border-white/[0.08] text-slate-400 text-sm font-bold"
                            >
                                Bekor
                            </button>
                            <button
                                onClick={() => revertMutation.mutate()}
                                disabled={revertMutation.isPending}
                                className="flex-1 h-10 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-black disabled:opacity-50"
                            >
                                Tasdiqlash
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function SupervisorsAdmin() {
    const qc = useQueryClient();
    const [search, setSearch] = useState("");
    const [selectedSupervisor, setSelectedSupervisor] = useState<any>(null);
    const [assignOpen, setAssignOpen] = useState(false);
    const [assignSearch, setAssignSearch] = useState("");
    const [demoteTarget, setDemoteTarget] = useState<any>(null);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState<PageSize>(10);

    // ── Supervisors — fetch all profiles with role in select, filter client-side
    // NOTE: PostgREST reserves "role" as a URL keyword so .eq('role','supervisor')
    //       produces a 400. Workaround: include role in select, filter client-side.
    const { data: supervisors = [], isLoading: svLoading, refetch } = useQuery({
        queryKey: ["admin-supervisors"],
        queryFn: async () => {
            const { data, error } = await supabase
                .rpc("get_profiles_with_role", { role_filter: "supervisor" });
            if (error) throw error;
            return (data || []).map((p: any) => ({ ...p, role: p.user_role }));
        },
    });

    const filtered = supervisors.filter((sv: any) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
            sv.full_name?.toLowerCase().includes(q) ||
            sv.username?.toLowerCase().includes(q) ||
            sv.phone?.toLowerCase().includes(q)
        );
    });

    const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

    // ── Assign candidates search ──────────────────────────────────────────────
    const { data: assignCandidates = [], isFetching: candidatesLoading } = useQuery({
        queryKey: ["admin-assign-candidates", assignSearch],
        queryFn: async () => {
            if (!assignSearch.trim()) return [];
            const q = assignSearch.trim().toLowerCase();
            // NOTE: "role" and "email" columns cause 400 in PostgREST on this table.
            // Only select safe columns and filter by full_name / username.
            const { data, error } = await supabase
                .from("profiles")
                .select("id, full_name, username, avatar_url")
                .or(`full_name.ilike.%${q}%,username.ilike.%${q}%`)
                .limit(15);
            if (error) throw error;
            // Filter out already-supervisor users client-side using the main profiles list
            const supervisorIds = new Set(supervisors.map((s: any) => s.id));
            return (data || []).filter((u: any) => !supervisorIds.has(u.id));
        },
        enabled: assignSearch.trim().length > 1,
    });

    const assignMutation = useMutation({
        mutationFn: async (userId: string) => {
            const { error } = await supabase.from("profiles").update({ role: "supervisor" }).eq("id", userId);
            if (error) throw error;
        },
        onSuccess: () => {
            toast.success("Supervisor tayinlandi!");
            qc.invalidateQueries({ queryKey: ["admin-supervisors"] });
            setAssignOpen(false);
            setAssignSearch("");
        },
        onError: (e: any) => toast.error(e.message),
    });

    const demoteMutation = useMutation({
        mutationFn: async (userId: string) => {
            const { error } = await supabase.from("profiles").update({ role: "user" }).eq("id", userId);
            if (error) throw error;
        },
        onSuccess: () => {
            toast.success("Supervisor roli olib tashlandi.");
            qc.invalidateQueries({ queryKey: ["admin-supervisors"] });
            setDemoteTarget(null);
            setSelectedSupervisor(null);
        },
        onError: (e: any) => toast.error(e.message),
    });

    return (
        <div className="space-y-4 pb-6">
            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-start justify-between gap-3 mb-5">
                    <div>
                        <div className="flex items-center gap-2 mb-0.5">
                            <Shield className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                            <h1 className="text-xl font-black text-slate-100 tracking-tight">Supervisorlar</h1>
                        </div>
                        <p className="text-slate-500 text-xs">
                            Jami: <span className="font-black text-slate-300">{supervisors.length}</span> ta supervisor
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            onClick={() => refetch()}
                            className="h-9 w-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-center transition-colors"
                        >
                            <RefreshCw className="h-4 w-4 text-slate-400" />
                        </button>
                        <button
                            onClick={() => setAssignOpen(true)}
                            className="h-9 px-4 rounded-xl bg-[#3C50E0] hover:bg-[#3C50E0]/90 text-white text-xs font-black flex items-center gap-1.5 transition-colors shadow-lg shadow-[#3C50E0]/20"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            Tayinlash
                        </button>
                    </div>
                </div>

                {/* Stats row */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 lg:gap-4">
                    <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-2 mb-1">
                            <Shield className="h-3.5 w-3.5 text-[#3C50E0]" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Jami</span>
                        </div>
                        <p className="text-2xl font-black text-slate-100">{supervisors.length}</p>
                    </div>
                    <div className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-2 mb-1">
                            <Zap className="h-3.5 w-3.5 text-amber-400" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Faol</span>
                        </div>
                        <p className="text-2xl font-black text-slate-100">
                            {supervisors.filter((s: any) => !s.is_blocked).length}
                        </p>
                    </div>
                    <div className="hidden lg:block bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-2 mb-1">
                            <Shield className="h-3.5 w-3.5 text-red-400" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Bloklangan</span>
                        </div>
                        <p className="text-2xl font-black text-slate-100">
                            {supervisors.filter((s: any) => s.is_blocked).length}
                        </p>
                    </div>
                    <div className="hidden lg:block bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                        <div className="flex items-center gap-2 mb-1">
                            <Shield className="h-3.5 w-3.5 text-emerald-400" strokeWidth={2.5} />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Moderator</span>
                        </div>
                        <p className="text-2xl font-black text-slate-100">
                            {supervisors.filter((s: any) => s.role === 'moderator').length}
                        </p>
                    </div>
                </div>
            </div>

            {/* Search */}
            <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                    type="text"
                    placeholder="Ism, username yoki telefon..."
                    value={search}
                    onChange={e => { setSearch(e.target.value); setPage(1); }}
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#0e1829] border border-white/[0.08] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                />
            </div>

            {/* ── Mobile List (unchanged) ── */}
            <div className="lg:hidden bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                {svLoading ? (
                    <div className="space-y-px">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="flex items-center gap-3 px-4 py-4 animate-pulse">
                                <div className="h-11 w-11 rounded-xl bg-white/[0.06] shrink-0" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-3 bg-white/[0.06] rounded w-1/3" />
                                    <div className="h-2.5 bg-white/[0.04] rounded w-1/2" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="flex flex-col items-center py-16 gap-3">
                        <div className="h-14 w-14 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                            <Shield className="h-7 w-7 text-slate-700" />
                        </div>
                        <p className="text-slate-600 font-bold text-sm">
                            {search ? "Supervisor topilmadi" : "Hali supervisorlar yo'q"}
                        </p>
                    </div>
                ) : (
                    <div className="divide-y divide-white/[0.04]">
                        {paginated.map((sv: any) => {
                            const isSelected = selectedSupervisor?.id === sv.id;
                            return (
                                <div key={sv.id}>
                                    <div className={cn("p-4 transition-colors", isSelected && "bg-white/[0.02]")}>
                                        <div className="flex items-center gap-3">
                                            <div className="relative shrink-0">
                                                <Avatar className="h-11 w-11">
                                                    <AvatarImage src={sv.avatar_url} />
                                                    <AvatarFallback className="bg-[#3C50E0]/20 text-[#3C50E0] font-black text-sm">
                                                        {sv.full_name?.charAt(0) || "S"}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className={cn("absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0e1829]", sv.is_blocked ? "bg-red-500" : "bg-emerald-500")} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-[13px] font-black text-slate-100 truncate">{sv.full_name || sv.username}</p>
                                                <p className="text-[11px] text-slate-500 truncate">@{sv.username}</p>
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <button onClick={() => setSelectedSupervisor(isSelected ? null : sv)}
                                                    className={cn("h-8 px-3 rounded-lg text-[11px] font-black flex items-center gap-1 transition-colors",
                                                        isSelected ? "bg-[#3C50E0]/20 text-[#3C50E0] border border-[#3C50E0]/30" : "bg-white/[0.05] text-slate-400 border border-white/[0.08] hover:text-slate-200")}>
                                                    <ClipboardList className="h-3 w-3" /> Log
                                                </button>
                                                <button onClick={() => setDemoteTarget(sv)}
                                                    className="h-8 w-8 rounded-lg bg-red-500/10 border border-red-500/20 text-red-500 flex items-center justify-center hover:bg-red-500/20">
                                                    <UserX className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
                                            {sv.phone && <span className="flex items-center gap-1 text-[10px] text-slate-500"><Mail className="h-3 w-3" />{sv.phone}</span>}
                                            <span className="flex items-center gap-1 text-[10px] text-slate-500">
                                                <Calendar className="h-3 w-3" />
                                                {sv.updated_at ? formatDistanceToNow(new Date(sv.updated_at), { addSuffix: true, locale: uz }) : "—"}
                                            </span>
                                        </div>
                                    </div>
                                    {isSelected && (
                                        <div className="px-4 pb-4 border-t border-white/[0.04] pt-3">
                                            <div className="flex items-center gap-2 mb-3">
                                                <ClipboardList className="h-3.5 w-3.5 text-slate-500" />
                                                <p className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Harakatlar tarixi</p>
                                            </div>
                                            <SupervisorLogs supervisorId={sv.id} />
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
                {filtered.length > 0 && (
                    <div className="px-4">
                        <AdminPagination total={filtered.length} page={page} pageSize={pageSize}
                            onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
                    </div>
                )}
            </div>

            {/* ── Desktop Table ── */}
            <div className="hidden lg:block space-y-4">
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                    {svLoading ? (
                        <div className="py-20 flex flex-col items-center gap-3">
                            <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#3C50E0] border-t-transparent" />
                            <p className="text-slate-500 text-sm font-bold">Yuklanmoqda...</p>
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="py-24 flex flex-col items-center gap-3">
                            <div className="h-16 w-16 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                                <Shield className="h-8 w-8 text-slate-700" />
                            </div>
                            <p className="text-slate-500 font-bold">{search ? "Supervisor topilmadi" : "Hali supervisorlar yo'q"}</p>
                            <button onClick={() => setAssignOpen(true)}
                                className="mt-1 h-9 px-5 rounded-xl bg-[#3C50E0]/10 border border-[#3C50E0]/20 text-[#3C50E0] text-[11px] font-black flex items-center gap-2 hover:bg-[#3C50E0]/20 transition-all">
                                <Plus className="h-3.5 w-3.5" /> Birinchi supervisorni tayinlash
                            </button>
                        </div>
                    ) : (
                        <>
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-white/[0.06]">
                                        <th className="w-10 text-left text-[10px] font-black text-slate-600 uppercase tracking-wider px-5 py-4">#</th>
                                        <th className="text-left text-[10px] font-black text-slate-600 uppercase tracking-wider px-4 py-4">Supervisor</th>
                                        <th className="text-left text-[10px] font-black text-slate-600 uppercase tracking-wider px-4 py-4">Telefon</th>
                                        <th className="text-center text-[10px] font-black text-slate-600 uppercase tracking-wider px-4 py-4">Holat</th>
                                        <th className="text-left text-[10px] font-black text-slate-600 uppercase tracking-wider px-4 py-4">Oxirgi faollik</th>
                                        <th className="text-center text-[10px] font-black text-slate-600 uppercase tracking-wider px-4 py-4">Amallar</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginated.map((sv: any, idx: number) => {
                                        const isSelected = selectedSupervisor?.id === sv.id;
                                        return (
                                            <>
                                                <tr key={sv.id}
                                                    className={cn("border-b border-white/[0.04] transition-colors group",
                                                        isSelected ? "bg-[#3C50E0]/[0.04]" : "hover:bg-white/[0.02]")}>
                                                    {/* # */}
                                                    <td className="px-5 py-4 text-[11px] font-bold text-slate-600">
                                                        {(page - 1) * pageSize + idx + 1}
                                                    </td>
                                                    {/* Name */}
                                                    <td className="px-4 py-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="relative shrink-0">
                                                                <Avatar className="h-10 w-10 rounded-xl">
                                                                    <AvatarImage src={sv.avatar_url} />
                                                                    <AvatarFallback className="bg-[#3C50E0]/20 text-[#3C50E0] font-black text-sm rounded-xl">
                                                                        {sv.full_name?.charAt(0) || "S"}
                                                                    </AvatarFallback>
                                                                </Avatar>
                                                                <div className={cn("absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0e1829]",
                                                                    sv.is_blocked ? "bg-red-500" : "bg-emerald-500")} />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="text-[13px] font-black text-slate-100 leading-none mb-0.5">
                                                                    {sv.full_name || sv.username}
                                                                </p>
                                                                <p className="text-[11px] text-slate-500">@{sv.username}</p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    {/* Phone */}
                                                    <td className="px-4 py-4">
                                                        <span className="text-[12px] font-bold text-slate-400 flex items-center gap-1.5">
                                                            <Mail className="h-3 w-3 text-slate-600 shrink-0" />
                                                            {sv.phone || "—"}
                                                        </span>
                                                    </td>
                                                    {/* Status */}
                                                    <td className="px-4 py-4 text-center">
                                                        <span className={cn(
                                                            "text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border",
                                                            sv.is_blocked
                                                                ? "text-red-400 bg-red-500/10 border-red-500/20"
                                                                : "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                                                        )}>
                                                            {sv.is_blocked ? "Bloklangan" : "Faol"}
                                                        </span>
                                                    </td>
                                                    {/* Updated */}
                                                    <td className="px-4 py-4">
                                                        <span className="text-[11px] text-slate-500 font-bold flex items-center gap-1.5">
                                                            <Clock className="h-3 w-3 shrink-0" />
                                                            {sv.updated_at ? formatDistanceToNow(new Date(sv.updated_at), { addSuffix: true, locale: uz }) : "—"}
                                                        </span>
                                                    </td>
                                                    {/* Actions */}
                                                    <td className="px-4 py-4">
                                                        <div className="flex items-center justify-center gap-2">
                                                            <button
                                                                onClick={() => setSelectedSupervisor(isSelected ? null : sv)}
                                                                className={cn(
                                                                    "h-8 px-3 rounded-lg text-[11px] font-black flex items-center gap-1.5 border transition-all",
                                                                    isSelected
                                                                        ? "bg-[#3C50E0]/20 text-[#3C50E0] border-[#3C50E0]/30"
                                                                        : "bg-white/[0.04] text-slate-400 border-white/[0.08] hover:text-slate-200 hover:bg-white/[0.07]"
                                                                )}
                                                            >
                                                                <ClipboardList className="h-3.5 w-3.5" />
                                                                {isSelected ? "Yopish" : "Log"}
                                                            </button>
                                                            <button
                                                                onClick={() => setDemoteTarget(sv)}
                                                                className="h-8 px-3 rounded-lg text-[11px] font-black flex items-center gap-1.5 border bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/20 transition-all"
                                                            >
                                                                <UserX className="h-3.5 w-3.5" />
                                                                Rolni olish
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                                {/* Inline log panel */}
                                                {isSelected && (
                                                    <tr key={`${sv.id}-logs`} className="border-b border-white/[0.04]">
                                                        <td colSpan={6} className="px-6 py-5 bg-[#070d1a]">
                                                            <div className="flex items-center gap-2 mb-4">
                                                                <div className="h-7 w-7 rounded-lg bg-[#3C50E0]/10 border border-[#3C50E0]/20 flex items-center justify-center">
                                                                    <ClipboardList className="h-3.5 w-3.5 text-[#3C50E0]" />
                                                                </div>
                                                                <p className="text-[11px] font-black text-slate-400 uppercase tracking-wider">
                                                                    {sv.full_name || sv.username} — Harakatlar tarixi
                                                                </p>
                                                            </div>
                                                            <SupervisorLogs supervisorId={sv.id} />
                                                        </td>
                                                    </tr>
                                                )}
                                            </>
                                        );
                                    })}
                                </tbody>
                            </table>

                            {/* Desktop pagination */}
                            {filtered.length > pageSize && (
                                <div className="px-5 py-3 border-t border-white/[0.04]">
                                    <AdminPagination total={filtered.length} page={page} pageSize={pageSize}
                                        onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* ── Assign dialog ─────────────────────────────────────────────────── */}
            {assignOpen && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="bg-[#070d1a] border border-white/[0.08] rounded-t-3xl sm:rounded-2xl w-full sm:w-[calc(100%-2rem)] sm:max-w-md max-h-[85vh] flex flex-col shadow-2xl">
                        {/* Header */}
                        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-white/[0.06] shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="h-9 w-9 rounded-xl bg-[#3C50E0]/10 border border-[#3C50E0]/20 flex items-center justify-center">
                                    <UserCheck className="h-4.5 w-4.5 text-[#3C50E0]" />
                                </div>
                                <div>
                                    <h3 className="font-black text-slate-100 text-base">Supervisor tayinlash</h3>
                                    <p className="text-xs text-slate-500">Foydalanuvchini qidiring</p>
                                </div>
                            </div>
                            <button
                                onClick={() => { setAssignOpen(false); setAssignSearch(""); }}
                                className="h-8 w-8 rounded-xl bg-white/[0.05] flex items-center justify-center text-slate-400 hover:text-slate-200"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Search */}
                        <div className="px-5 py-3 shrink-0">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                                <input
                                    type="text"
                                    placeholder="Ism, username yoki email..."
                                    value={assignSearch}
                                    onChange={e => setAssignSearch(e.target.value)}
                                    autoFocus
                                    className="w-full h-10 pl-9 pr-4 rounded-xl bg-white/[0.05] border border-white/[0.08] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                                />
                            </div>
                        </div>

                        {/* Results */}
                        <div className="flex-1 overflow-y-auto px-5 pb-5">
                            {candidatesLoading && (
                                <div className="flex justify-center py-6">
                                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#3C50E0] border-t-transparent" />
                                </div>
                            )}
                            {!candidatesLoading && assignSearch.length > 1 && assignCandidates.length === 0 && (
                                <p className="text-center text-sm text-slate-600 py-8 font-bold">Foydalanuvchi topilmadi</p>
                            )}
                            {assignCandidates.length > 0 && (
                                <div className="space-y-1.5">
                                    {assignCandidates.map((u: any) => (
                                        <button
                                            key={u.id}
                                            onClick={() => assignMutation.mutate(u.id)}
                                            disabled={assignMutation.isPending}
                                            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.05] transition-colors text-left disabled:opacity-50"
                                        >
                                            <Avatar className="h-9 w-9 shrink-0">
                                                <AvatarImage src={u.avatar_url} />
                                                <AvatarFallback className="bg-white/[0.06] text-slate-400 font-black text-xs">
                                                    {u.full_name?.charAt(0) || "U"}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-bold text-slate-200 truncate">
                                                    {u.full_name || u.username}
                                                </p>
                                                <p className="text-[11px] text-slate-500 truncate">
                                                    @{u.username}
                                                </p>
                                            </div>
                                            <div className="h-7 w-7 rounded-lg bg-[#3C50E0]/10 border border-[#3C50E0]/20 flex items-center justify-center shrink-0">
                                                <CheckCircle className="h-3.5 w-3.5 text-[#3C50E0]" />
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}
                            {!assignSearch.trim() && (
                                <div className="flex flex-col items-center py-10 gap-2">
                                    <User className="h-8 w-8 text-slate-700" />
                                    <p className="text-sm text-slate-600 font-bold">Ism yoki email kiriting</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ── Demote confirm ────────────────────────────────────────────────── */}
            {demoteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl w-[calc(100%-2rem)] max-w-sm p-5 space-y-4 shadow-2xl">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center shrink-0">
                                <AlertTriangle className="h-5 w-5 text-red-500" />
                            </div>
                            <div>
                                <h3 className="font-black text-slate-100">Rolni olib tashlash</h3>
                                <p className="text-sm text-slate-500">{demoteTarget.full_name || demoteTarget.username}</p>
                            </div>
                        </div>
                        <p className="text-sm text-slate-500 leading-relaxed">
                            Bu foydalanuvchi supervisor panelga kirolmay qoladi. Barcha avvalgi log'lari saqlanib qoladi.
                        </p>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setDemoteTarget(null)}
                                className="flex-1 h-11 rounded-xl border border-white/[0.08] text-slate-400 text-sm font-bold"
                            >
                                Bekor
                            </button>
                            <button
                                onClick={() => demoteMutation.mutate(demoteTarget.id)}
                                disabled={demoteMutation.isPending}
                                className="flex-1 h-11 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-black disabled:opacity-50 transition-colors"
                            >
                                Rolni olish
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
