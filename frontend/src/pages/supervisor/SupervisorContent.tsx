import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supervisorService } from "@/services/api/supervisor";
import { Search, Trash2, Clock, FileVideo, Eye, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { LazyImage } from "@/components/ui/LazyImage";

const BLOCK_PRESETS = [
    { label: "1 soat", minutes: 60 }, { label: "6 soat", minutes: 360 },
    { label: "12 soat", minutes: 720 }, { label: "1 kun", minutes: 1440 },
    { label: "7 kun", minutes: 10080 },
];

function ContentActionDialog({ item, onClose }: { item: any; onClose: () => void }) {
    const qc = useQueryClient();
    const [tab, setTab] = useState<"block" | "delete">("block");
    const [reason, setReason] = useState("");
    const [duration, setDuration] = useState<number | null>(1440);
    const [customH, setCustomH] = useState("");
    const [customM, setCustomM] = useState("");
    const [useCustom, setUseCustom] = useState(false);

    const blockMutation = useMutation({
        mutationFn: () => {
            const mins = useCustom
                ? (parseInt(customH || "0") * 60) + parseInt(customM || "0")
                : duration;
            return supervisorService.blockContent({
                contentId: item.id, contentType: "product", durationMinutes: mins, reason
            });
        },
        onSuccess: () => { toast.success("Kontent vaqtinchalik bloklandi"); qc.invalidateQueries({ queryKey: ["supervisor-content"] }); onClose(); },
        onError: (e: any) => toast.error(e.message),
    });

    const deleteMutation = useMutation({
        mutationFn: () => supervisorService.deleteContent(item.id, "product", reason),
        onSuccess: () => { toast.success("Kontent o'chirildi"); qc.invalidateQueries({ queryKey: ["supervisor-content"] }); onClose(); },
        onError: (e: any) => toast.error(e.message),
    });

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-card border border-border rounded-2xl w-full max-w-md p-6 space-y-5 shadow-2xl animate-in zoom-in-95">
                <h3 className="font-black">Kontent nazorati</h3>
                <p className="text-sm text-muted-foreground -mt-3 truncate">{item.title}</p>

                {/* Tab */}
                <div className="flex rounded-xl bg-muted p-1 gap-1">
                    <button onClick={() => setTab("block")} className={cn("flex-1 rounded-lg py-2 text-xs font-bold transition-all", tab === "block" ? "bg-background shadow-sm" : "text-muted-foreground")}>
                        <Clock className="h-3.5 w-3.5 inline mr-1.5" />Vaqtinchalik blok
                    </button>
                    <button onClick={() => setTab("delete")} className={cn("flex-1 rounded-lg py-2 text-xs font-bold transition-all", tab === "delete" ? "bg-background shadow-sm text-destructive" : "text-muted-foreground")}>
                        <Trash2 className="h-3.5 w-3.5 inline mr-1.5" />Doimiy o'chirish
                    </button>
                </div>

                {tab === "block" && (
                    <div className="space-y-3">
                        <div className="flex flex-wrap gap-2">
                            {BLOCK_PRESETS.map((p) => (
                                <button key={p.label} onClick={() => { setDuration(p.minutes); setUseCustom(false); }}
                                    className={cn("px-3 py-1.5 rounded-lg text-xs font-bold border transition-all",
                                        !useCustom && duration === p.minutes ? "bg-amber-500 text-white border-amber-500" : "border-border text-muted-foreground hover:bg-muted"
                                    )}>
                                    {p.label}
                                </button>
                            ))}
                            <button onClick={() => setUseCustom(true)} className={cn("px-3 py-1.5 rounded-lg text-xs font-bold border transition-all",
                                useCustom ? "bg-amber-500 text-white border-amber-500" : "border-dashed border-border text-muted-foreground hover:bg-muted"
                            )}>Custom</button>
                        </div>
                        {useCustom && (
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <p className="text-[10px] text-muted-foreground mb-1 font-bold">Soat</p>
                                    <Input type="number" min={0} value={customH} onChange={e => setCustomH(e.target.value)} className="h-9 text-center" placeholder="0" />
                                </div>
                                <div>
                                    <p className="text-[10px] text-muted-foreground mb-1 font-bold">Daqiqa</p>
                                    <Input type="number" min={0} max={59} value={customM} onChange={e => setCustomM(e.target.value)} className="h-9 text-center" placeholder="0" />
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {tab === "delete" && (
                    <div className="bg-destructive/10 border border-destructive/20 rounded-xl p-3 flex gap-2.5">
                        <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                        <p className="text-xs text-destructive font-medium">Bu amal qaytarib bo'lmaydi. Kontent bazadan butunlay o'chiriladi.</p>
                    </div>
                )}

                <textarea placeholder="Sabab (ixtiyoriy)..." value={reason} onChange={e => setReason(e.target.value)} rows={2}
                    className="w-full px-3 py-2 rounded-xl bg-muted text-sm resize-none border-0 focus:outline-none focus:ring-2 focus:ring-primary" />

                <div className="flex gap-3">
                    <Button variant="outline" onClick={onClose} className="flex-1">Bekor</Button>
                    {tab === "block" ? (
                        <Button onClick={() => blockMutation.mutate()} disabled={blockMutation.isPending} className="flex-1 bg-amber-500 hover:bg-amber-600">
                            {blockMutation.isPending ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : "Bloklash"}
                        </Button>
                    ) : (
                        <Button variant="destructive" onClick={() => deleteMutation.mutate()} disabled={deleteMutation.isPending} className="flex-1">
                            {deleteMutation.isPending ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : "O'chirish"}
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function SupervisorContent() {
    const [search, setSearch] = useState("");
    const [selected, setSelected] = useState<any>(null);

    const { data: content = [], isLoading } = useQuery({
        queryKey: ["supervisor-content", search],
        queryFn: () => supervisorService.getContent({ search: search || undefined, limit: 50 }),
        staleTime: 15000,
    });

    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-2xl font-black tracking-tight">Kontent nazorati</h1>
                <p className="text-sm text-muted-foreground mt-1">Mahsulotlar, reels va postlarni boshqarish</p>
            </div>

            <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Kontent qidirish..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-10 rounded-xl" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {isLoading ? Array(8).fill(0).map((_, i) => (
                    <div key={i} className="bg-card border border-border rounded-2xl overflow-hidden animate-pulse">
                        <div className="aspect-video bg-muted" />
                        <div className="p-3 space-y-2">
                            <div className="h-4 bg-muted rounded w-3/4" />
                            <div className="h-3 bg-muted rounded w-1/2" />
                        </div>
                    </div>
                )) : content.map((item: any) => {
                    const media = item.media?.[0];
                    return (
                        <div key={item.id} className="bg-card border border-border rounded-2xl overflow-hidden group hover:shadow-lg transition-shadow">
                            <div className="relative aspect-video bg-muted overflow-hidden">
                                <LazyImage src={media?.url} alt={item.title} className="w-full h-full object-cover" objectFit="cover" />
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all" />
                            </div>
                            <div className="p-3 space-y-2">
                                <p className="text-sm font-bold line-clamp-1">{item.title}</p>
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <Eye className="h-3 w-3" />
                                    <span>{item.views || 0} ko'rish</span>
                                    <span>·</span>
                                    <span>{item.seller?.username || "Noma'lum"}</span>
                                </div>
                                <Button size="sm" variant="outline" onClick={() => setSelected(item)}
                                    className="w-full h-8 rounded-lg text-xs gap-1.5 border-red-500/30 text-red-500 hover:bg-red-500/10">
                                    <AlertTriangle className="h-3.5 w-3.5" />
                                    Nazorat
                                </Button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {selected && <ContentActionDialog item={selected} onClose={() => setSelected(null)} />}
        </div>
    );
}
