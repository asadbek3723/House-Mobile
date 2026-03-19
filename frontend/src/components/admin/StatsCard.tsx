import { cn } from "@/lib/utils";
import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";

interface StatsCardProps {
    title: string;
    value: string | number;
    icon: LucideIcon;
    trend?: {
        value: string;
        positive: boolean;
        label?: string;
    };
    description?: string;
    color?: "indigo" | "emerald" | "amber" | "rose" | "sky" | "violet";
    footnote?: string;
}

const colorMap = {
    indigo: {
        bg: "bg-indigo-500/10",
        icon: "text-indigo-400",
        border: "border-indigo-500/20",
        glow: "shadow-indigo-500/5",
    },
    emerald: {
        bg: "bg-emerald-500/10",
        icon: "text-emerald-400",
        border: "border-emerald-500/20",
        glow: "shadow-emerald-500/5",
    },
    amber: {
        bg: "bg-amber-500/10",
        icon: "text-amber-400",
        border: "border-amber-500/20",
        glow: "shadow-amber-500/5",
    },
    rose: {
        bg: "bg-rose-500/10",
        icon: "text-rose-400",
        border: "border-rose-500/20",
        glow: "shadow-rose-500/5",
    },
    sky: {
        bg: "bg-sky-500/10",
        icon: "text-sky-400",
        border: "border-sky-500/20",
        glow: "shadow-sky-500/5",
    },
    violet: {
        bg: "bg-violet-500/10",
        icon: "text-violet-400",
        border: "border-violet-500/20",
        glow: "shadow-violet-500/5",
    },
};

export const StatsCard = ({
    title,
    value,
    icon: Icon,
    trend,
    description,
    color = "indigo",
    footnote,
}: StatsCardProps) => {
    const c = colorMap[color];

    return (
        <div className={cn(
            "relative overflow-hidden rounded-xl border bg-[#0e1829]/60 p-5 transition-all duration-200",
            "hover:bg-[#0e1829] hover:-translate-y-0.5 hover:shadow-xl",
            c.border, c.glow
        )}>
            {/* Subtle top gradient accent */}
            <div className={cn("absolute top-0 left-0 right-0 h-px opacity-50", c.bg)} />

            <div className="flex items-start justify-between mb-4">
                {/* Icon */}
                <div className={cn("h-9 w-9 rounded-lg flex items-center justify-center", c.bg)}>
                    <Icon className={cn("h-4.5 w-4.5", c.icon)} size={18} />
                </div>

                {/* Trend badge */}
                {trend && (
                    <div className={cn(
                        "flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-full",
                        trend.positive
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-rose-500/10 text-rose-400"
                    )}>
                        {trend.positive
                            ? <TrendingUp className="h-3 w-3" />
                            : <TrendingDown className="h-3 w-3" />
                        }
                        {trend.value}
                    </div>
                )}
            </div>

            {/* Value */}
            <div className="space-y-0.5">
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest">{title}</p>
                <p className="text-[28px] font-bold text-slate-100 tracking-tight leading-none">{value}</p>
            </div>

            {/* Footer */}
            {(description || footnote) && (
                <div className="mt-3 pt-3 border-t border-white/[0.05] flex items-center justify-between">
                    {description && (
                        <p className="text-[11px] text-slate-500">{description}</p>
                    )}
                    {trend?.label && (
                        <p className="text-[11px] text-slate-600">{trend.label}</p>
                    )}
                </div>
            )}
        </div>
    );
};
