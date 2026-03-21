import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { cn } from "@/lib/utils";

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;
export type PageSize = typeof PAGE_SIZE_OPTIONS[number];

interface AdminPaginationProps {
    total: number;
    page: number;
    pageSize: PageSize;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: PageSize) => void;
    className?: string;
}

export function AdminPagination({
    total,
    page,
    pageSize,
    onPageChange,
    onPageSizeChange,
    className,
}: AdminPaginationProps) {
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const to = Math.min(page * pageSize, total);

    const goTo = (p: number) => {
        if (p < 1 || p > totalPages) return;
        onPageChange(p);
    };

    // Build page number list (always show first, last, current ± 1, with ellipsis)
    const getPages = (): (number | '...')[] => {
        if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
        const pages: (number | '...')[] = [];
        const left = Math.max(2, page - 1);
        const right = Math.min(totalPages - 1, page + 1);
        pages.push(1);
        if (left > 2) pages.push('...');
        for (let i = left; i <= right; i++) pages.push(i);
        if (right < totalPages - 1) pages.push('...');
        pages.push(totalPages);
        return pages;
    };

    return (
        <div className={cn("flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-white/[0.06]", className)}>
            {/* Info + Page size */}
            <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500 font-medium whitespace-nowrap">
                    {total === 0 ? "0 ta" : `${from}–${to} / ${total} ta`}
                </span>
                <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-600 font-medium">Ko'rsatish:</span>
                    <select
                        value={pageSize}
                        onChange={(e) => {
                            onPageSizeChange(Number(e.target.value) as PageSize);
                            onPageChange(1);
                        }}
                        className="bg-white/[0.05] border border-white/[0.08] text-slate-300 text-[12px] font-bold rounded-lg px-2 py-1 cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40"
                    >
                        {PAGE_SIZE_OPTIONS.map(s => (
                            <option key={s} value={s} className="bg-[#0e1829]">{s}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Page buttons */}
            <div className="flex items-center gap-1">
                <button
                    onClick={() => goTo(1)}
                    disabled={page === 1}
                    className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-200 hover:bg-white/[0.06] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                    <ChevronsLeft className="h-3.5 w-3.5" />
                </button>
                <button
                    onClick={() => goTo(page - 1)}
                    disabled={page === 1}
                    className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-200 hover:bg-white/[0.06] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                    <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                {getPages().map((p, i) =>
                    p === '...' ? (
                        <span key={`ellipsis-${i}`} className="h-8 w-8 flex items-center justify-center text-slate-600 text-xs">
                            ...
                        </span>
                    ) : (
                        <button
                            key={p}
                            onClick={() => goTo(p as number)}
                            className={cn(
                                "h-8 w-8 rounded-lg text-xs font-bold transition-all",
                                page === p
                                    ? "bg-[#3C50E0] text-white shadow-sm"
                                    : "text-slate-500 hover:text-slate-200 hover:bg-white/[0.06]"
                            )}
                        >
                            {p}
                        </button>
                    )
                )}

                <button
                    onClick={() => goTo(page + 1)}
                    disabled={page === totalPages}
                    className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-200 hover:bg-white/[0.06] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                    <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                    onClick={() => goTo(totalPages)}
                    disabled={page === totalPages}
                    className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-200 hover:bg-white/[0.06] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                    <ChevronsRight className="h-3.5 w-3.5" />
                </button>
            </div>
        </div>
    );
}
