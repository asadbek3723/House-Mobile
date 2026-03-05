import { AI_BASE_URL } from "@/lib/config";
import type { ProductCondition } from "@/types/product";

export interface ProductAnalysis {
    suggested_categories: string[];
    suggested_tags: string[];
    condition_hint: string;       // "Bu yangi mahsulotga o'xshaydi"
    suggested_price_hint?: string; // "500,000 – 800,000 UZS"
}

export const aiProductAnalysisService = {
    /**
     * Sarlavha va tavsif asosida AI tahlil.
     * house-ai backendiga so'rov yuboradi.
     */
    async analyzeProduct(
        title: string,
        description: string
    ): Promise<ProductAnalysis> {
        try {
            const res = await fetch(`${AI_BASE_URL}/api/analyze-product`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title, description }),
                signal: AbortSignal.timeout(10000), // 10s timeout
            });

            if (!res.ok) throw new Error("AI tahlil xatosi");
            return await res.json();
        } catch {
            // Fallback: AI ishlamasa ham upload davom etaveradi
            return {
                suggested_categories: [],
                suggested_tags: [],
                condition_hint: "",
            };
        }
    },
};

export const CONDITION_OPTIONS: {
    value: ProductCondition;
    label: string;
    description: string;
    color: string;
}[] = [
    {
        value: "new",
        label: "Yangi",
        description: "Hech ishlatilmagan, original qadoqda",
        color: "emerald",
    },
    {
        value: "used_excellent",
        label: "Alo",
        description: "Ishlatilgan, lekin yangiday ko'rinadi",
        color: "blue",
    },
    {
        value: "used_good",
        label: "Yahshi",
        description: "Normal ishlatilgan, kichik izlar bo'lishi mumkin",
        color: "amber",
    },
    {
        value: "used_fair",
        label: "Qoniqarli",
        description: "Ko'p ishlatilgan, ko'rinadigan nuqsonlar bor",
        color: "orange",
    },
];
