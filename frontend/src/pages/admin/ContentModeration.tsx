import { useState, useEffect } from "react";
import { contentModerationService } from "@/services/api/contentModeration";
import { ContentReport, ContentType, ReportStatus } from "@/types/marketing";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
    Shield, RefreshCw, AlertTriangle, CheckCircle, XCircle,
    Eye, Trash2, MessageSquare, Film, Star, ShoppingBag,
    User, Clock, X, Loader2
} from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { uz } from "date-fns/locale";
import { cn } from "@/lib/utils";

// ── Config maps ───────────────────────────────────────────────────────────────
const CONTENT_ICONS: Record<ContentType, typeof Film> = {
    story: Film, reel: Film, review: Star,
    product: ShoppingBag, comment: MessageSquare, user: User,
};
const CONTENT_LABELS: Record<ContentType, string> = {
    story: "Hikoya", reel: "Reel", review: "Sharh",
    product: "Mahsulot", comment: "Izoh", user: "Foydalanuvchi",
};
const REASON_LABELS: Record<string, string> = {
    spam: "Spam", inappropriate: "Nomaqbul kontent",
    harassment: "Bezovta qilish", fake: "Soxta",
    copyright: "Mualliflik huquqi", other: "Boshqa",
};
const STATUS_CONFIG: Record<ReportStatus, { label: string; color: string; bg: string; border: string; Icon: typeof CheckCircle }> = {
    pending:   { label: "Kutilmoqda",      color: "#F59E0B", bg: "bg-amber-500/10",  border: "border-amber-500/20",  Icon: AlertTriangle },
    reviewed:  { label: "Ko'rib chiqildi", color: "#3B82F6", bg: "bg-blue-500/10",   border: "border-blue-500/20",   Icon: Eye },
    resolved:  { label: "Hal qilindi",     color: "#10B981", bg: "bg-emerald-500/10",border: "border-emerald-500/20",Icon: CheckCircle },
    dismissed: { label: "Rad etildi",      color: "#64748B", bg: "bg-slate-500/10",  border: "border-slate-500/20",  Icon: XCircle },
};

const FILTER_TABS = [
    { key: "pending",   label: "Kutilmoqda" },
    { key: "reviewed",  label: "Ko'rib chiqildi" },
    { key: "resolved",  label: "Hal qilindi" },
    { key: "dismissed", label: "Rad etildi" },
    { key: "all",       label: "Hammasi" },
] as const;

