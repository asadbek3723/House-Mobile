import { useQuery } from "@tanstack/react-query";
import { supervisorService } from "@/services/api/supervisor";
import { ClipboardList, Shield, ShieldOff, Trash2, RotateCcw, DollarSign, CheckCircle, XCircle, Edit } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { uz } from "date-fns/locale";

const ACTION_ICONS: Record<string, any> = {
    block_user: Shield, unblock_user: ShieldOff,
    delete_content: Trash2, block_content: Shield, unblock_content: ShieldOff,
    cancel_order: RotateCcw, approve_blogger: CheckCircle, reject_blogger: XCircle,
    update_cpv_rate: Edit,
};

const ACTION_LABELS: Record<string, string> = {
    block_user: "Foydalanuvchi bloklandi",
    unblock_user: "Block olib tashlandi",
    delete_content: "Kontent o'chirildi",
    block_content: "Kontent bloklandi",
    unblock_content: "Kontent bloki olib tashlandi",
    cancel_order: "Buyurtma bekor qilindi",
    approve_blogger: "Blogger ariza tasdiqlandi",
    reject_blogger: "Blogger ariza rad etildi",
    update_cpv_rate: "CPV stavka yangilandi",
};

const ACTION_COLORS: Record<string, string> = {
    block_user: "text-red-500 bg-red-500/10",
    unblock_user: "text-green-500 bg-green-500/10",
    delete_content: "text-red-500 bg-red-500/10",
    block_content: "text-orange-500 bg-orange-500/10",
    unblock_content: "text-green-500 bg-green-500/10",
    cancel_order: "text-yellow-500 bg-yellow-500/10",
    approve_blogger: "text-green-500 bg-green-500/10",
    reject_blogger: "text-red-500 bg-red-500/10",
    update_cpv_rate: "text-blue-500 bg-blue-500/10",
};

export default function SupervisorAuditLog() {
    const { data: logs = [], isLoading } = useQuery({
        queryKey: ["supervisor-audit-logs"],
        queryFn: () => supervisorService.getMyAuditLogs({ limit: 100 }),
        staleTime: 10000,
        refetchInterval: 30000,
    });

    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-2xl font-black tracking-tight">Harakatlarim</h1>
                <p className="text-sm text-muted-foreground mt-1">
                    Barcha amallaringiz tarixi · Jami: <span className="font-bold text-foreground">{logs.length}</span> ta
                </p>
            </div>

            {isLoading ? (
                <div className="flex items-center justify-center py-20">
                    <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
                </div>
            ) : logs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 text-center">
                    <ClipboardList className="h-14 w-14 text-muted-foreground/30 mb-4" />
                    <h2 className="font-black text-lg">Harakatlar yo'q</h2>
                    <p className="text-sm text-muted-foreground mt-1">Hali hech qanday amal bajarmadilingiz</p>
                </div>
            ) : (
                <div className="bg-card border border-border rounded-2xl overflow-hidden">
                    <div className="divide-y divide-border">
                        {logs.map((log: any) => {
                            const Icon = ACTION_ICONS[log.action_type] || ClipboardList;
                            const colorClass = ACTION_COLORS[log.action_type] || "text-muted-foreground bg-muted";
                            const isReverted = !!log.reverted_by;

                            return (
                                <div key={log.id} className={cn(
                                    "flex items-start gap-4 px-4 py-4 hover:bg-muted/20 transition-colors",
                                    isReverted && "opacity-60"
                                )}>
                                    <div className={cn("h-9 w-9 rounded-xl flex items-center justify-center shrink-0", colorClass)}>
                                        <Icon className="h-4 w-4" />
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                            <p className="text-sm font-bold">
                                                {ACTION_LABELS[log.action_type] || log.action_type}
                                            </p>
                                            {isReverted && (
                                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                                                    Admin bekor qildi
                                                </span>
                                            )}
                                            {log.expires_at && !isReverted && (
                                                <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                                    {new Date(log.expires_at) > new Date()
                                                        ? `${formatDistanceToNow(new Date(log.expires_at), { locale: uz })} qoldi`
                                                        : "Muddat tugadi"
                                                    }
                                                </span>
                                            )}
                                        </div>

                                        {log.reason && (
                                            <p className="text-xs text-muted-foreground mb-0.5">
                                                Sabab: "{log.reason}"
                                            </p>
                                        )}
                                        {log.target_meta && (
                                            <p className="text-xs text-muted-foreground truncate">
                                                {JSON.stringify(log.target_meta).slice(0, 80)}
                                            </p>
                                        )}
                                        {isReverted && log.revert_reason && (
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                Bekor qilish sababi: "{log.revert_reason}"
                                            </p>
                                        )}
                                        <p className="text-[11px] text-muted-foreground/70 mt-1">
                                            {log.created_at ? formatDistanceToNow(new Date(log.created_at), { addSuffix: true, locale: uz }) : ""}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
