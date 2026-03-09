import { AI_BASE_URL } from "@/lib/config";
import type { ProductCondition } from "@/types/product";

// ── Types ──────────────────────────────────────────────────

export interface ProductAnalysis {
    suggested_categories: string[];
    suggested_tags: string[];
    condition_hint: string;
    suggested_price_hint?: string;
}

export interface ProductImageAnalysis {
    suggested_title: string;
    suggested_category: string;
    suggested_brand: string;
    suggested_model: string;
    suggested_tags: string[];
    condition_hint: string;
    confidence: number;
}

export interface CompletenessResult {
    score: number;           // 0–100
    label: string;           // "Zo'r!", "Yaxshi", "O'rtacha", "Kam"
    color: string;           // tailwind color class
    hints: CompletenessHint[];
}

export interface CompletenessHint {
    type: 'error' | 'warning' | 'success' | 'info';
    message: string;
    field?: string;
}

// ── Text Analysis ──────────────────────────────────────────

export const aiProductAnalysisService = {
    async analyzeProduct(title: string, description: string): Promise<ProductAnalysis> {
        try {
            const res = await fetch(`${AI_BASE_URL}/api/analyze-product`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title, description }),
                signal: AbortSignal.timeout(12000),
            });
            if (!res.ok) throw new Error("AI tahlil xatosi");
            return await res.json();
        } catch {
            return { suggested_categories: [], suggested_tags: [], condition_hint: "" };
        }
    },

    // ── Image Analysis ──────────────────────────────────────

    async analyzeProductImage(
        file: File,
        existingTitle = ""
    ): Promise<ProductImageAnalysis> {
        try {
            // File → base64
            const base64 = await fileToBase64(file);
            const res = await fetch(`${AI_BASE_URL}/api/analyze-product-image`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    image_base64: base64,
                    mime_type: file.type || "image/jpeg",
                    existing_title: existingTitle,
                }),
                signal: AbortSignal.timeout(20000),
            });
            if (!res.ok) throw new Error("AI rasm tahlil xatosi");
            return await res.json();
        } catch {
            return {
                suggested_title: "",
                suggested_category: "",
                suggested_brand: "",
                suggested_model: "",
                suggested_tags: [],
                condition_hint: "",
                confidence: 0,
            };
        }
    },
};

// ── Completeness Score (client-side) ──────────────────────

export interface CompletenessInput {
    title?: string;
    description?: string;
    price?: number | string;
    priceMin?: number | string;
    priceMax?: number | string;
    category?: string;
    brand?: string;
    model?: string;
    condition?: string;
    tags?: string[];
    location?: string;
    warranty?: string;
    specs?: Record<string, string>;
    imageCount?: number;
    hasVideo?: boolean;
    isSeller?: boolean;
}

