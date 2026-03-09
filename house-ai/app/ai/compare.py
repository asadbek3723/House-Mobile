"""
House AI — Comparison Engine
Structured product comparison from the real products table with LLM summary.
"""

import logging
from typing import List, Dict, Optional

from app.models.response_models import ComparisonTable, ComparisonRow, ProductCard
from app.services.supabase_service import SupabaseService
from app.services.llm_service import LLMService

logger = logging.getLogger("house_ai")


# Comparison categories mapped to real products table fields
COMPARISON_CATEGORIES = [
    ("Narx", "price"),
    ("Brend", "brand"),
    ("Kategoriya", "category"),
    ("Holat", "condition"),
    ("Joylashuv", "location"),
    ("Reyting", "rating"),
    ("Ko'rishlar", "views"),
    ("Mavjudlik", "in_stock"),
    ("Yetkazib berish", "delivery_available"),
    ("Kafolat", "warranty"),
]


class ComparisonEngine:
    """Real platform product comparison engine."""

    async def compare(
        self,
        supabase: SupabaseService,
        llm: LLMService,
        product_names: List[str],
        language: str = "en",
    ) -> Dict:
        """
        Full comparison pipeline:
        1. Search real products by name
        2. Build comparison table
        3. Determine winners per category
        4. Generate final recommendation via LLM
        """
        # 1. Fetch products from real table
        products = await supabase.search_platform_products_by_name(
            product_names, limit_per_name=1
        )

        if len(products) < 2:
            return {
                "comparison": None,
                "message": self._not_found_message(product_names, language),
                "tokens_used": 0,
            }

        # 2. Build comparison rows
        rows = self._build_comparison_rows(products)

        # 3. Build table
        product_labels = [
            p.get("name") or p.get("title", "Unknown") for p in products
        ]
        table = ComparisonTable(
            products=product_labels,
            rows=rows,
        )

        # 4. Generate LLM recommendation
        recommendation, tokens = await self._generate_recommendation(
            llm, products, rows, language
        )

        table.final_recommendation = recommendation
        table.reasoning = recommendation

        return {
            "comparison": table,
            "products": self._build_product_cards(products),
            "message": recommendation,
            "tokens_used": tokens,
        }

    def _build_product_cards(self, products: List[Dict]) -> List[ProductCard]:
        """Build lightweight ProductCard objects for each compared product."""
        cards = []
        for p in products:
            cards.append(ProductCard(
                product_id=p.get("product_id") or p.get("id"),
                product_url=p.get("product_url"),
                name=p.get("name") or p.get("title", ""),
                brand=p.get("brand") or "",
                price=float(p.get("price") or 0),
                currency=p.get("currency") or "UZS",
                image_url=p.get("image_url"),
                condition=p.get("condition"),
                location=p.get("location"),
                in_stock=bool(p.get("in_stock", True)),
            ))
        return cards

    def _build_comparison_rows(self, products: List[Dict]) -> List[ComparisonRow]:
        """Build comparison rows with per-category winners."""
        rows = []

        for label, key in COMPARISON_CATEGORIES:
            values = {}
            for p in products:
                name = p.get("name") or p.get("title", "Unknown")
                val = p.get(key)
                if val is None:
                    val = "N/A"
                elif isinstance(val, bool):
                    val = "Ha" if val else "Yo'q"
                values[name] = str(val)

            winner = self._determine_winner(key, products)
            rows.append(ComparisonRow(
                category=label,
                values=values,
                winner=winner,
            ))

        return rows

    def _determine_winner(self, key: str, products: List[Dict]) -> Optional[str]:
        """Determine winner for a category."""
        # Lower price is better
        if key == "price":
            valid = [
                (p.get("name") or p.get("title", ""), float(p.get(key) or 0))
                for p in products
                if p.get(key) is not None
            ]
            if valid:
                return min(valid, key=lambda x: x[1])[0]

        # Higher is better
        if key in ("rating", "views", "review_count"):
            valid = [
                (p.get("name") or p.get("title", ""), float(p.get(key) or 0))
                for p in products
                if p.get(key) is not None
            ]
            if valid:
                return max(valid, key=lambda x: x[1])[0]

        # Condition quality order
        if key == "condition":
            order = {"new": 4, "used_excellent": 3, "used_good": 2, "used_fair": 1}
            best = None
            best_val = -1
            for p in products:
                v = order.get(p.get("condition", ""), 0)
                if v > best_val:
                    best_val = v
                    best = p.get("name") or p.get("title", "")
            return best

        return None

    async def _generate_recommendation(
        self,
        llm: LLMService,
        products: List[Dict],
        rows: List[ComparisonRow],
        language: str,
    ) -> tuple:
        """Generate a final recommendation based on comparison data."""
        comparison_text = "\n".join(
            f"- {row.category}: "
            + ", ".join(f"{k}: {v}" for k, v in row.values.items())
            + (f" (G'olib: {row.winner})" if row.winner else "")
            for row in rows
        )

        # Add product links to context
        links_text = "\n".join(
            f"- {p.get('name') or p.get('title', '')}: {p.get('product_url', 'link yo\'q')}"
            for p in products
        )

        lang_instruction = {
            "en": "Respond in English.",
            "uz": "O'zbek tilida javob bering.",
            "ru": "Отвечайте на русском языке.",
        }.get(language, "O'zbek tilida javob bering.")

        messages = [
            {
                "role": "system",
                "content": (
                    "Siz House Mobile platformasining yordamchi AI assistantsiz. "
                    "Quyidagi taqqoslash ma'lumotlariga asoslanib aniq va foydali tavsiya bering. "
                    "Qaysi mahsulot qaysi holat uchun yaxshiroq ekanligini tushuntiring. "
                    "Mahsulot havolalarini ham keltiring.\n"
                    f"{lang_instruction}\n\n"
                    f"Taqqoslash:\n{comparison_text}\n\n"
                    f"Mahsulot havolalari:\n{links_text}"
                ),
            },
            {
                "role": "user",
                "content": (
                    f"Quyidagi mahsulotlarni taqqosla va qaysinisini sotib olishni maslahat berasan: "
                    f"{', '.join(p.get('name') or p.get('title', '') for p in products)}"
                ),
            },
        ]

        try:
            result = await llm.complete(messages, temperature=0.7)
            return result["content"], result["tokens"]["total"]
        except Exception as e:
            logger.error(f"Comparison recommendation error: {e}")
            return "Yuqoridagi taqqoslash jadvalini ko'rib chiqing.", 0

    @staticmethod
    def _not_found_message(product_names: List[str], language: str) -> str:
        names = ", ".join(product_names)
        msgs = {
            "en": f"Sorry, I couldn't find all the products to compare: {names}. Please check the product names.",
            "uz": f"Kechirasiz, taqqoslash uchun barcha mahsulotlarni topa olmadim: {names}. Mahsulot nomlarini tekshiring.",
            "ru": f"Извините, не удалось найти все продукты для сравнения: {names}. Проверьте названия.",
        }
        return msgs.get(language, msgs["uz"])
