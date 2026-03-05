import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supervisorService } from "@/services/api/supervisor";
import { useState } from "react";
import { DollarSign, CheckCircle, XCircle, Clock, Edit3, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { uz } from "date-fns/locale";

export default function SupervisorMonetization() {
    const qc = useQueryClient();
    const [statusFilter, setStatusFilter] = useState<'pending' | 'approved' | 'rejected' | undefined>('pending');
    const [editingCpv, setEditingCpv] = useState(false);
    const [postCpv, setPostCpv] = useState("");
    const [reelCpv, setReelCpv] = useState("");
    const [rejectTarget, setRejectTarget] = useState<any>(null);
    const [rejectReason, setRejectReason] = useState("");

    const { data: settings } = useQuery({
        queryKey: ["supervisor-platform-settings"],
        queryFn: () => supervisorService.getPlatformSettings(),
    });

    const { data: applications = [], isLoading } = useQuery({
        queryKey: ["supervisor-blogger-apps", statusFilter],
        queryFn: () => supervisorService.getBloggerApplications(statusFilter),
        staleTime: 15000,
    });

    const approveMutation = useMutation({
        mutationFn: ({ id, bloggerId }: { id: string; bloggerId: string }) =>
            supervisorService.approveBloggerApplication(id, bloggerId),
        onSuccess: () => { toast.success("Ariza tasdiqlandi!"); qc.invalidateQueries({ queryKey: ["supervisor-blogger-apps"] }); },
        onError: (e: any) => toast.error(e.message),
    });

    const rejectMutation = useMutation({
        mutationFn: ({ id }: { id: string }) => supervisorService.rejectBloggerApplication(id, rejectReason),
        onSuccess: () => { toast.success("Ariza rad etildi."); qc.invalidateQueries({ queryKey: ["supervisor-blogger-apps"] }); setRejectTarget(null); },
        onError: (e: any) => toast.error(e.message),
    });

    const cpvMutation = useMutation({
        mutationFn: async () => {
            if (postCpv) await supervisorService.updateCpvRate('post_ad', parseFloat(postCpv));
            if (reelCpv) await supervisorService.updateCpvRate('reel_boost', parseFloat(reelCpv));
        },
        onSuccess: () => { toast.success("CPV stavkalar yangilandi!"); setEditingCpv(false); qc.invalidateQueries({ queryKey: ["supervisor-platform-settings"] }); },
        onError: (e: any) => toast.error(e.message),
    });

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-black tracking-tight">Monetizatsiya</h1>
                <p className="text-sm text-muted-foreground mt-1">CPV stavkalar va blogger arizalar</p>
            </div>

            {/* CPV Settings */}
            <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="font-black">CPV Stavkalar</h2>
                        <p className="text-xs text-muted-foreground">Reklama uchun bir ko'rish narxi</p>
                    </div>
                    {!editingCpv ? (
                        <Button size="sm" variant="outline" onClick={() => {
                            setPostCpv(settings?.post_ad_cpv_rate?.toString() || "");
                            setReelCpv(settings?.reel_boost_cpv_rate?.toString() || "");
                            setEditingCpv(true);
                        }} className="gap-1.5 rounded-xl">
                            <Edit3 className="h-3.5 w-3.5" /> Tahrirlash
                        </Button>
                    ) : (
                        <div className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => setEditingCpv(false)} className="rounded-xl">Bekor</Button>
                            <Button size="sm" onClick={() => cpvMutation.mutate()} disabled={cpvMutation.isPending} className="rounded-xl gap-1.5">
                                <Save className="h-3.5 w-3.5" /> Saqlash
                            </Button>
                        </div>
                    )}
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div className="bg-muted/50 rounded-xl p-4">
                        <p className="text-xs text-muted-foreground font-bold mb-1">Post reklama CPV</p>
                        {editingCpv ? (
                            <Input type="number" value={postCpv} onChange={e => setPostCpv(e.target.value)}
                                className="h-9 font-bold" placeholder="0.00" />
                        ) : (
                            <p className="text-xl font-black text-primary">
                                {settings?.post_ad_cpv_rate ?? "—"} <span className="text-sm font-bold text-muted-foreground">so'm</span>
                            </p>
                        )}
                    </div>
                    <div className="bg-muted/50 rounded-xl p-4">
                        <p className="text-xs text-muted-foreground font-bold mb-1">Reel boost CPV</p>
                        {editingCpv ? (
                            <Input type="number" value={reelCpv} onChange={e => setReelCpv(e.target.value)}
                                className="h-9 font-bold" placeholder="0.00" />
                        ) : (
                            <p className="text-xl font-black text-primary">
                                {settings?.reel_boost_cpv_rate ?? "—"} <span className="text-sm font-bold text-muted-foreground">so'm</span>
                            </p>
                        )}
                    </div>
                </div>
            </div>

            {/* Blogger Applications */}
            <div className="space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-3">
                    <h2 className="font-black">Blogger Arizalar</h2>
                    <div className="flex gap-2">
                        {(['pending', 'approved', 'rejected'] as const).map(s => (
                            <button key={s} onClick={() => setStatusFilter(s)}
                                className={cn("px-3 py-1.5 rounded-lg text-xs font-bold border transition-all",
                                    statusFilter === s ? "bg-foreground text-background border-foreground" : "border-border text-muted-foreground hover:bg-muted"
                                )}>
                                {s === 'pending' ? 'Kutmoqda' : s === 'approved' ? 'Tasdiqlangan' : 'Rad etilgan'}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="bg-card border border-border rounded-2xl overflow-hidden">
                    {isLoading ? (
                        <div className="flex items-center justify-center py-16">
                            <div className="h-8 w-8 animate-spin rounded-full border-3 border-primary border-t-transparent" />
                        </div>
                    ) : applications.length === 0 ? (
                        <div className="py-16 text-center">
                            <DollarSign className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                            <p className="text-sm text-muted-foreground font-medium">Arizalar topilmadi</p>
                        </div>
                    ) : (
                        <div className="divide-y divide-border">
                            {applications.map((app: any) => (
                                <div key={app.id} className="flex items-center gap-4 px-4 py-3.5">
                                    <Avatar className="h-10 w-10 shrink-0">
                                        <AvatarImage src={app.blogger?.avatar_url} />
                                        <AvatarFallback className="font-black text-xs">{app.blogger?.full_name?.charAt(0) || "B"}</AvatarFallback>
                                    </Avatar>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-bold">{app.blogger?.full_name || app.blogger?.username}</p>
                                        <p className="text-xs text-muted-foreground truncate">
                                            @{app.blogger?.username} · {formatDistanceToNow(new Date(app.created_at), { addSuffix: true, locale: uz })}
                                        </p>
                                        {app.followers_count && <p className="text-xs text-muted-foreground">{app.followers_count?.toLocaleString()} ta obunachilar</p>}
                                    </div>
                                    {statusFilter === 'pending' && (
                                        <div className="flex gap-2 shrink-0">
                                            <Button size="sm" variant="outline" onClick={() => { setRejectTarget(app); setRejectReason(""); }}
                                                className="h-8 rounded-lg text-xs border-red-500/30 text-red-500 hover:bg-red-500/10">
                                                <XCircle className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button size="sm" onClick={() => approveMutation.mutate({ id: app.id, bloggerId: app.blogger_id })}
                                                disabled={approveMutation.isPending}
                                                className="h-8 rounded-lg text-xs bg-green-500 hover:bg-green-600 text-white">
                                                <CheckCircle className="h-3.5 w-3.5 mr-1" /> Tasdiqlash
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Reject Dialog */}
            {rejectTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-card border border-border rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-2xl animate-in zoom-in-95">
                        <h3 className="font-black">Arizani rad etish</h3>
                        <p className="text-sm text-muted-foreground">{rejectTarget.blogger?.full_name}</p>
                        <textarea placeholder="Rad etish sababi..." value={rejectReason} onChange={e => setRejectReason(e.target.value)} rows={3}
                            className="w-full px-3 py-2 rounded-xl bg-muted text-sm resize-none border-0 focus:outline-none focus:ring-2 focus:ring-primary" />
                        <div className="flex gap-3">
                            <Button variant="outline" onClick={() => setRejectTarget(null)} className="flex-1">Bekor</Button>
                            <Button variant="destructive" onClick={() => rejectMutation.mutate({ id: rejectTarget.id })} disabled={rejectMutation.isPending} className="flex-1">
                                Rad etish
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