export function calculateCompleteness(input: CompletenessInput): CompletenessResult {
    const hints: CompletenessHint[] = [];
    let score = 0;

    // ── Rasm (25 ball) ──────────────────────────────────
    if ((input.imageCount ?? 0) >= 3) {
        score += 25;
        hints.push({ type: 'success', message: "Rasmlar ajoyib ✓", field: 'images' });
    } else if ((input.imageCount ?? 0) === 1 || (input.imageCount ?? 0) === 2) {
        score += 12;
        hints.push({ type: 'warning', message: "Kamida 3 ta rasm qo'shing — ko'proq sotiladi", field: 'images' });
    } else {
        hints.push({ type: 'error', message: "Rasm yo'q — kamida 1 ta rasm qo'shing", field: 'images' });
    }

    // ── Sarlavha (15 ball) ──────────────────────────────
    const titleLen = (input.title ?? "").trim().length;
    if (titleLen >= 20) {
        score += 15;
        hints.push({ type: 'success', message: "Sarlavha yaxshi ✓", field: 'title' });
    } else if (titleLen >= 5) {
        score += 7;
        hints.push({ type: 'warning', message: `Sarlavha juda qisqa (${titleLen}/20 belgi)`, field: 'title' });
    } else {
        hints.push({ type: 'error', message: "Sarlavha kiritilmagan", field: 'title' });
    }

    // ── Narx (15 ball) ──────────────────────────────────
    const hasPrice = Number(input.price ?? 0) > 0;
    const hasPriceRange = Number(input.priceMin ?? 0) > 0 && Number(input.priceMax ?? 0) > 0;
    if (hasPrice || hasPriceRange) {
        score += 15;
        hints.push({ type: 'success', message: "Narx kiritilgan ✓", field: 'price' });
    } else {
        hints.push({ type: 'error', message: "Narx kiritilmagan", field: 'price' });
    }

    // ── Tavsif (15 ball) ────────────────────────────────
    const descLen = (input.description ?? "").trim().length;
    if (descLen >= 50) {
        score += 15;
        hints.push({ type: 'success', message: "Tavsif batafsil ✓", field: 'description' });
    } else if (descLen >= 15) {
        score += 7;
        hints.push({ type: 'warning', message: "Tavsifni kengaytiring — 50+ belgi yaxshi", field: 'description' });
    } else {
        hints.push({ type: 'error', message: "Tavsif qisqa yoki yo'q", field: 'description' });
    }

    // ── Brand / Model (10 ball) ─────────────────────────
    if (input.isSeller) {
        const hasBrand = (input.brand ?? "").trim().length > 0;
        const hasModel = (input.model ?? "").trim().length > 0;
        if (hasBrand && hasModel) {
            score += 10;
            hints.push({ type: 'success', message: "Brand va model kiritilgan ✓", field: 'brand' });
        } else if (hasBrand || hasModel) {
            score += 5;
            hints.push({ type: 'warning', message: "Brand va model ikkisini kiriting — qidiruv da tez topiladi", field: 'brand' });
        } else {
            hints.push({ type: 'info', message: "Brand/model qo'shsangiz qidiruv da yuqorida chiqadi", field: 'brand' });
        }
    }

    // ── Teglar (10 ball) ────────────────────────────────
    const tagCount = (input.tags ?? []).length;
    if (tagCount >= 3) {
        score += 10;
        hints.push({ type: 'success', message: `${tagCount} ta teg qo'shilgan ✓`, field: 'tags' });
    } else if (tagCount > 0) {
        score += 5;
        hints.push({ type: 'warning', message: "3+ teg qo'shsangiz qidiruv da yaxshiroq chiqadi", field: 'tags' });
    } else {
        hints.push({ type: 'info', message: "Teglar qo'shing — qidiruv samaradorligi oshadi", field: 'tags' });
    }

    // ── Holat (5 ball) ──────────────────────────────────
    if (input.condition) {
        score += 5;
    } else {
        hints.push({ type: 'warning', message: "Mahsulot holati tanlanmagan", field: 'condition' });
    }

    // ── Seller-only: Location + Specs (10 ball) ─────────
    if (input.isSeller) {
        const hasLocation = (input.location ?? "").trim().length > 0;
        const hasSpecs = Object.keys(input.specs ?? {}).length >= 2;

        if (hasLocation) {
            score += 5;
            hints.push({ type: 'success', message: "Shahar kiritilgan ✓", field: 'location' });
        } else {
            hints.push({ type: 'info', message: "Shahar kiriting — mahalliy xaridorlar tez topadi", field: 'location' });
        }

        if (hasSpecs) {
            score += 5;
            hints.push({ type: 'success', message: "Texnik xususiyatlar kiritilgan ✓", field: 'specs' });
        } else {
            hints.push({ type: 'info', message: "Texnik xususiyatlar qo'shing (xotira, rang, ...)", field: 'specs' });
        }
    }

    // ── Video (bonus) ───────────────────────────────────
    if (input.hasVideo) {
        hints.push({ type: 'success', message: "Video bor — sotilish ehtimoli 3x oshadi ✓", field: 'video' });
    }

    // Capping
    score = Math.min(100, Math.max(0, score));

    let label: string;
    let color: string;
    if (score >= 85) {
        label = "Mukammal!";
        color = "emerald";
    } else if (score >= 65) {
        label = "Yaxshi";
        color = "blue";
    } else if (score >= 40) {
        label = "O'rtacha";
        color = "amber";
    } else {
        label = "To'ldiring";
        color = "red";
    }

    return { score, label, color, hints };
}

// ── Helpers ────────────────────────────────────────────────

function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const result = reader.result as string;
            // "data:image/jpeg;base64,..." → only base64 part
            const base64 = result.split(",")[1] ?? "";
            resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

// ── Constants ──────────────────────────────────────────────

export const CONDITION_OPTIONS: {
    value: ProductCondition;
    label: string;
    description: string;
    color: string;
}[] = [
    { value: "new",           label: "Yangi",      description: "Hech ishlatilmagan, original qadoqda",          color: "emerald" },
    { value: "used_excellent",label: "A'lo",        description: "Ishlatilgan, lekin yangiday ko'rinadi",          color: "blue"    },
    { value: "used_good",     label: "Yaxshi",      description: "Normal ishlatilgan, kichik izlar bo'lishi mumkin", color: "amber"   },
    { value: "used_fair",     label: "Qoniqarli",   description: "Ko'p ishlatilgan, ko'rinadigan nuqsonlar bor",    color: "orange"  },
];

export const UZBEK_CITIES = [
    "Toshkent", "Samarqand", "Buxoro", "Namangan", "Andijon",
    "Farg'ona", "Nukus", "Qo'qon", "Qarshi", "Termiz",
    "Navoiy", "Urganch", "Jizzax", "Guliston", "Chirchiq",
    "Olmaliq", "Bekobod", "Yangiyo'l", "Qo'ng'irot", "Muborak",
];

export const ELECTRONICS_BRANDS: Record<string, string[]> = {
    smartphones: ["Apple", "Samsung", "Xiaomi", "Redmi", "Realme", "POCO", "Huawei", "OPPO", "Vivo", "OnePlus", "Google", "Sony", "Motorola", "Nokia", "Tecno", "Infinix"],
    laptops:     ["Apple", "Dell", "HP", "Lenovo", "Asus", "Acer", "MSI", "Samsung", "Huawei", "LG", "Toshiba"],
    tablets:     ["Apple", "Samsung", "Xiaomi", "Huawei", "Lenovo", "Amazon"],
    audio:       ["Apple", "Samsung", "Sony", "JBL", "Bose", "Sennheiser", "Xiaomi", "Baseus", "Anker", "Jabra"],
    watches:     ["Apple", "Samsung", "Xiaomi", "Amazfit", "Garmin", "Huawei", "Fitbit", "Fossil"],
    accessories: ["Baseus", "Anker", "Ugreen", "Hoco", "Apple", "Samsung", "Xiaomi", "Remax"],
    other:       [],
};
