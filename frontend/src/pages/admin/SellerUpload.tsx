import { useState, useCallback, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatPriceNumber } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";
import { productService } from "@/services/api/products";
import { handleError } from "@/lib/errorHandler";
import { aiProductAnalysisService } from "@/services/api/aiProductAnalysis";
import {
    ArrowLeft, ArrowRight, Check, Upload, X, Film, ImageIcon,
    DollarSign, Package, FileText, Tag, Hash, Bot, Sparkles,
    Layers, AlertTriangle, Info, Loader2, Eye, Store, Star,
    CheckCircle2, ChevronRight, Shield, Boxes, ChevronDown, ChevronUp
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useProductUpload } from "@/hooks/useProductUpload";

// ── Types ──────────────────────────────────────────────────────
interface MediaFile {
    file?: File;
    preview: string;
    type: 'image' | 'video';
    existingUrl?: string;
}

type Condition = 'new' | 'used_excellent' | 'used_good' | 'used_fair';

const CONDITIONS: { value: Condition; label: string; desc: string; color: string; icon: string }[] = [
    { value: 'new', label: 'Yangi', desc: "Ishlatilmagan, original qadoqda", color: 'emerald', icon: '\u2728' },
    { value: 'used_excellent', label: "A'lo darajada", desc: "95%+ holat, deyarli yangi", color: 'blue', icon: '\u2b50' },
    { value: 'used_good', label: "Yaxshi holat", desc: "Ishchi holat, ozgina iz bor", color: 'amber', icon: '\uD83D\uDC4D' },
    { value: 'used_fair', label: "Qoniqarli", desc: "Kop ishlatilgan, lekin ishlaydi", color: 'orange', icon: '\uD83D\uDD27' },
];
const CATEGORIES = [
    { id: "smartphones", label: "Smartfonlar", emoji: "📱" },
    { id: "laptops", label: "Noutbuklar", emoji: "💻" },
    { id: "tablets", label: "Planshetlar", emoji: "📟" },
    { id: "audio", label: "Audio", emoji: "🎧" },
    { id: "watches", label: "Soatlar", emoji: "⌚" },
    { id: "accessories", label: "Aksessuarlar", emoji: "🔌" },
    { id: "other", label: "Boshqa", emoji: "📦" },
];

const STEPS = [
    { id: 1, label: 'Media', icon: ImageIcon },
    { id: 2, label: 'Mahsulot', icon: FileText },
    { id: 3, label: 'Stok & Holat', icon: Boxes },
    { id: 4, label: 'AI Tahlil', icon: Bot },
    { id: 5, label: 'Tasdiqlash', icon: Eye },
];

const formSchema = z.object({
    title: z.string().min(5, "Kamida 5 ta belgi"),
    description: z.string().min(30, "Kamida 30 ta belgi bilan to'liq tavsiflang"),
    price: z.string().min(1).refine(v => Number(v) > 0, "Musbat son"),
    category: z.string().min(1, "Kategoriya tanlang"),
    currency: z.string(),
    brand: z.string().optional(),
    sku: z.string().optional(),
    weight: z.string().optional(),
});
type FormData = z.infer<typeof formSchema>;