// ── Main page ─────────────────────────────────────────────────────────────────
export default function ContentModeration() {
    const [reports, setReports] = useState<ContentReport[]>([]);
    const [stats, setStats] = useState({ total: 0, pending: 0, resolved: 0, dismissed: 0, byType: {} as Record<ContentType, number> });
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<ReportStatus | "all">("pending");
    const [selectedReport, setSelectedReport] = useState<ContentReport | null>(null);
    const [resolveNotes, setResolveNotes] = useState("");
    const [processing, setProcessing] = useState(false);

    useEffect(() => { loadData(); }, []);

    async function loadData() {
        setLoading(true);
        try {
            const [rep, st] = await Promise.all([
                contentModerationService.getAllReports(),
                contentModerationService.getReportStats(),
            ]);
            setReports(rep.reports);
            setStats(st);
        } catch { toast.error("Xatolik yuz berdi"); }
        finally { setLoading(false); }
    }

    async function handleResolve(report: ContentReport, status: "resolved" | "dismissed") {
        setProcessing(true);
        try {
            await contentModerationService.resolveReport(report.id, status, resolveNotes);
            toast.success(status === "resolved" ? "Hisobot hal qilindi" : "Hisobot rad etildi");
            setSelectedReport(null);
            setResolveNotes("");
            loadData();
        } catch { toast.error("Xatolik yuz berdi"); }
        finally { setProcessing(false); }
    }

    async function handleDeleteContent(report: ContentReport) {
        if (!confirm("Kontentni o'chirishni tasdiqlaysizmi?")) return;
        setProcessing(true);
        try {
            await contentModerationService.deleteContentAndResolve(
                report.content_type, report.content_id, "Kontent o'chirildi"
            );
            toast.success("Kontent o'chirildi");
            loadData();
        } catch { toast.error("O'chirishda xato"); }
        finally { setProcessing(false); }
    }

    const filtered = activeTab === "all" ? reports : reports.filter(r => r.status === activeTab);

    if (loading) {
        return (
            <div className="space-y-4 pb-6">
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-5">
                    <div className="h-6 w-48 bg-white/[0.06] rounded-lg animate-pulse mb-2" />
                    <div className="h-3 w-64 bg-white/[0.04] rounded animate-pulse" />
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 lg:gap-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="bg-[#0e1829] rounded-2xl border border-white/[0.06] p-4 animate-pulse h-20" />
                    ))}
                </div>
                {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="bg-[#0e1829] rounded-2xl border border-white/[0.06] p-4 animate-pulse h-24" />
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
                            <Shield className="h-5 w-5 text-[#3C50E0]" strokeWidth={2} />
                            <h1 className="text-xl font-black text-slate-100 tracking-tight">Kontent moderatsiyasi</h1>
                        </div>
                        <p className="text-slate-500 text-xs">Foydalanuvchilar shikoyatlarini ko'rib chiqing</p>
                    </div>
                    <button
                        onClick={loadData}
                        className="h-9 w-9 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-center transition-colors shrink-0"
                    >
                        <RefreshCw className="h-4 w-4 text-slate-400" />
                    </button>
                </div>

                {/* Stats 2×2 → 4-col on desktop */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 lg:gap-4">
                    {[
                        { label: "Kutilmoqda",  value: stats.pending,   Icon: AlertTriangle, color: "#F59E0B" },
                        { label: "Hal qilindi", value: stats.resolved,  Icon: CheckCircle,   color: "#10B981" },
                        { label: "Rad etildi",  value: stats.dismissed, Icon: XCircle,       color: "#64748B" },
                        { label: "Jami shikoyatlar", value: stats.total, Icon: Shield,       color: "#3C50E0" },
                    ].map(({ label, value, Icon, color }) => (
                        <div key={label} className="bg-white/[0.04] rounded-xl p-3 border border-white/[0.04]">
                            <div className="flex items-center gap-1.5 mb-1">
                                <Icon className="h-3.5 w-3.5" style={{ color }} strokeWidth={2.5} />
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider leading-none">{label}</span>
                            </div>
                            <p className="text-2xl font-black text-slate-100">{value}</p>
                        </div>
                    ))}
                </div>

                {/* Content type breakdown */}
                {Object.keys(stats.byType).length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                        {Object.entries(stats.byType).map(([type, count]) => {
                            const Icon = CONTENT_ICONS[type as ContentType] || Shield;
                            return (
                                <span key={type} className="flex items-center gap-1 bg-white/[0.05] border border-white/[0.06] rounded-lg px-2.5 py-1 text-[10px] font-black text-slate-400">
                                    <Icon className="h-3 w-3" />
                                    {CONTENT_LABELS[type as ContentType] || type}: <span className="text-slate-200">{count}</span>
                                </span>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Filter tabs — horizontal scroll */}
            <div className="flex gap-2 overflow-x-auto pb-0.5 scrollbar-none">
                {FILTER_TABS.map(tab => {
                    const count = tab.key === "all"
                        ? reports.length
                        : reports.filter(r => r.status === tab.key).length;
                    const active = activeTab === tab.key;
                    const isPending = tab.key === "pending" && stats.pending > 0;
                    return (
                        <button
                            key={tab.key}
                            onClick={() => setActiveTab(tab.key as any)}
                            className={cn(
                                "relative flex items-center gap-1.5 h-8 px-3 rounded-xl text-[11px] font-black whitespace-nowrap border transition-all shrink-0",
                                active
                                    ? "bg-[#3C50E0] border-[#3C50E0] text-white shadow-lg shadow-[#3C50E0]/20"
                                    : "bg-white/[0.04] border-white/[0.06] text-slate-500 hover:text-slate-300"
                            )}
                        >
                            {tab.label}
                            <span className={cn(
                                "text-[10px] px-1.5 py-0.5 rounded-full font-black",
                                active ? "bg-white/20" : isPending ? "bg-red-500 text-white" : "bg-white/[0.06]"
                            )}>
                                {count}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Report cards */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                {filtered.length === 0 ? (
                    <div className="flex flex-col items-center py-16 gap-3">
                        <div className="h-14 w-14 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                            <Shield className="h-7 w-7 text-slate-700" />
                        </div>
                        <p className="text-slate-600 font-bold text-sm">Shikoyatlar topilmadi</p>
                    </div>
                ) : (
                    <div className="divide-y divide-white/[0.04]">
                        {filtered.map(report => (
                            <ReportCard
                                key={report.id}
                                report={report}
                                onResolve={() => setSelectedReport(report)}
                                onDelete={() => handleDeleteContent(report)}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Resolve dialog */}
            <Dialog open={!!selectedReport} onOpenChange={o => { if (!o) { setSelectedReport(null); setResolveNotes(""); } }}>
                <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl bg-[#070d1a] border-white/[0.08] p-0 [&>button]:hidden">
                    <DialogHeader className="px-5 pt-5 pb-0">
                        <div className="flex items-center justify-between">
                            <DialogTitle className="text-base font-black text-slate-100">Shikoyatni ko'rib chiqish</DialogTitle>
                            <button
                                onClick={() => { setSelectedReport(null); setResolveNotes(""); }}
                                className="h-7 w-7 rounded-lg bg-white/[0.05] flex items-center justify-center text-slate-400"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </div>
                        {selectedReport && (
                            <p className="text-xs text-slate-500 mt-1">
                                {CONTENT_LABELS[selectedReport.content_type]} haqida shikoyat
                            </p>
                        )}
                    </DialogHeader>

                    {selectedReport && (
                        <div className="px-5 py-4 space-y-4">
                            {/* Report details */}
                            <div className="bg-white/[0.04] rounded-xl p-4 border border-white/[0.06] space-y-3">
                                <div>
                                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Sabab</p>
                                    <p className="text-sm font-bold text-slate-200">{REASON_LABELS[selectedReport.reason]}</p>
                                </div>
                                {selectedReport.details && (
                                    <div>
                                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Tafsilotlar</p>
                                        <p className="text-sm text-slate-400 leading-relaxed">{selectedReport.details}</p>
                                    </div>
                                )}
                                <div className="flex items-center gap-2 pt-1">
                                    <Avatar className="h-7 w-7">
                                        <AvatarImage src={selectedReport.reporter?.avatar_url} />
                                        <AvatarFallback className="bg-white/[0.06] text-slate-400 text-xs font-black">
                                            {selectedReport.reporter?.full_name?.charAt(0) || "?"}
                                        </AvatarFallback>
                                    </Avatar>
                                    <span className="text-xs text-slate-500 font-bold">{selectedReport.reporter?.full_name || "Noma'lum"}</span>
                                </div>
                            </div>

                            {/* Notes */}
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black uppercase tracking-widest text-slate-500">Qaror izohi (ixtiyoriy)</label>
                                <textarea
                                    value={resolveNotes}
                                    onChange={e => setResolveNotes(e.target.value)}
                                    placeholder="Qaror haqida izoh..."
                                    rows={3}
                                    className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-200 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                                />
                            </div>
                        </div>
                    )}

                    <div className="px-5 pb-5 flex gap-2">
                        <button
                            onClick={() => selectedReport && handleResolve(selectedReport, "dismissed")}
                            disabled={processing}
                            className="flex-1 h-11 rounded-xl border border-white/[0.08] text-slate-400 text-sm font-bold flex items-center justify-center gap-2 hover:border-red-500/40 hover:text-red-400 transition-colors disabled:opacity-50"
                        >
                            <XCircle className="h-4 w-4" />
                            Rad etish
                        </button>
                        <button
                            onClick={() => selectedReport && handleResolve(selectedReport, "resolved")}
                            disabled={processing}
                            className="flex-1 h-11 rounded-xl bg-[#3C50E0] hover:bg-[#3C50E0]/90 text-white text-sm font-black flex items-center justify-center gap-2 transition-all shadow-lg shadow-[#3C50E0]/20 disabled:opacity-50"
                        >
                            {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
                            Hal qilish
                        </button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}

// ── Report card ───────────────────────────────────────────────────────────────
function ReportCard({ report, onResolve, onDelete }: {
    report: ContentReport;
    onResolve: () => void;
    onDelete: () => void;
}) {
    const ContentIcon = CONTENT_ICONS[report.content_type] || Shield;
    const cfg = STATUS_CONFIG[report.status];

    return (
        <div className="p-4">
            {/* Top: reporter + time + status */}
            <div className="flex items-start gap-3 mb-3">
                <Avatar className="h-9 w-9 shrink-0">
                    <AvatarImage src={report.reporter?.avatar_url} />
                    <AvatarFallback className="bg-white/[0.06] text-slate-400 font-black text-xs">
                        {report.reporter?.full_name?.charAt(0) || "?"}
                    </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-[12px] font-black text-slate-200 truncate">
                            {report.reporter?.full_name || "Noma'lum"}
                        </p>
                        <span className={cn(
                            "flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border shrink-0",
                            cfg.bg, cfg.border
                        )} style={{ color: cfg.color }}>
                            <cfg.Icon className="h-2.5 w-2.5" />
                            {cfg.label}
                        </span>
                    </div>
                    <p className="text-[10px] text-slate-600 mt-0.5">
                        {formatDistanceToNow(new Date(report.created_at), { addSuffix: true, locale: uz })}
                    </p>
                </div>
            </div>

            {/* Type + reason badges */}
            <div className="flex items-center gap-2 mb-3 flex-wrap">
                <span className="flex items-center gap-1 bg-white/[0.05] border border-white/[0.06] rounded-lg px-2 py-1 text-[10px] font-black text-slate-400">
                    <ContentIcon className="h-3 w-3" />
                    {CONTENT_LABELS[report.content_type]}
                </span>
                <span className="bg-white/[0.05] border border-white/[0.06] rounded-lg px-2 py-1 text-[10px] font-black text-slate-400">
                    {REASON_LABELS[report.reason] || report.reason}
                </span>
            </div>

            {/* Details text */}
            {report.details && (
                <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed mb-3">
                    "{report.details}"
                </p>
            )}

            {/* Actions (only for pending) */}
            {report.status === "pending" && (
                <div className="flex items-center gap-2">
                    <button
                        onClick={onResolve}
                        className="flex-1 h-8 rounded-xl bg-[#3C50E0]/10 border border-[#3C50E0]/20 text-[#3C50E0] text-[11px] font-black flex items-center justify-center gap-1.5 hover:bg-[#3C50E0]/20 transition-colors"
                    >
                        <Eye className="h-3 w-3" />
                        Ko'rib chiqish
                    </button>
                    <button
                        onClick={onDelete}
                        className="h-8 px-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-[11px] font-black flex items-center justify-center gap-1.5 hover:bg-red-500/20 transition-colors"
                    >
                        <Trash2 className="h-3 w-3" />
                        O'chirish
                    </button>
                </div>
            )}
        </div>
    );
}
