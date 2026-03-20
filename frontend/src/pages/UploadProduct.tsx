import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
    ArrowLeft, ArrowRight, X, Film, ImageIcon, Sparkles,
    Bot, Check, AlertCircle, Info, MapPin, Package, Truck,
    ShieldCheck, ChevronDown, Plus, Trash2, Hash,
    Smartphone, Laptop, Headphones, Watch, Cable, Tablet,
    Send, Loader2,
} from "lucide-react";
import { productService } from "@/services/api/products";
import { postService } from "@/services/api/posts";
import { useAuthStore } from "@/store/authStore";
import { useCurrencyStore } from "@/store/currencyStore";
import {
    aiProductAnalysisService,
    calculateCompleteness,
    CONDITION_OPTIONS,
    UZBEK_CITIES,
    ELECTRONICS_BRANDS,
} from "@/services/api/aiProductAnalysis";
import { imageFileSchema, videoFileSchema } from "@/lib/validation";
import { sanitizeFilename } from "@/lib/sanitize";
import { useProfileGuard } from "@/hooks/useProfileGuard";
import type { ProductCondition } from "@/types/product";

// ── Types ─────────────────────────────────────────────────

interface MediaFile {
    file?: File;
    preview: string;
    type: "image" | "video";
    existingUrl?: string;
    analyzing?: boolean;
}

interface SpecRow { key: string; value: string }

interface ProductFormData {
    title: string;
    description: string;
    category: string;
    brand: string;
    model: string;
    condition: ProductCondition;
    price: string;
    priceMin: string;
    priceMax: string;
    usePriceRange: boolean;
    currency: string;
    inStock: boolean;
    stockCount: string;
    location: string;
    warranty: string;
    deliveryAvailable: boolean;
    deliveryPrice: string;
    tags: string[];
    specs: SpecRow[];
}

// ── Constants ──────────────────────────────────────────────

const CATEGORIES = [
    { value: "smartphones", label: "Smartfonlar", icon: Smartphone },
    { value: "laptops", label: "Noutbuklar", icon: Laptop },
    { value: "audio", label: "Audio", icon: Headphones },
    { value: "watches", label: "Soatlar", icon: Watch },
    { value: "accessories", label: "Aksesuar", icon: Cable },
    { value: "tablets", label: "Planshetlar", icon: Tablet },
    { value: "other", label: "Boshqa", icon: Package },
];

const CURRENCIES = ["UZS", "USD", "EUR", "RUB"];

// Dark-mode safe color map for condition options
const CONDITION_ACTIVE_MAP: Record<string, string> = {
    emerald: "border-emerald-500 bg-emerald-500/10",
    blue:    "border-blue-500 bg-blue-500/10",
    amber:   "border-amber-500 bg-amber-500/10",
    orange:  "border-orange-500 bg-orange-500/10",
};
const CONDITION_TEXT_MAP: Record<string, string> = {
    emerald: "text-emerald-400",
    blue:    "text-blue-400",
    amber:   "text-amber-400",
    orange:  "text-orange-400",
};

const SELLER_STEPS = ["Media", "Ma'lumot", "Batafsil", "AI tahlil", "Tasdiqlash"];
const USER_STEPS = ["Media", "Ma'lumot", "Tasdiqlash"];

// ── Main Component ─────────────────────────────────────────