function formatUZS(v: string) {
    return v.replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

// ── Step Bar ───────────────────────────────────────────────────
function StepBar({ current }: { current: number }) {
    return (
        <div className="flex items-center mb-8 overflow-x-auto gap-0 pb-1">
            {STEPS.map((s, i) => {
                const done = current > s.id;
                const active = current === s.id;
                return (
                    <div key={s.id} className="flex items-center flex-1 min-w-0">
                        <div className="flex flex-col items-center gap-1 shrink-0">
                            <div className={cn(
                                "w-9 h-9 rounded-full flex items-center justify-center border-2 text-xs font-black transition-all duration-300",
                                done && "bg-primary border-primary text-white shadow-lg shadow-primary/30",
                                active && "bg-background border-primary text-primary scale-110 shadow-md shadow-primary/20",
                                !done && !active && "bg-muted/30 border-border text-muted-foreground"
                            )}>
                                {done ? <Check className="h-4 w-4" /> : <s.icon className="h-3.5 w-3.5" />}
                            </div>
                            <span className={cn("text-[10px] font-semibold whitespace-nowrap hidden sm:block",
                                active ? "text-primary" : done ? "text-foreground" : "text-muted-foreground"
                            )}>{s.label}</span>
                        </div>
                        {i < STEPS.length - 1 && (
                            <div className={cn("flex-1 h-0.5 mx-1.5 mb-3 sm:mb-0 rounded-full transition-all duration-500",
                                current > s.id ? "bg-primary" : "bg-border"
                            )} />
                        )}
                    </div>
                );
            })}
        </div>
    );
}

// ── Drop Zone ──────────────────────────────────────────────────
function DropZone({ onFiles, accept, children, className }: {
    onFiles: (files: File[]) => void;
    accept: string;
    children: React.ReactNode;
    className?: string;
}) {
    const [drag, setDrag] = useState(false);
    return (
        <div
            className={cn("transition-all duration-200", drag && "scale-[1.01]", className)}
            onDragOver={e => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={e => {
                e.preventDefault();
                setDrag(false);
                const files = Array.from(e.dataTransfer.files).filter(f =>
                    accept.split(",").some(a => f.type.match(a.trim().replace("*", ".*")))
                );
                if (files.length) onFiles(files);
            }}
        >
            {children}
        </div>
    );
}

// ── Main Component ─────────────────────────────────────────────
export default function SellerUpload() {
    const { user } = useAuthStore();
    const navigate = useNavigate();
    const [step, setStep] = useState(1);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [priceDisplay, setPriceDisplay] = useState("");
    const [showAdvanced, setShowAdvanced] = useState(false);

    // Product fields
    const [condition, setCondition] = useState<Condition>('new');
    const [stockCount, setStockCount] = useState<number | null>(null);
    const [stockInput, setStockInput] = useState("");
    const [tags, setTags] = useState<string[]>([]);
    const [tagInput, setTagInput] = useState("");
    const [aiAnalysis, setAiAnalysis] = useState<{ suggested_categories: string[]; suggested_tags: string[]; condition_hint: string } | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    const { images, video, uploadProgress, setUploadProgress,
        imageInputRef, videoInputRef,
        handleImageSelect, handleVideoSelect, removeImage, removeVideo,
    } = useProductUpload();

    const { watch, setValue, handleSubmit, formState: { errors }, reset } = useForm<FormData>({
        resolver: async (values) => {
            const result = await formSchema.safeParseAsync(values);
            if (result.success) return { values: result.data, errors: {} };
            const errs: Record<string, { type: string; message: string }> = {};
            result.error.errors.forEach(e => {
                const f = e.path[0] as keyof FormData;
                if (f) errs[f] = { type: "validation", message: e.message };
            });
            return { values: {}, errors: errs };
        },
        defaultValues: { title: "", description: "", price: "", category: "", currency: "UZS", brand: "", sku: "", weight: "" },
    });

    const form = watch();

    useEffect(() => {
        if (!user || (user.role !== 'seller' && user.role !== 'super_admin')) {
            navigate('/seller/dashboard');
        }
    }, [user]);

    const handleImagesFromDrop = useCallback((files: File[]) => {
        const ev = { target: { files: Object.assign(files, { item: (i: number) => files[i] }) } } as unknown as React.ChangeEvent<HTMLInputElement>;
        handleImageSelect(ev);
    }, [handleImageSelect]);

    const handleVideoFromDrop = useCallback((files: File[]) => {
        const ev = { target: { files: files as unknown as FileList } } as React.ChangeEvent<HTMLInputElement>;
        handleVideoSelect(ev);
    }, [handleVideoSelect]);

    // Steps navigation
    const goNext = async () => {
        if (step === 1) {
            if (images.length === 0) { toast.error("Kamida 1 ta rasm qo'shing"); return; }
            if (!video) { toast.error("Reel video majburiy"); return; }
            setStep(2);
        } else if (step === 2) {
            if (!form.title.trim() || form.title.length < 5) { toast.error("Mahsulot nomini to'liq kiriting (kamida 5 belgi)"); return; }
            if (!form.description.trim() || form.description.length < 30) { toast.error("Tavsifni batafsil yozing (kamida 30 belgi)"); return; }
            if (!form.price || Number(form.price) <= 0) { toast.error("Narxni kiriting"); return; }
            if (!form.category) { toast.error("Kategoriyani tanlang"); return; }
            setStep(3);
        } else if (step === 3) {
            if (stockCount === null || stockCount <= 0) { toast.error("Stok sonini kiriting"); return; }
            setStep(4);
            // Trigger AI
            if (form.title.length > 3) {
                setIsAnalyzing(true);
                try {
                    const res = await aiProductAnalysisService.analyzeProduct(form.title, form.description);
                    setAiAnalysis(res);
                    if (res.suggested_tags.length > 0 && tags.length === 0) {
                        setTags(res.suggested_tags.slice(0, 5));
                    }
                } catch { /* ignore */ } finally { setIsAnalyzing(false); }
            }
        } else if (step === 4) {
            setStep(5);
        }
    };

    const handleFinalSubmit = handleSubmit(async (values) => {
        if (!user?.id) { toast.error("Iltimos tizimga kiring"); return; }
        if (stockCount === null || stockCount <= 0) { toast.error("Stok soni noto'g'ri"); return; }
        try {
            setIsSubmitting(true);
            setUploadProgress(0);
            const mediaUploads = [
                ...images.filter(i => i.file).map(i => ({ file: i.file as File, type: 'image' as const })),
                ...(video?.file ? [{ file: video.file, type: 'video' as const }] : []),
            ];
            const fullDescription = [
                values.description.trim(),
                values.sku ? `SKU: ${values.sku}` : '',
                values.weight ? `Og'irligi: ${values.weight}` : ''
            ].filter(Boolean).join('\n\n');

            await productService.createProduct({
                title: values.title.trim(),
                description: fullDescription,
                price: Number(values.price),
                category: values.category,
                currency: values.currency,
                inStock: stockCount > 0,
                stockCount,
                condition,
                tags,
                sellerId: user.id,
                brand: values.brand || undefined,
            }, mediaUploads, p => setUploadProgress(p));
            toast.success("Mahsulot muvaffaqiyatli joylandi! 🎉");
            navigate('/seller/inventory');
        } catch (err) {
            toast.error(handleError(err, 'SellerUpload').message);
        } finally {
            setIsSubmitting(false);
        }
    });

    const stockPercentage = stockCount !== null ? Math.min(100, (stockCount / (stockCount * 1.5)) * 100) : 0;
    const isLowStock = stockCount !== null && stockCount > 0 && stockCount < 3;

    return (
        <div className="min-h-screen pb-24 md:pb-12 pt-20 bg-gradient-to-br from-background via-background to-primary/3">
            <Helmet><title>Yangi Mahsulot — Sotuvchi Paneli</title></Helmet>

            {/* Ambient */}
            <div className="pointer-events-none fixed inset-0 -z-10">
                <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
                <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-blue-500/5 rounded-full blur-3xl" />
            </div>

            <div className="max-w-2xl mx-auto px-4 md:px-6">
                {/* Header */}
                <div className="flex items-center gap-3 mb-8">
                    <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="rounded-xl h-10 w-10">
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <div>
                        <h1 className="text-2xl font-black">Yangi Mahsulot Qo'shish</h1>
                        <p className="text-sm text-muted-foreground">Sotuvchi paneli — {user?.name}</p>
                    </div>
                    <Badge className="ml-auto bg-gradient-to-r from-primary to-blue-600 text-white border-0 font-bold">
                        <Shield className="h-3 w-3 mr-1" /> Seller
                    </Badge>
                </div>

                <StepBar current={step} />

                {/* ── STEP 1: Media ── */}
                {step === 1 && (
                    <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <ImageIcon className="h-5 w-5 text-primary" />
                                    Rasmlar <span className="text-muted-foreground font-normal text-sm">(kamida 1 ta, maks 6 ta)</span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="flex items-start gap-2 p-3 rounded-xl bg-blue-500/5 border border-blue-500/20">
                                    <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                                    <p className="text-xs text-blue-600 dark:text-blue-400">
                                        Barcha tomondan aniq va yorug' suratlar tushiring. Buyer ishonchi uchun kamida 3-4 ta rasm tavsiya etiladi.
                                    </p>
                                </div>
                                <DropZone accept="image/*" onFiles={handleImagesFromDrop}>
                                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                                        {images.map((img, i) => (
                                            <div key={i} className="relative aspect-square rounded-xl overflow-hidden group border border-border/40">
                                                <img src={img.preview} className="w-full h-full object-cover group-hover:scale-105 transition-transform" alt="" />
                                                <button onClick={() => removeImage(i)}
                                                    className="absolute top-1 right-1 w-6 h-6 bg-black/70 rounded-full flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <X className="h-3 w-3" />
                                                </button>
                                                {i === 0 && <div className="absolute bottom-0 left-0 right-0 bg-primary/80 text-white text-[9px] text-center py-0.5 font-bold">Asosiy</div>}
                                            </div>
                                        ))}
                                        {images.length < 6 && (
                                            <button onClick={() => imageInputRef.current?.click()}
                                                className="aspect-square rounded-xl border-2 border-dashed border-border/50 flex flex-col items-center justify-center gap-1 hover:border-primary hover:bg-primary/5 transition-all text-muted-foreground hover:text-primary">
                                                <ImageIcon className="h-6 w-6" />
                                                <span className="text-[10px] font-semibold">Qo'shish</span>
                                            </button>
                                        )}
                                    </div>
                                </DropZone>
                                {images.length === 0 && (
                                    <DropZone accept="image/*" onFiles={handleImagesFromDrop}
                                        className="rounded-xl border-2 border-dashed border-border/40 hover:border-primary/60 transition-all cursor-pointer p-8 text-center">
                                        <button onClick={() => imageInputRef.current?.click()} className="w-full">
                                            <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                                            <p className="text-sm font-semibold">Rasm yuklash yoki tashlang</p>
                                            <p className="text-xs text-muted-foreground mt-1">PNG, JPG — maks 10MB</p>
                                        </button>
                                    </DropZone>
                                )}
                                <input ref={imageInputRef} type="file" className="hidden" multiple accept="image/*" onChange={handleImageSelect} />
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Film className="h-5 w-5 text-rose-500" />
                                    Reel Video <span className="text-rose-500 font-bold">*</span>
                                    <span className="text-muted-foreground font-normal text-sm">(majburiy)</span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/5 border border-rose-500/20 mb-3">
                                    <AlertTriangle className="h-4 w-4 text-rose-500 mt-0.5 shrink-0" />
                                    <p className="text-xs text-rose-600 dark:text-rose-400">
                                        Qisqa va sifatli video mahsulot sotilish darajasini oshiradi. Tavsiya: 15-60 soniya, portret orientatsiyasi.
                                    </p>
                                </div>
                                {video ? (
                                    <div className="relative aspect-video rounded-xl overflow-hidden border border-border/40 bg-black group">
                                        <video src={video.preview} className="w-full h-full object-cover" controls />
                                        <button onClick={removeVideo}
                                            className="absolute top-2 right-2 w-8 h-8 bg-black/70 rounded-full flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity">
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>
                                ) : (
                                    <DropZone accept="video/*" onFiles={handleVideoFromDrop}>
                                        <button onClick={() => videoInputRef.current?.click()}
                                            className="w-full h-40 rounded-xl border-2 border-dashed border-border/40 hover:border-rose-500/60 hover:bg-rose-500/3 transition-all flex flex-col items-center justify-center gap-3 text-muted-foreground hover:text-rose-500 group">
                                            <Film className="h-8 w-8" />
                                            <div className="text-center">
                                                <p className="text-sm font-semibold">Video yuklash yoki tashlang</p>
                                                <p className="text-xs mt-0.5">MP4 — maks 50MB</p>
                                            </div>
                                        </button>
                                    </DropZone>
                                )}
                                <input ref={videoInputRef} type="file" className="hidden" accept="video/*" onChange={handleVideoSelect} />
                            </CardContent>
                        </Card>

                        <Button onClick={goNext} className="w-full h-12 rounded-xl font-bold gap-2 bg-gradient-to-r from-primary to-blue-600">
                            Davom etish <ArrowRight className="h-4 w-4" />
                        </Button>
                    </div>
                )}

                {/* ── STEP 2: Mahsulot ma'lumotlari ── */}
                {step === 2 && (
                    <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Tag className="h-5 w-5 text-blue-500" />
                                    Asosiy ma'lumotlar
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {/* Title */}
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Mahsulot nomi *</Label>
                                    <Input
                                        placeholder="Masalan: iPhone 16 Pro Max 256GB Natural Titanium"
                                        value={form.title}
                                        onChange={e => setValue("title", e.target.value)}
                                        className={cn("h-12 rounded-xl", errors.title && "border-destructive")}
                                    />
                                    {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
                                    <p className="text-xs text-muted-foreground">{form.title.length} belgi (kamida 5)</p>
                                </div>

                                {/* Brand */}
                                <div className="space-y-1.5">
                                    <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Brend (ixtiyoriy)</Label>
                                    <Input
                                        placeholder="Masalan: Apple, Samsung, Xiaomi..."
                                        value={form.brand || ""}
                                        onChange={e => setValue("brand", e.target.value)}
                                        className="h-11 rounded-xl"
                                    />
                                </div>

                                {/* Price & Currency */}
                                <div className="grid grid-cols-[1fr,auto] gap-3">
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Narxi *</Label>
                                        <div className="relative">
                                            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                            <Input
                                                placeholder="0"
                                                value={priceDisplay}
                                                onChange={e => {
                                                    const raw = e.target.value.replace(/\D/g, "");
                                                    setPriceDisplay(formatUZS(raw));
                                                    setValue("price", raw);
                                                }}
                                                className={cn("h-12 pl-9 rounded-xl font-mono", errors.price && "border-destructive")}
                                            />
                                        </div>
                                        {errors.price && <p className="text-xs text-destructive">{errors.price.message}</p>}
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Valyuta</Label>
                                        <div className="flex gap-2 h-12">
                                            {["UZS", "USD"].map(cur => (
                                                <button key={cur} type="button" onClick={() => setValue("currency", cur)}
                                                    className={cn("flex-1 rounded-xl text-sm font-black border-2 transition-all",
                                                        form.currency === cur ? "bg-primary/10 border-primary text-primary" : "border-border/40 text-muted-foreground hover:border-border"
                                                    )}>
                                                    {cur}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Advanced Settings Toggle */}
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="w-full h-12 rounded-xl text-muted-foreground hover:text-foreground flex items-center justify-between border border-dashed border-border/60 hover:border-border hover:bg-muted/10 transition-all font-semibold"
                                    onClick={() => setShowAdvanced(!showAdvanced)}
                                >
                                    <span>Qo'shimcha sozlamalar (ixtiyoriy)</span>
                                    {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                </Button>
                                {showAdvanced && (
                                    <div className="space-y-4 pt-4 border-t border-border animate-in slide-in-from-top-2 duration-300">
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">SKU (Artikul)</Label>
                                                <Input
                                                    placeholder="Masalan: AP-IP16PM-256"
                                                    value={form.sku || ""}
                                                    onChange={e => setValue("sku", e.target.value)}
                                                    className="h-11 rounded-xl"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Og'irligi (kg)</Label>
                                                <Input
                                                    placeholder="Masalan: 0.25"
                                                    value={form.weight || ""}
                                                    onChange={e => setValue("weight", e.target.value)}
                                                    className="h-11 rounded-xl"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Category */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Package className="h-5 w-5 text-violet-500" />
                                    Kategoriya *
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                    {CATEGORIES.map(cat => {
                                        const active = form.category === cat.id;
                                        return (
                                            <button key={cat.id} type="button" onClick={() => setValue("category", cat.id)}
                                                className={cn(
                                                    "flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-center relative",
                                                    active ? "border-primary bg-primary/8 shadow-lg shadow-primary/15" : "border-border/40 bg-muted/10 hover:border-border"
                                                )}>
                                                <span className="text-xl">{cat.emoji}</span>
                                                <span className={cn("text-[11px] font-bold leading-tight", active ? "text-primary" : "text-muted-foreground")}>
                                                    {cat.label}
                                                </span>
                                                {active && <div className="absolute top-1 right-1 w-3.5 h-3.5 bg-primary rounded-full flex items-center justify-center">
                                                    <Check className="h-2 w-2 text-white" />
                                                </div>}
                                            </button>
                                        );
                                    })}
                                </div>
                                {errors.category && <p className="text-xs text-destructive mt-2">{errors.category.message}</p>}
                            </CardContent>
                        </Card>

                        {/* Description */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <FileText className="h-5 w-5 text-emerald-500" />
                                    Batafsil tavsif *
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 space-y-1">
                                    <p className="text-xs font-bold text-amber-600 dark:text-amber-400">Sotuvchi sifatida to'liq ma'lumot bering:</p>
                                    <ul className="text-xs text-amber-600 dark:text-amber-400 space-y-0.5 list-disc list-inside">
                                        <li>Texnik xususiyatlar (RAM, xotira, protsessor)</li>
                                        <li>Kamera va batareya haqida</li>
                                        <li>Qancha vaqt ishlatilgan (agar ishlatilgan bo'lsa)</li>
                                        <li>Komplektatsiya: qutilar, zaryadlagich va h.k.</li>
                                    </ul>
                                </div>
                                <Textarea
                                    placeholder="Mahsulot haqida batafsil yozing..."
                                    value={form.description}
                                    onChange={e => setValue("description", e.target.value)}
                                    className={cn("min-h-[180px] resize-none rounded-xl text-sm", errors.description && "border-destructive")}
                                />
                                <div className="flex justify-between">
                                    {errors.description && <p className="text-xs text-destructive">{errors.description.message}</p>}
                                    <p className={cn("text-xs ml-auto", form.description.length < 30 ? "text-amber-500" : "text-muted-foreground")}>
                                        {form.description.length} belgi (kamida 30)
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        <div className="flex gap-3">
                            <Button variant="outline" onClick={() => setStep(1)} className="flex-1 h-12 rounded-xl border-2">
                                <ArrowLeft className="h-4 w-4 mr-2" /> Orqaga
                            </Button>
                            <Button onClick={goNext} className="flex-1 h-12 rounded-xl font-bold gap-2 bg-gradient-to-r from-primary to-blue-600">
                                Davom etish <ArrowRight className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                )}

                {/* ── STEP 3: Stok & Holat ── */}
                {step === 3 && (
                    <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
                        {/* Stock Count */}
                        <Card className={cn(isLowStock && "border-amber-500/50")}>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Boxes className="h-5 w-5 text-indigo-500" />
                                    Stok — nechta mavjud? *
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="p-3 rounded-xl bg-indigo-500/5 border border-indigo-500/20">
                                    <p className="text-xs text-indigo-600 dark:text-indigo-400">
                                        Ombordagi aniq soni kiriting. Buyurtma qilinganda avtomatik kamayadi. 3 tadan kam qolganda ogohlantirish keladi.
                                    </p>
                                </div>
                                <div className="space-y-2">
                                    <div className="flex gap-3">
                                        <div className="flex-1 relative">
                                            <Layers className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                                            <Input
                                                type="number"
                                                min={1}
                                                max={9999}
                                                placeholder="Mas: 10"
                                                value={stockInput}
                                                onChange={e => {
                                                    setStockInput(e.target.value);
                                                    const n = parseInt(e.target.value);
                                                    setStockCount(isNaN(n) || n <= 0 ? null : n);
                                                }}
                                                className="h-14 pl-10 text-xl font-black rounded-xl text-center"
                                            />
                                        </div>
                                        <div className="flex flex-col gap-1">
                                            {[1, 5, 10, 50].map(n => (
                                                <button key={n} type="button"
                                                    onClick={() => { setStockInput(n.toString()); setStockCount(n); }}
                                                    className={cn("w-14 h-[calc(14px+0.75rem)] px-2 rounded-lg text-xs font-bold border transition-all",
                                                        stockCount === n ? "bg-primary/10 border-primary text-primary" : "border-border/40 hover:border-border text-muted-foreground"
                                                    )}>
                                                    {n}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {stockCount !== null && stockCount > 0 && (
                                        <div className={cn("p-3 rounded-xl flex items-center gap-3",
                                            isLowStock ? "bg-amber-500/10 border border-amber-500/30" : "bg-emerald-500/10 border border-emerald-500/30")}>
                                            {isLowStock ? (
                                                <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
                                            ) : (
                                                <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                                            )}
                                            <div>
                                                <p className={cn("text-sm font-bold", isLowStock ? "text-amber-600" : "text-emerald-600")}>
                                                    {stockCount} ta mahsulot mavjud
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {isLowStock ? "Ogohlantirish: kam qoldi!" : "Inventarda yetarli"}
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Condition */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Star className="h-5 w-5 text-amber-500" />
                                    Mahsulot holati *
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2">
                                    {CONDITIONS.map(opt => {
                                        const active = condition === opt.value;
                                        return (
                                            <button key={opt.value} type="button" onClick={() => setCondition(opt.value)}
                                                className={cn(
                                                    "w-full flex items-center gap-3 p-4 rounded-xl border-2 transition-all text-left",
                                                    active ? `border-${opt.color}-500 bg-${opt.color}-500/8` : "border-border/40 hover:border-border"
                                                )}>
                                                <span className="text-2xl">{opt.icon}</span>
                                                <div className="flex-1">
                                                    <p className={cn("font-bold text-sm", active && `text-${opt.color}-600 dark:text-${opt.color}-400`)}>
                                                        {opt.label}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">{opt.desc}</p>
                                                </div>
                                                {active && <CheckCircle2 className={cn("h-5 w-5 shrink-0", `text-${opt.color}-500`)} />}
                                            </button>
                                        );
                                    })}
                                </div>
                            </CardContent>
                        </Card>

                        <div className="flex gap-3">
                            <Button variant="outline" onClick={() => setStep(2)} className="flex-1 h-12 rounded-xl border-2">
                                <ArrowLeft className="h-4 w-4 mr-2" /> Orqaga
                            </Button>
                            <Button onClick={goNext} className="flex-1 h-12 rounded-xl font-bold gap-2 bg-gradient-to-r from-primary to-blue-600">
                                AI Tahlil <ArrowRight className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                )}

                {/* ── STEP 4: AI Analysis & Tags ── */}
                {step === 4 && (
                    <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
                        <Card className="border-violet-500/30 bg-gradient-to-br from-violet-500/5 to-purple-500/5">
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    {isAnalyzing ? <Loader2 className="h-5 w-5 text-violet-500 animate-spin" /> : <Bot className="h-5 w-5 text-violet-500" />}
                                    AI Tahlil
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {isAnalyzing ? (
                                    <div className="text-center py-8 space-y-3">
                                        <Loader2 className="h-10 w-10 mx-auto text-violet-500 animate-spin" />
                                        <p className="text-sm font-semibold text-muted-foreground">Mahsulot tahlil qilinmoqda...</p>
                                    </div>
                                ) : aiAnalysis ? (
                                    <div className="space-y-3">
                                        {aiAnalysis.condition_hint && (
                                            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                                                <p className="text-xs text-emerald-600 font-semibold">{aiAnalysis.condition_hint}</p>
                                            </div>
                                        )}
                                        {aiAnalysis.suggested_categories.length > 0 && (
                                            <div>
                                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-2">AI kategoriya taklifi</p>
                                                <div className="flex flex-wrap gap-2">
                                                    {aiAnalysis.suggested_categories.map(cat => (
                                                        <button key={cat} type="button" onClick={() => setValue("category", cat)}
                                                            className={cn("px-3 py-1 rounded-full text-xs font-semibold border transition-all",
                                                                form.category === cat ? "bg-violet-500/10 border-violet-500 text-violet-600" : "border-border/40 text-muted-foreground hover:border-violet-400"
                                                            )}>
                                                            {cat}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground text-center py-4">AI tahlil tayyorlanmoqda...</p>
                                )}
                            </CardContent>
                        </Card>

                        {/* Tags */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Hash className="h-5 w-5 text-blue-500" />
                                    Teglar (ixtiyoriy)
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="flex flex-wrap gap-2">
                                    {tags.map(tag => (
                                        <span key={tag} className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-semibold border border-blue-500/20">
                                            #{tag}
                                            <button onClick={() => setTags(tags.filter(t => t !== tag))} className="hover:text-red-500 transition-colors">
                                                <X className="h-3 w-3" />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                                <div className="flex gap-2">
                                    <Input
                                        placeholder="Teg qo'shish (Enter yoki ',' bosing)"
                                        value={tagInput}
                                        onChange={e => setTagInput(e.target.value)}
                                        onKeyDown={e => {
                                            if ((e.key === "Enter" || e.key === ",") && tagInput.trim()) {
                                                e.preventDefault();
                                                const newTag = tagInput.trim().replace(/^#/, "");
                                                if (newTag && !tags.includes(newTag) && tags.length < 10) setTags([...tags, newTag]);
                                                setTagInput("");
                                            }
                                        }}
                                        className="rounded-xl h-10"
                                    />
                                    <Button type="button" size="sm" variant="outline" className="h-10 rounded-xl"
                                        onClick={() => {
                                            const t = tagInput.trim().replace(/^#/, "");
                                            if (t && !tags.includes(t) && tags.length < 10) setTags([...tags, t]);
                                            setTagInput("");
                                        }}>
                                        Qo'sh
                                    </Button>
                                </div>
                                <p className="text-xs text-muted-foreground">{tags.length}/10 teg</p>
                            </CardContent>
                        </Card>

                        <div className="flex gap-3">
                            <Button variant="outline" onClick={() => setStep(3)} className="flex-1 h-12 rounded-xl border-2">
                                <ArrowLeft className="h-4 w-4 mr-2" /> Orqaga
                            </Button>
                            <Button onClick={goNext} className="flex-1 h-12 rounded-xl font-bold gap-2 bg-gradient-to-r from-primary to-blue-600">
                                Ko'rib chiqish <ArrowRight className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                )}

                {/* ── STEP 5: Preview & Confirm ── */}
                {step === 5 && (
                    <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
                        {/* Summary card */}
                        <Card className="border-emerald-500/30 bg-gradient-to-br from-emerald-500/5 to-teal-500/5">
                            <CardContent className="pt-6 space-y-4">
                                {images[0] && (
                                    <div className="aspect-square max-w-[200px] mx-auto rounded-2xl overflow-hidden border border-border/40">
                                        <img src={images[0].preview} className="w-full h-full object-cover" alt="" />
                                    </div>
                                )}
                                <div className="text-center">
                                    <h2 className="font-black text-lg">{form.title}</h2>
                                    <p className="text-2xl font-black text-primary mt-1">
                                        {formatPriceNumber(Number(form.price))} <span className="text-sm font-normal text-muted-foreground">{form.currency}</span>
                                    </p>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    {[
                                        { label: "Kategoriya", value: CATEGORIES.find(c => c.id === form.category)?.label || form.category },
                                        { label: "Holat", value: CONDITIONS.find(c => c.value === condition)?.label || condition },
                                        { label: "Stok", value: `${stockCount} ta`, highlight: isLowStock },
                                        { label: "Video", value: video ? "✅ Tayyor" : "❌ Yo'q" },
                                        { label: "Rasmlar", value: `${images.length} ta` },
                                        { label: "Teglar", value: tags.length > 0 ? `${tags.length} ta` : "Yo'q" },
                                    ].map(item => (
                                        <div key={item.label} className={cn("p-3 rounded-xl border", item.highlight ? "bg-amber-500/10 border-amber-500/30" : "bg-background border-border/40")}>
                                            <p className="text-xs text-muted-foreground">{item.label}</p>
                                            <p className={cn("font-bold text-sm", item.highlight && "text-amber-600")}>{item.value}</p>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        {uploadProgress > 0 && uploadProgress < 100 && (
                            <div className="space-y-2">
                                <div className="flex justify-between text-xs text-muted-foreground">
                                    <span>Yuklanmoqda...</span>
                                    <span>{uploadProgress}%</span>
                                </div>
                                <Progress value={uploadProgress} className="h-2" />
                            </div>
                        )}

                        <div className="flex gap-3">
                            <Button variant="outline" onClick={() => setStep(4)} className="flex-1 h-12 rounded-xl border-2" disabled={isSubmitting}>
                                <ArrowLeft className="h-4 w-4 mr-2" /> Orqaga
                            </Button>
                            <Button
                                onClick={handleFinalSubmit}
                                disabled={isSubmitting}
                                className="flex-1 h-12 rounded-xl font-bold gap-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:opacity-90"
                            >
                                {isSubmitting ? (
                                    <><Loader2 className="h-4 w-4 animate-spin" /> Yuklanmoqda...</>
                                ) : (
                                    <><CheckCircle2 className="h-4 w-4" /> Joylash</>
                                )}
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
