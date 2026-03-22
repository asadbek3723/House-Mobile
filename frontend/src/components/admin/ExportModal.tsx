import { useState, ElementType } from "react";
import { FileText, FileSpreadsheet, File, Download, X, Loader2, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { exportData, ExportFormat, ExportColumn } from "@/lib/exportUtils";

interface ExportModalProps {
    open: boolean;
    onClose: () => void;
    title: string;
    subtitle?: string;
    filename: string;
    columns: ExportColumn[];
    rows: Record<string, any>[];
}

const FORMAT_OPTIONS: {
    id: ExportFormat;
    label: string;
    ext: string;
    desc: string;
    Icon: ElementType;
    badge: string;
}[] = [
    {
        id: "excel",
        label: "Microsoft Excel",
        ext: ".xlsx",
        desc: "Jadvallar va filtrlar bilan ishlash uchun",
        Icon: FileSpreadsheet,
        badge: "XLSX",
    },
    {
        id: "pdf",
        label: "PDF Hujjat",
        ext: ".pdf",
        desc: "Chop etish va rasmiy taqdimot uchun",
        Icon: File,
        badge: "PDF",
    },
    {
        id: "doc",
        label: "Microsoft Word",
        ext: ".doc",
        desc: "Tahrirlash va izoh qo'shish uchun",
        Icon: FileText,
        badge: "DOC",
    },
];

export function ExportModal({
    open,
    onClose,
    title,
    subtitle,
    filename,
    columns,
    rows,
}: ExportModalProps) {
    const [selected, setSelected] = useState<ExportFormat | null>(null);
    const [loading, setLoading] = useState(false);
    const [done, setDone] = useState(false);

    if (!open) return null;

    const handleClose = () => {
        if (loading) return;
        setSelected(null);
        setDone(false);
        onClose();
    };

    const handleExport = async () => {
        if (!selected || loading) return;
        setLoading(true);
        try {
            await new Promise(r => setTimeout(r, 300));
            exportData({ title, subtitle, filename, columns, rows, format: selected });
            setDone(true);
            setTimeout(() => {
                handleClose();
            }, 1200);
        } catch {
            // silent
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/70 backdrop-blur-sm"
                onClick={handleClose}
            />

            {/* Modal */}
            <div className="relative w-full max-w-sm bg-[#0a1220] rounded-2xl border border-white/[0.07] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">

                {/* Header */}
                <div className="px-5 pt-5 pb-4 border-b border-white/[0.06]">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <h2 className="text-[14px] font-black text-slate-100 leading-tight tracking-tight">
                                Yuklab olish formati
                            </h2>
                            <div className="flex items-center gap-2 mt-1.5">
                                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">{title}</span>
                                <span className="h-3 w-px bg-white/[0.08]" />
                                <span className="text-[10px] font-bold text-slate-500">
                                    {rows.length} ta yozuv
                                </span>
                            </div>
                        </div>
                        <button
                            onClick={handleClose}
                            disabled={loading}
                            className="h-7 w-7 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] flex items-center justify-center transition-colors shrink-0 text-slate-600 hover:text-slate-400"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>

                {/* Format options */}
                <div className="p-3 space-y-1.5">
                    {FORMAT_OPTIONS.map(fmt => {
                        const isSelected = selected === fmt.id;
                        return (
                            <button
                                key={fmt.id}
                                onClick={() => !loading && setSelected(fmt.id)}
                                className={cn(
                                    "w-full flex items-center gap-3 px-3.5 py-3 rounded-xl border transition-all text-left",
                                    isSelected
                                        ? "border-white/[0.18] bg-white/[0.06]"
                                        : "border-white/[0.05] bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/[0.09]"
                                )}
                            >
                                {/* Icon */}
                                <div className={cn(
                                    "h-9 w-9 rounded-lg flex items-center justify-center shrink-0 border transition-all",
                                    isSelected
                                        ? "bg-white/[0.08] border-white/[0.12]"
                                        : "bg-white/[0.03] border-white/[0.06]"
                                )}>
                                    <fmt.Icon className={cn(
                                        "h-4 w-4 transition-colors",
                                        isSelected ? "text-slate-200" : "text-slate-500"
                                    )} />
                                </div>

                                {/* Info */}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-0.5">
                                        <span className={cn(
                                            "text-[12px] font-black transition-colors",
                                            isSelected ? "text-slate-100" : "text-slate-400"
                                        )}>
                                            {fmt.label}
                                        </span>
                                        <span className={cn(
                                            "text-[8px] font-black px-1.5 py-0.5 rounded font-mono tracking-wider border transition-colors",
                                            isSelected
                                                ? "text-slate-300 bg-white/[0.08] border-white/[0.12]"
                                                : "text-slate-600 bg-white/[0.03] border-white/[0.06]"
                                        )}>
                                            {fmt.badge}
                                        </span>
                                    </div>
                                    <p className={cn(
                                        "text-[10px] truncate transition-colors",
                                        isSelected ? "text-slate-500" : "text-slate-700"
                                    )}>{fmt.desc}</p>
                                </div>

                                {/* Radio */}
                                <div className={cn(
                                    "h-4 w-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-all",
                                    isSelected ? "border-slate-300" : "border-white/[0.12]"
                                )}>
                                    {isSelected && (
                                        <div className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                                    )}
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Footer */}
                <div className="px-3 pb-3">
                    <div className="flex items-center gap-2">
                        <button
                            onClick={handleClose}
                            disabled={loading}
                            className="flex-1 h-9 rounded-xl border border-white/[0.07] bg-white/[0.03] text-slate-500 text-[12px] font-bold hover:bg-white/[0.06] transition-colors disabled:opacity-50"
                        >
                            Bekor qilish
                        </button>
                        <button
                            onClick={handleExport}
                            disabled={!selected || loading || done}
                            className={cn(
                                "flex-[2] h-9 rounded-xl text-[12px] font-black flex items-center justify-center gap-2 transition-all",
                                selected && !done
                                    ? "bg-white/[0.10] hover:bg-white/[0.14] text-slate-100 border border-white/[0.12]"
                                    : done
                                    ? "bg-white/[0.06] text-slate-400 border border-white/[0.08]"
                                    : "bg-white/[0.03] text-slate-700 border border-white/[0.05] cursor-not-allowed"
                            )}
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    Yuklanmoqda...
                                </>
                            ) : done ? (
                                <>
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Yuklandi
                                </>
                            ) : (
                                <>
                                    <Download className="h-3.5 w-3.5" />
                                    Yuklab olish
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