export default function UploadProduct() {
    useProfileGuard();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const { user } = useAuthStore();
    const { selectedCurrency } = useCurrencyStore();

    const isSeller = user?.role === "seller" || user?.role === "super_admin";
    const isNewsTab = params.get("tab") === "news";

    const STEPS = isSeller ? SELLER_STEPS : USER_STEPS;
    const TOTAL = STEPS.length;

    // ── State ─────────────────────────────────────────────
    const [step, setStep] = useState(1);
    const [submitting, setSubmitting] = useState(false);
    const [uploadPct, setUploadPct] = useState(0);

    // Media
    const [images, setImages] = useState<MediaFile[]>([]);
    const [video, setVideo] = useState<MediaFile | null>(null);
    const imgRef = useRef<HTMLInputElement>(null);
    const vidRef = useRef<HTMLInputElement>(null);

    // Form
    const [form, setForm] = useState<ProductFormData>({
        title: "", description: "", category: "", brand: "", model: "",
        condition: "new", price: "", priceMin: "", priceMax: "",
        usePriceRange: false, currency: selectedCurrency, inStock: true,
        stockCount: "", location: "", warranty: "", deliveryAvailable: false,
        deliveryPrice: "", tags: [], specs: [{ key: "", value: "" }],
    });

    // Tags
    const [tagInput, setTagInput] = useState("");

    // AI
    const [aiLoading, setAiLoading] = useState(false);
    const [aiApplied, setAiApplied] = useState(false);
    const [aiSuggestions, setAiSuggestions] = useState<{
        categories: string[];
        tags: string[];
        conditionHint: string;
        priceHint?: string;
        brand?: string;
        model?: string;
    } | null>(null);

    // Completeness
    const completeness = calculateCompleteness({
        title: form.title,
        description: form.description,
        price: form.usePriceRange ? form.priceMin : form.price,
        priceMin: form.usePriceRange ? form.priceMin : undefined,
        priceMax: form.usePriceRange ? form.priceMax : undefined,
        category: form.category,
        brand: form.brand,
        model: form.model,
        condition: form.condition,
        tags: form.tags,
        location: form.location,
        warranty: form.warranty,
        specs: Object.fromEntries(
            form.specs.filter(s => s.key && s.value).map(s => [s.key, s.value])
        ),
        imageCount: images.length,
        hasVideo: !!video,
        isSeller,
    });

    // ── Sync currency ──────────────────────────────────────
    useEffect(() => {
        setForm(f => ({ ...f, currency: selectedCurrency }));
    }, [selectedCurrency]);

    // ── Image upload & AI ──────────────────────────────────
    const handleImgSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files ?? []);
        const MAX = isSeller ? 15 : 5;

        const valid: MediaFile[] = [];
        for (const file of files) {
            if (images.length + valid.length >= MAX) {
                toast.warning(`Maksimal ${MAX} ta rasm`); break;
            }
            if (file.size > 10 * 1024 * 1024) { toast.error(`${file.name}: 10MB dan katta`); continue; }
            const v = imageFileSchema.safeParse(file);
            if (!v.success) { toast.error(`${sanitizeFilename(file.name)}: noto'g'ri fayl`); continue; }
            valid.push({ file, preview: URL.createObjectURL(file), type: "image" });
        }

        setImages(prev => [...prev, ...valid]);

        // AI image analysis (birinchi rasm uchun)
        if (valid.length > 0 && images.length === 0 && isSeller) {
            analyzeImage(valid[0].file!);
        }
        if (imgRef.current) imgRef.current.value = "";
    }, [images, isSeller]);

    const analyzeImage = async (file: File) => {
        setAiLoading(true);
        try {
            const result = await aiProductAnalysisService.analyzeProductImage(file, form.title);
            if (result.confidence > 0.3) {
                setAiSuggestions(prev => ({
                    categories: prev?.categories ?? (result.suggested_category ? [result.suggested_category] : []),
                    tags: [...(prev?.tags ?? []), ...result.suggested_tags].filter((v, i, a) => a.indexOf(v) === i),
                    conditionHint: prev?.conditionHint ?? result.condition_hint,
                    priceHint: prev?.priceHint,
                    brand: result.suggested_brand || prev?.brand,
                    model: result.suggested_model || prev?.model,
                }));
                if (!form.title && result.suggested_title) {
                    setForm(f => ({ ...f, title: result.suggested_title }));
                }
                toast.success("AI rasm tahlil qildi — takliflarni ko'ring");
            }
        } finally {
            setAiLoading(false);
        }
    };

    const handleVidSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 500 * 1024 * 1024) { toast.error("Video 500MB dan katta"); return; }
        const v = videoFileSchema.safeParse(file);
        if (!v.success) { toast.error(`${sanitizeFilename(file.name)}: noto'g'ri video`); return; }
        setVideo({ file, preview: URL.createObjectURL(file), type: "video" });
        if (vidRef.current) vidRef.current.value = "";
    };

    const removeImage = (i: number) => {
        setImages(prev => {
            const arr = [...prev];
            if (arr[i].file) URL.revokeObjectURL(arr[i].preview);
            arr.splice(i, 1);
            return arr;
        });
    };

    // ── Text-based AI analysis ─────────────────────────────
    const runTextAI = async () => {
        if (!form.title) { toast.warning("Avval sarlavha kiriting"); return; }
        setAiLoading(true);
        try {
            const r = await aiProductAnalysisService.analyzeProduct(form.title, form.description);
            setAiSuggestions(prev => ({
                categories: r.suggested_categories,
                tags: [...(prev?.tags ?? []), ...r.suggested_tags].filter((v, i, a) => a.indexOf(v) === i),
                conditionHint: r.condition_hint,
                priceHint: r.suggested_price_hint,
                brand: prev?.brand,
                model: prev?.model,
            }));
            toast.success("AI tahlil tayyor");
        } catch {
            toast.error("AI tahlil xatosi");
        } finally {
            setAiLoading(false);
        }
    };

    const applyAI = () => {
        if (!aiSuggestions) return;
        setForm(f => ({
            ...f,
            category: aiSuggestions.categories[0] || f.category,
            brand: aiSuggestions.brand || f.brand,
            model: aiSuggestions.model || f.model,
            tags: [...new Set([...f.tags, ...aiSuggestions.tags])].slice(0, 10),
        }));
        setAiApplied(true);
        toast.success("AI takliflari qo'llanildi");
    };

    // ── Tags ───────────────────────────────────────────────
    const addTag = (raw: string) => {
        const tag = raw.replace(/^#+/, "").trim().toLowerCase();
        if (!tag || form.tags.includes(tag) || form.tags.length >= 10) return;
        setForm(f => ({ ...f, tags: [...f.tags, tag] }));
        setTagInput("");
    };

    const removeTag = (t: string) => setForm(f => ({ ...f, tags: f.tags.filter(x => x !== t) }));

    // ── Specs ──────────────────────────────────────────────
    const addSpec = () => setForm(f => ({ ...f, specs: [...f.specs, { key: "", value: "" }] }));
    const removeSpec = (i: number) => setForm(f => ({ ...f, specs: f.specs.filter((_, idx) => idx !== i) }));
    const updateSpec = (i: number, field: "key" | "value", val: string) =>
        setForm(f => { const s = [...f.specs]; s[i] = { ...s[i], [field]: val }; return { ...f, specs: s }; });

    // ── Step validation ────────────────────────────────────
    const canGoNext = (): boolean => {
        if (step === 1) return images.length > 0 || !!video;
        if (step === 2) {
            const hasPrice = form.usePriceRange
                ? Number(form.priceMin) > 0 && Number(form.priceMax) > 0
                : Number(form.price) > 0;
            return form.title.trim().length >= 3 && form.category !== "" && hasPrice;
        }
        return true;
    };

    // ── Submit ─────────────────────────────────────────────
    const handleSubmit = async () => {
        if (submitting) return;
        setSubmitting(true);
        setUploadPct(0);

        try {
            const mediaFiles = [
                ...images.map(m => ({ file: m.file!, type: "image" as const })),
                ...(video?.file ? [{ file: video.file, type: "video" as const }] : []),
            ];

            const priceVal = form.usePriceRange
                ? Number(form.priceMin)
                : Number(form.price.replace(/\s/g, ""));

            const specsObj = Object.fromEntries(
                form.specs.filter(s => s.key && s.value).map(s => [s.key, s.value])
            );

            let pct = 0;
            const tick = () => { pct = Math.min(pct + 10, 90); setUploadPct(pct); };
            const interval = setInterval(tick, 400);

            await productService.createProduct({
                title: form.title.trim(),
                description: form.description.trim(),
                price: priceVal,
                priceMin: form.usePriceRange ? Number(form.priceMin) : undefined,
                priceMax: form.usePriceRange ? Number(form.priceMax) : undefined,
                currency: form.currency,
                category: form.category,
                brand: form.brand.trim() || undefined,
                model: form.model.trim() || undefined,
                condition: form.condition,
                inStock: form.inStock,
                stockCount: form.stockCount ? Number(form.stockCount) : undefined,
                location: form.location.trim() || undefined,
                warranty: form.warranty.trim() || undefined,
                deliveryAvailable: form.deliveryAvailable,
                deliveryPrice: form.deliveryAvailable ? Number(form.deliveryPrice) : undefined,
                tags: form.tags,
                specs: Object.keys(specsObj).length ? specsObj : undefined,
                mediaFiles,
            });

            clearInterval(interval);
            setUploadPct(100);
            toast.success("Mahsulot joylashtirildi!");
            navigate("/");
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Xato yuz berdi";
            toast.error(msg);
        } finally {
            setSubmitting(false);
        }
    };

    // ── Render helpers ─────────────────────────────────────
    const renderStepIndicator = () => (
        <div className="flex items-center gap-1 sm:gap-2 mb-6 sm:mb-8">
            {STEPS.map((label, idx) => {
                const num = idx + 1;
                const done = num < step;
                const current = num === step;
                return (
                    <div key={label} className="flex items-center flex-1 last:flex-none">
                        <div className="flex flex-col items-center gap-1">
                            <div className={cn(
                                "w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs sm:text-sm font-bold transition-all",
                                done && "bg-emerald-500 text-white",
                                current && "bg-blue-600 text-white ring-4 ring-blue-500/20",
                                !done && !current && "bg-muted text-muted-foreground"
                            )}>
                                {done ? <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : num}
                            </div>
                            <span className={cn(
                                "text-[10px] sm:text-xs font-medium hidden sm:block",
                                current ? "text-blue-600" : done ? "text-emerald-600" : "text-zinc-400"
                            )}>{label}</span>
                        </div>
                        {idx < STEPS.length - 1 && (
                            <div className={cn(
                                "flex-1 h-0.5 mx-1 sm:mx-2 rounded transition-all",
                                num < step ? "bg-emerald-400" : "bg-border"
                            )} />
                        )}
                    </div>
                );
            })}
        </div>
    );

    // ── STEP 1: Media ──────────────────────────────────────
    const renderStep1 = () => {
        const MAX_IMG = isSeller ? 15 : 5;
        return (
            <div className="space-y-5">
                <div>
                    <h2 className="text-base sm:text-lg font-semibold text-foreground mb-1">
                        Rasm va video
                    </h2>
                    <p className="text-xs sm:text-sm text-muted-foreground">
                        {isSeller
                            ? `Maks ${MAX_IMG} rasm · 500MB video · Birinchi rasm muqova bo'ladi`
                            : `Maks ${MAX_IMG} rasm · Yaxshi rasm = tez sotiladi`}
                    </p>
                </div>

                {/* Image zone */}
                <div
                    onClick={() => imgRef.current?.click()}
                    className={cn(
                        "border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all hover:border-blue-400 hover:bg-blue-500/5",
                        images.length === 0 ? "border-border" : "border-blue-400 bg-blue-500/10"
                    )}
                >
                    <input ref={imgRef} type="file" accept="image/*" multiple hidden onChange={handleImgSelect} />
                    <ImageIcon className="w-8 h-8 sm:w-10 sm:h-10 text-muted-foreground/40 mx-auto mb-2" />
                    <p className="text-sm font-medium text-foreground">Rasmlarni tanlang</p>
                    <p className="text-xs text-muted-foreground mt-1">{images.length}/{MAX_IMG} ta · Har biri maks 10MB</p>
                </div>

                {/* Image thumbnails */}
                {images.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 sm:gap-3">
                        {images.map((img, i) => (
                            <div key={i} className="relative aspect-square rounded-xl overflow-hidden group border border-border">
                                <img src={img.preview} alt="" className="w-full h-full object-cover" />
                                {i === 0 && (
                                    <div className="absolute top-1 left-1 bg-blue-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                                        Muqova
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={e => { e.stopPropagation(); removeImage(i); }}
                                    className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        ))}
                        {images.length < MAX_IMG && (
                            <button
                                type="button"
                                onClick={() => imgRef.current?.click()}
                                className="aspect-square rounded-xl border-2 border-dashed border-border flex items-center justify-center hover:border-blue-300 transition-colors"
                            >
                                <Plus className="w-5 h-5 text-muted-foreground" />
                            </button>
                        )}
                    </div>
                )}

                {/* Video zone */}
                <div>
                    <div
                        onClick={() => !video && vidRef.current?.click()}
                        className={cn(
                            "border-2 border-dashed rounded-2xl p-5 sm:p-6 text-center transition-all",
                            video
                                ? "border-violet-400 bg-violet-500/10"
                                : "border-border cursor-pointer hover:border-violet-400 hover:bg-violet-500/10"
                        )}
                    >
                        <input ref={vidRef} type="file" accept="video/*" hidden onChange={handleVidSelect} />
                        {video ? (
                            <div className="flex items-center gap-3">
                                <video src={video.preview} className="w-20 h-14 sm:w-24 sm:h-16 rounded-lg object-cover" muted />
                                <div className="flex-1 min-w-0 text-left">
                                    <p className="text-sm font-medium text-foreground truncate">
                                        {video.file?.name ?? "Video"}
                                    </p>
                                    <p className="text-xs text-violet-600 mt-0.5">Video yuklandi ✓</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={e => { e.stopPropagation(); if (video.file) URL.revokeObjectURL(video.preview); setVideo(null); }}
                                    className="shrink-0 text-muted-foreground hover:text-red-500 transition-colors"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        ) : (
                            <>
                                <Film className="w-7 h-7 sm:w-9 sm:h-9 text-muted-foreground/40 mx-auto mb-2" />
                                <p className="text-sm font-medium text-foreground">Video qo'shish (ixtiyoriy)</p>
                                <p className="text-xs text-muted-foreground mt-1">Maks 500MB · Video bo'lsa 3x ko'p ko'riladi</p>
                            </>
                        )}
                    </div>
                </div>

                {/* AI hint after image upload */}
                {aiLoading && (
                    <div className="flex items-center gap-2 p-3 bg-blue-500/10 rounded-xl text-blue-400 text-sm">
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        AI rasm tahlil qilmoqda...
                    </div>
                )}
                {aiSuggestions && !aiLoading && (
                    <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-sm text-emerald-400 flex items-start gap-2">
                        <Bot className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>AI tahlil tayyor! Keyingi qadamda takliflarni ko'rasiz.</span>
                    </div>
                )}
            </div>
        );
    };

    // ── STEP 2: Asosiy ma'lumot ────────────────────────────
    const renderStep2 = () => {
        const brands = ELECTRONICS_BRANDS[form.category as keyof typeof ELECTRONICS_BRANDS] ?? [];
        return (
            <div className="space-y-5">
                <h2 className="text-base sm:text-lg font-semibold text-foreground">Asosiy ma'lumot</h2>

                {/* AI suggestion banner */}
                {aiSuggestions && !aiApplied && (
                    <div className="p-3 sm:p-4 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex items-start gap-2 flex-1">
                            <Bot className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                            <div>
                                <p className="text-sm font-semibold text-blue-400">AI taklif tayyor</p>
                                <p className="text-xs text-blue-600 mt-0.5">
                                    {aiSuggestions.brand && `Brand: ${aiSuggestions.brand} · `}
                                    {aiSuggestions.categories[0] && `Kategoriya: ${aiSuggestions.categories[0]} · `}
                                    {aiSuggestions.tags.slice(0, 3).join(", ")}
                                </p>
                            </div>
                        </div>
                        <Button size="sm" variant="outline" onClick={applyAI}
                            className="shrink-0 text-blue-400 border-blue-500/30 hover:bg-blue-500/10 text-xs sm:text-sm">
                            <Sparkles className="w-3.5 h-3.5 mr-1" />
                            Qabul qilish
                        </Button>
                    </div>
                )}

                {/* Title */}
                <div className="space-y-1.5">
                    <Label className="text-sm font-medium text-foreground">
                        Sarlavha <span className="text-red-500">*</span>
                    </Label>
                    <div className="relative">
                        <Input
                            placeholder="Masalan: Apple iPhone 15 Pro 256GB Titan"
                            value={form.title}
                            onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                            className="pr-16 rounded-xl border-border focus:border-blue-400"
                            maxLength={200}
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                            {form.title.length}/200
                        </span>
                    </div>
                    {form.title.length > 0 && form.title.length < 10 && (
                        <p className="text-xs text-amber-600 flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Sarlavha juda qisqa — kamida 10 belgi kiriting
                        </p>
                    )}
                </div>

                {/* Category */}
                <div className="space-y-1.5">
                    <Label className="text-sm font-medium text-foreground">
                        Kategoriya <span className="text-red-500">*</span>
                    </Label>
                    <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                        {CATEGORIES.map(cat => {
                            const Icon = cat.icon;
                            return (
                                <button
                                    key={cat.value}
                                    type="button"
                                    onClick={() => setForm(f => ({ ...f, category: cat.value, brand: "" }))}
                                    className={cn(
                                        "flex flex-col items-center gap-1 p-2 sm:p-3 rounded-xl border-2 transition-all text-center",
                                        form.category === cat.value
                                            ? "border-blue-500 bg-blue-500/10 text-blue-400"
                                            : "border-border text-muted-foreground hover:border-muted-foreground/40"
                                    )}
                                >
                                    <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                                    <span className="text-[10px] sm:text-xs font-medium leading-tight">{cat.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Brand + Model (seller only) */}
                {isSeller && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <Label className="text-sm font-medium text-foreground">Brand</Label>
                            {brands.length > 0 ? (
                                <div className="relative">
                                    <select
                                        value={form.brand}
                                        onChange={e => setForm(f => ({ ...f, brand: e.target.value }))}
                                        className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm focus:border-blue-400 focus:outline-none appearance-none pr-8"
                                    >
                                        <option value="">Tanlang yoki o'zingiz kiriting</option>
                                        {brands.map(b => <option key={b} value={b}>{b}</option>)}
                                    </select>
                                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                                </div>
                            ) : (
                                <Input
                                    placeholder="Masalan: Samsung"
                                    value={form.brand}
                                    onChange={e => setForm(f => ({ ...f, brand: e.target.value }))}
                                    className="rounded-xl border-border focus:border-blue-400"
                                />
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-sm font-medium text-foreground">Model</Label>
                            <Input
                                placeholder="Masalan: Galaxy S24 Ultra"
                                value={form.model}
                                onChange={e => setForm(f => ({ ...f, model: e.target.value }))}
                                className="rounded-xl border-border focus:border-blue-400"
                            />
                        </div>
                    </div>
                )}

                {/* Condition */}
                <div className="space-y-1.5">
                    <Label className="text-sm font-medium text-foreground">Holati</Label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {CONDITION_OPTIONS.map(opt => (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => setForm(f => ({ ...f, condition: opt.value }))}
                                className={cn(
                                    "p-3 rounded-xl border-2 text-left transition-all",
                                    form.condition === opt.value
                                        ? CONDITION_ACTIVE_MAP[opt.color] ?? "border-primary bg-primary/10"
                                        : "border-border hover:border-muted-foreground/40"
                                )}
                            >
                                <p className={cn(
                                    "text-xs sm:text-sm font-semibold",
                                    form.condition === opt.value ? CONDITION_TEXT_MAP[opt.color] ?? "text-primary" : "text-foreground"
                                )}>{opt.label}</p>
                                <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5 leading-snug">{opt.description}</p>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Price */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <Label className="text-sm font-medium text-foreground">
                            Narx <span className="text-red-500">*</span>
                        </Label>
                        <button
                            type="button"
                            onClick={() => setForm(f => ({ ...f, usePriceRange: !f.usePriceRange }))}
                            className="text-xs text-blue-400 hover:text-blue-300 font-medium"
                        >
                            {form.usePriceRange ? "Aniq narx" : "Narx oraligi"}
                        </button>
                    </div>

                    {form.usePriceRange ? (
                        <div className="grid grid-cols-2 gap-3">
                            <div className="relative">
                                <Input
                                    type="number"
                                    placeholder="Dan"
                                    value={form.priceMin}
                                    onChange={e => setForm(f => ({ ...f, priceMin: e.target.value }))}
                                    className="rounded-xl border-border focus:border-blue-400 pr-14"
                                    min={0}
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-medium">
                                    {form.currency}
                                </span>
                            </div>
                            <div className="relative">
                                <Input
                                    type="number"
                                    placeholder="Gacha"
                                    value={form.priceMax}
                                    onChange={e => setForm(f => ({ ...f, priceMax: e.target.value }))}
                                    className="rounded-xl border-border focus:border-blue-400 pr-14"
                                    min={0}
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-medium">
                                    {form.currency}
                                </span>
                            </div>
                        </div>
                    ) : (
                        <div className="flex gap-2">
                            <div className="relative flex-1">
                                <Input
                                    type="number"
                                    placeholder="0"
                                    value={form.price}
                                    onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                                    className="rounded-xl border-border focus:border-blue-400 pr-14"
                                    min={0}
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-medium">
                                    {form.currency}
                                </span>
                            </div>
                            <select
                                value={form.currency}
                                onChange={e => setForm(f => ({ ...f, currency: e.target.value }))}
                                className="rounded-xl border border-border px-3 py-2 text-sm focus:border-blue-400 focus:outline-none bg-background"
                            >
                                {CURRENCIES.map(c => <option key={c}>{c}</option>)}
                            </select>
                        </div>
                    )}

                    {aiSuggestions?.priceHint && (
                        <p className="text-xs text-blue-600 flex items-center gap-1">
                            <Bot className="w-3.5 h-3.5" />
                            AI taklifi: {aiSuggestions.priceHint}
                        </p>
                    )}
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                    <Label className="text-sm font-medium text-foreground">Tavsif</Label>
                    <Textarea
                        placeholder="Mahsulot haqida batafsil ma'lumot — holati, xususiyatlari, qo'shimcha ma'lumot..."
                        value={form.description}
                        onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                        className="rounded-xl border-border focus:border-blue-400 resize-none"
                        rows={4}
                        maxLength={5000}
                    />
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">{form.description.length}/5000</span>
                        <button
                            type="button"
                            onClick={runTextAI}
                            disabled={aiLoading || !form.title}
                            className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 disabled:opacity-50"
                        >
                            {aiLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                            AI tahlil
                        </button>
                    </div>
                </div>

                {/* In-stock toggle */}
                <div className="flex items-center justify-between p-3 sm:p-4 bg-muted rounded-xl">
                    <div>
                        <p className="text-sm font-medium text-foreground">Mavjud</p>
                        <p className="text-xs text-muted-foreground">Mahsulot sotuvda bormi?</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setForm(f => ({ ...f, inStock: !f.inStock }))}
                        className={cn(
                            "w-11 h-6 rounded-full transition-colors relative",
                            form.inStock ? "bg-emerald-500" : "bg-muted-foreground/30"
                        )}
                    >
                        <span className={cn(
                            "absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform",
                            form.inStock ? "translate-x-5" : "translate-x-0.5"
                        )} />
                    </button>
                </div>
            </div>
        );
    };

    // ── STEP 3: Batafsil (seller only) ────────────────────
    const renderStep3Seller = () => (
        <div className="space-y-5">
            <h2 className="text-base sm:text-lg font-semibold text-foreground">Batafsil ma'lumot</h2>

            {/* Location */}
            <div className="space-y-1.5">
                <Label className="text-sm font-medium text-foreground flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-muted-foreground" />
                    Shahar
                </Label>
                <div className="relative">
                    <select
                        value={form.location}
                        onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                        className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm focus:border-blue-400 focus:outline-none appearance-none pr-8"
                    >
                        <option value="">Shaharni tanlang</option>
                        {UZBEK_CITIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                </div>
            </div>

            {/* Warranty */}
            <div className="space-y-1.5">
                <Label className="text-sm font-medium text-foreground flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-muted-foreground" />
                    Kafolat
                </Label>
                <div className="relative">
                    <select
                        value={form.warranty}
                        onChange={e => setForm(f => ({ ...f, warranty: e.target.value }))}
                        className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm focus:border-blue-400 focus:outline-none appearance-none pr-8"
                    >
                        <option value="">Kafolat yo'q</option>
                        {["1 oy", "3 oy", "6 oy", "12 oy", "2 yil", "3 yil"].map(w => (
                            <option key={w} value={w}>{w}</option>
                        ))}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                </div>
            </div>

            {/* Delivery */}
            <div className="space-y-3 p-4 bg-muted rounded-2xl">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Truck className="w-4 h-4 text-muted-foreground" />
                        <p className="text-sm font-medium text-foreground">Yetkazib berish</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setForm(f => ({ ...f, deliveryAvailable: !f.deliveryAvailable }))}
                        className={cn(
                            "w-11 h-6 rounded-full transition-colors relative",
                            form.deliveryAvailable ? "bg-blue-500" : "bg-muted-foreground/30"
                        )}
                    >
                        <span className={cn(
                            "absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform",
                            form.deliveryAvailable ? "translate-x-5" : "translate-x-0.5"
                        )} />
                    </button>
                </div>
                {form.deliveryAvailable && (
                    <div className="relative">
                        <Input
                            type="number"
                            placeholder="Yetkazish narxi (0 = bepul)"
                            value={form.deliveryPrice}
                            onChange={e => setForm(f => ({ ...f, deliveryPrice: e.target.value }))}
                            className="rounded-xl border-border focus:border-blue-400 pr-14"
                            min={0}
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-medium">
                            {form.currency}
                        </span>
                    </div>
                )}
            </div>

            {/* Stock */}
            <div className="space-y-1.5">
                <Label className="text-sm font-medium text-foreground">Qoldiq (ixtiyoriy)</Label>
                <Input
                    type="number"
                    placeholder="Qancha dona bor? (bo'sh = cheksiz)"
                    value={form.stockCount}
                    onChange={e => setForm(f => ({ ...f, stockCount: e.target.value }))}
                    className="rounded-xl border-border focus:border-blue-400"
                    min={0}
                />
            </div>

            {/* Specs table */}
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium text-foreground">Texnik xususiyatlar</Label>
                    <button
                        type="button"
                        onClick={addSpec}
                        className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 font-medium"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        Qo'shish
                    </button>
                </div>
                <div className="space-y-2">
                    {form.specs.map((spec, i) => (
                        <div key={i} className="flex gap-2">
                            <Input
                                placeholder="Xususiyat (masalan: Xotira)"
                                value={spec.key}
                                onChange={e => updateSpec(i, "key", e.target.value)}
                                className="rounded-xl border-border focus:border-blue-400 flex-1"
                            />
                            <Input
                                placeholder="Qiymat (128GB)"
                                value={spec.value}
                                onChange={e => updateSpec(i, "value", e.target.value)}
                                className="rounded-xl border-border focus:border-blue-400 flex-1"
                            />
                            <button
                                type="button"
                                onClick={() => removeSpec(i)}
                                className="text-muted-foreground hover:text-red-500 transition-colors"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    ))}
                </div>
                <p className="text-xs text-muted-foreground">Masalan: Xotira → 128GB, Rang → Qora, OS → Android 14</p>
            </div>
        </div>
    );

    // ── STEP 4: AI Optimization (seller only) ─────────────
    const renderStep4Seller = () => {
        const errors = completeness.hints.filter(h => h.type === "error");
        const warnings = completeness.hints.filter(h => h.type === "warning");
        const successes = completeness.hints.filter(h => h.type === "success");
        const infos = completeness.hints.filter(h => h.type === "info");

        return (
            <div className="space-y-5">
                <h2 className="text-base sm:text-lg font-semibold text-foreground">AI Optimallashtirish</h2>

                {/* Score */}
                <div className="p-4 sm:p-5 bg-card rounded-2xl border border-border shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-foreground">To'liqlik darajasi</span>
                        <span className={cn(
                            "text-sm font-bold",
                            completeness.color === "emerald" ? "text-emerald-600" :
                                completeness.color === "blue" ? "text-blue-600" :
                                    completeness.color === "amber" ? "text-amber-600" : "text-red-600"
                        )}>
                            {completeness.score}% — {completeness.label}
                        </span>
                    </div>
                    <div className="relative h-2.5 bg-muted rounded-full overflow-hidden">
                        <div
                            className={cn(
                                "h-full rounded-full transition-all duration-500",
                                completeness.color === "emerald" ? "bg-emerald-500" :
                                    completeness.color === "blue" ? "bg-blue-500" :
                                        completeness.color === "amber" ? "bg-amber-500" : "bg-red-500"
                            )}
                            style={{ width: `${completeness.score}%` }}
                        />
                    </div>
                </div>

                {/* Hints */}
                <div className="space-y-2">
                    {[
                        ...errors.map(h => ({ ...h, bg: "bg-red-500/10 border-red-500/20", text: "text-red-400", icon: <AlertCircle className="w-4 h-4 text-red-400 shrink-0" /> })),
                        ...warnings.map(h => ({ ...h, bg: "bg-amber-500/10 border-amber-500/20", text: "text-amber-400", icon: <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" /> })),
                        ...infos.map(h => ({ ...h, bg: "bg-blue-500/10 border-blue-500/20", text: "text-blue-400", icon: <Info className="w-4 h-4 text-blue-400 shrink-0" /> })),
                        ...successes.map(h => ({ ...h, bg: "bg-emerald-500/10 border-emerald-500/20", text: "text-emerald-400", icon: <Check className="w-4 h-4 text-emerald-400 shrink-0" /> })),
                    ].map((h, i) => (
                        <div key={i} className={cn("flex items-start gap-2 p-3 rounded-xl border text-sm", h.bg, h.text)}>
                            {h.icon}
                            <span>{h.message}</span>
                        </div>
                    ))}
                </div>

                {/* Tags */}
                <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground flex items-center gap-1.5">
                        <Hash className="w-4 h-4 text-muted-foreground" />
                        Qidiruv teglari
                    </Label>

                    {/* AI suggested tags */}
                    {aiSuggestions && aiSuggestions.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 p-3 bg-blue-500/10 rounded-xl">
                            <span className="text-xs text-blue-600 font-medium w-full flex items-center gap-1 mb-1">
                                <Bot className="w-3.5 h-3.5" /> AI taklif qilgan teglar:
                            </span>
                            {aiSuggestions.tags.map(tag => (
                                <button
                                    key={tag}
                                    type="button"
                                    onClick={() => addTag(tag)}
                                    disabled={form.tags.includes(tag)}
                                    className={cn(
                                        "text-xs px-2.5 py-1 rounded-full border font-medium transition-colors",
                                        form.tags.includes(tag)
                                            ? "bg-blue-500/20 text-blue-400 border-blue-500/30 cursor-default"
                                            : "bg-card border-border text-blue-400 hover:bg-blue-500/10"
                                    )}
                                >
                                    {form.tags.includes(tag) ? <Check className="w-3 h-3 inline mr-0.5" /> : "+ "}
                                    #{tag}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Current tags */}
                    {form.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                            {form.tags.map(tag => (
                                <Badge key={tag} variant="secondary"
                                    className="text-xs px-2.5 py-1 rounded-full bg-muted text-foreground flex items-center gap-1">
                                    #{tag}
                                    <button type="button" onClick={() => removeTag(tag)} className="hover:text-red-500">
                                        <X className="w-3 h-3" />
                                    </button>
                                </Badge>
                            ))}
                        </div>
                    )}

                    {/* Tag input */}
                    <div className="flex gap-2">
                        <Input
                            placeholder="#teg qo'shish"
                            value={tagInput}
                            onChange={e => setTagInput(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addTag(tagInput); } }}
                            className="rounded-xl border-border focus:border-blue-400 flex-1"
                        />
                        <Button type="button" variant="outline" onClick={() => addTag(tagInput)}
                            className="rounded-xl border-border">
                            <Plus className="w-4 h-4" />
                        </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">{form.tags.length}/10 teg</p>
                </div>

                {/* Run AI again */}
                <Button
                    type="button"
                    variant="outline"
                    onClick={runTextAI}
                    disabled={aiLoading || !form.title}
                    className="w-full rounded-xl border-blue-500/30 text-blue-400 hover:bg-blue-500/10"
                >
                    {aiLoading
                        ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Tahlil qilinmoqda...</>
                        : <><Sparkles className="w-4 h-4 mr-2" />AI qayta tahlil qilsin</>
                    }
                </Button>
            </div>
        );
    };

    // ── STEP 3 (User) / STEP 5 (Seller): Tasdiqlash ───────
    const renderConfirm = () => {
        const filledSpecs = form.specs.filter(s => s.key && s.value);
        const hasPrice = form.usePriceRange
            ? `${Number(form.priceMin).toLocaleString()} – ${Number(form.priceMax).toLocaleString()} ${form.currency}`
            : `${Number(form.price.replace(/\s/g, "") || 0).toLocaleString()} ${form.currency}`;

        return (
            <div className="space-y-5">
                <h2 className="text-base sm:text-lg font-semibold text-foreground">Tasdiqlash</h2>

                {/* Completeness final (seller) */}
                {isSeller && (
                    <div className={cn(
                        "flex items-center gap-3 p-3 rounded-xl border",
                        completeness.score >= 65 ? "bg-emerald-500/10 border-emerald-500/20" : "bg-amber-500/10 border-amber-500/20"
                    )}>
                        <div className={cn(
                            "w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0",
                            completeness.score >= 65 ? "bg-emerald-500 text-white" : "bg-amber-500 text-white"
                        )}>
                            {completeness.score}%
                        </div>
                        <div>
                            <p className={cn("text-sm font-semibold", completeness.score >= 65 ? "text-emerald-400" : "text-amber-400")}>
                                {completeness.label}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {completeness.score >= 65 ? "Ajoyib! Joylashtirishga tayyor." : "Ba'zi ma'lumotlar to'liq emas, lekin joylash mumkin."}
                            </p>
                        </div>
                    </div>
                )}

                {/* Preview card */}
                <div className="rounded-2xl border border-border overflow-hidden bg-card shadow-sm">
                    {images.length > 0 && (
                        <div className="relative aspect-video sm:aspect-[2/1] bg-muted">
                            <img src={images[0].preview} alt="" className="w-full h-full object-cover" />
                            {video && (
                                <div className="absolute bottom-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded-lg flex items-center gap-1">
                                    <Film className="w-3 h-3" /> Video bor
                                </div>
                            )}
                        </div>
                    )}
                    <div className="p-4 space-y-3">
                        <div>
                            <p className="font-semibold text-foreground text-sm sm:text-base">{form.title || "—"}</p>
                            {(form.brand || form.model) && (
                                <p className="text-xs text-muted-foreground mt-0.5">{[form.brand, form.model].filter(Boolean).join(" · ")}</p>
                            )}
                        </div>
                        <p className="text-lg font-bold text-blue-400">{hasPrice}</p>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                            <span className="flex items-center gap-1 text-muted-foreground">
                                <Package className="w-3.5 h-3.5" />
                                {CATEGORIES.find(c => c.value === form.category)?.label ?? form.category}
                            </span>
                            {form.condition && (
                                <span className="flex items-center gap-1 text-muted-foreground">
                                    <Check className="w-3.5 h-3.5" />
                                    {CONDITION_OPTIONS.find(c => c.value === form.condition)?.label}
                                </span>
                            )}
                            {form.location && (
                                <span className="flex items-center gap-1 text-muted-foreground">
                                    <MapPin className="w-3.5 h-3.5" />
                                    {form.location}
                                </span>
                            )}
                            {form.warranty && (
                                <span className="flex items-center gap-1 text-muted-foreground">
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    Kafolat: {form.warranty}
                                </span>
                            )}
                            {form.deliveryAvailable && (
                                <span className="flex items-center gap-1 text-muted-foreground">
                                    <Truck className="w-3.5 h-3.5" />
                                    Yetkazib berish
                                </span>
                            )}
                        </div>

                        {form.description && (
                            <p className="text-xs text-muted-foreground line-clamp-3">{form.description}</p>
                        )}

                        {form.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                                {form.tags.map(t => (
                                    <span key={t} className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                                        #{t}
                                    </span>
                                ))}
                            </div>
                        )}

                        {filledSpecs.length > 0 && (
                            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-border">
                                {filledSpecs.map((s, i) => (
                                    <div key={i} className="text-xs">
                                        <span className="text-muted-foreground">{s.key}: </span>
                                        <span className="text-foreground font-medium">{s.value}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Upload progress */}
                {submitting && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Yuklanmoqda...</span>
                            <span className="font-medium text-blue-600">{uploadPct}%</span>
                        </div>
                        <Progress value={uploadPct} className="h-2 rounded-full" />
                    </div>
                )}
            </div>
        );
    };

    // ── Navigation ─────────────────────────────────────────
    const goNext = () => { if (canGoNext() && step < TOTAL) setStep(s => s + 1); };
    const goPrev = () => { if (step > 1) setStep(s => s - 1); };

    const isLastStep = step === TOTAL;

    // ── Which step to render ───────────────────────────────
    const renderStep = () => {
        if (step === 1) return renderStep1();
        if (step === 2) return renderStep2();
        if (isSeller) {
            if (step === 3) return renderStep3Seller();
            if (step === 4) return renderStep4Seller();
            if (step === 5) return renderConfirm();
        } else {
            if (step === 3) return renderConfirm();
        }
        return null;
    };

    // ── Main render ────────────────────────────────────────
    if (isNewsTab) {
        return <NewsUpload />;
    }

    return (
        <div className="min-h-screen bg-background">
            {/* Header */}
            <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-sm border-b border-border">
                <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => step > 1 ? goPrev() : navigate(-1)}
                        className="w-9 h-9 rounded-full bg-muted flex items-center justify-center hover:bg-muted/80 transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4 text-muted-foreground" />
                    </button>
                    <div className="flex-1 min-w-0">
                        <h1 className="text-sm sm:text-base font-semibold text-foreground truncate">
                            {isSeller ? "Mahsulot joylashtirish" : "E'lon qo'shish"}
                        </h1>
                        <p className="text-xs text-muted-foreground">{STEPS[step - 1]}</p>
                    </div>
                    {/* Score badge (seller only, after step 1) */}
                    {isSeller && step >= 2 && (
                        <div className={cn(
                            "text-xs font-bold px-2.5 py-1 rounded-full",
                            completeness.color === "emerald" ? "bg-emerald-500/15 text-emerald-400" :
                                completeness.color === "blue" ? "bg-blue-500/15 text-blue-400" :
                                    completeness.color === "amber" ? "bg-amber-500/15 text-amber-400" : "bg-red-500/15 text-red-400"
                        )}>
                            {completeness.score}%
                        </div>
                    )}
                </div>
            </div>

            {/* Body */}
            <div className="max-w-2xl mx-auto px-4 py-5 sm:py-8">
                {renderStepIndicator()}
                <div className="bg-card rounded-2xl border border-border shadow-sm p-4 sm:p-6">
                    {renderStep()}
                </div>
            </div>

            {/* Footer nav */}
            <div className="sticky bottom-0 bg-background/95 backdrop-blur-sm border-t border-border">
                <div className="max-w-2xl mx-auto px-4 py-3 flex gap-3">
                    {step > 1 && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={goPrev}
                            className="flex-1 rounded-xl h-11 border-border"
                        >
                            <ArrowLeft className="w-4 h-4 mr-2" />
                            Ortga
                        </Button>
                    )}
                    {!isLastStep ? (
                        <Button
                            type="button"
                            onClick={goNext}
                            disabled={!canGoNext()}
                            className="flex-1 rounded-xl h-11 bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
                        >
                            Keyingi
                            <ArrowRight className="w-4 h-4 ml-2" />
                        </Button>
                    ) : (
                        <Button
                            type="button"
                            onClick={handleSubmit}
                            disabled={submitting}
                            className="flex-1 rounded-xl h-11 bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                            {submitting
                                ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Yuklanmoqda...</>
                                : <><Send className="w-4 h-4 mr-2" />Joylashtirish</>
                            }
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
}

// ── News Upload (blogger/admin) ────────────────────────────

function NewsUpload() {
    const navigate = useNavigate();
    const { user } = useAuthStore();
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [category, setCategory] = useState("general");
    const [submitting, setSubmitting] = useState(false);

    const canPost = user?.role === "super_admin" || user?.role === "blogger";

    const handleSubmit = async () => {
        if (!canPost || submitting) return;
        if (!title.trim() || !content.trim()) { toast.warning("Sarlavha va matn kiritilishi shart"); return; }
        setSubmitting(true);
        try {
            await postService.createPost({ title: title.trim(), content: content.trim(), category });
            toast.success("Post joylashtirildi!");
            navigate("/");
        } catch {
            toast.error("Xato yuz berdi");
        } finally {
            setSubmitting(false);
        }
    };

    if (!canPost) {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center p-4">
                <div className="text-center">
                    <p className="text-muted-foreground font-medium">Sizda post joylash huquqi yo'q</p>
                    <Button variant="outline" onClick={() => navigate(-1)} className="mt-4 rounded-xl">
                        Orqaga
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-background">
            <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-sm border-b border-border">
                <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="w-9 h-9 rounded-full bg-muted flex items-center justify-center"
                    >
                        <ArrowLeft className="w-4 h-4 text-muted-foreground" />
                    </button>
                    <h1 className="text-sm sm:text-base font-semibold text-foreground">Post yozish</h1>
                </div>
            </div>
            <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
                <div className="bg-card rounded-2xl border border-border p-4 sm:p-6 space-y-4">
                    <div className="space-y-1.5">
                        <Label className="text-sm font-medium text-foreground">Sarlavha</Label>
                        <Input
                            placeholder="Post sarlavhasi..."
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            className="rounded-xl border-border focus:border-blue-400"
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label className="text-sm font-medium text-foreground">Kategoriya</Label>
                        <select
                            value={category}
                            onChange={e => setCategory(e.target.value)}
                            className="w-full rounded-xl border border-border px-3 py-2.5 text-sm focus:border-blue-400 focus:outline-none bg-background"
                        >
                            {["general", "review", "news", "tutorial", "comparison"].map(c => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                    </div>
                    <div className="space-y-1.5">
                        <Label className="text-sm font-medium text-foreground">Matn</Label>
                        <Textarea
                            placeholder="Post mazmuni..."
                            value={content}
                            onChange={e => setContent(e.target.value)}
                            rows={8}
                            className="rounded-xl border-border focus:border-blue-400 resize-none"
                        />
                    </div>
                </div>
            </div>
            <div className="sticky bottom-0 bg-background/95 backdrop-blur-sm border-t border-border">
                <div className="max-w-2xl mx-auto px-4 py-3">
                    <Button
                        onClick={handleSubmit}
                        disabled={submitting || !title.trim() || !content.trim()}
                        className="w-full rounded-xl h-11 bg-blue-600 hover:bg-blue-700 text-white"
                    >
                        {submitting
                            ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Yuklanmoqda...</>
                            : <><Send className="w-4 h-4 mr-2" />Joylash</>
                        }
                    </Button>
                </div>
            </div>
        </div>
    );
}
