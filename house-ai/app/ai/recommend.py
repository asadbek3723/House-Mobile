"""
House AI — Recommendation Engine
Real platform products with relevance-based ranking.
"""

import logging
from typing import List, Dict, Optional

from app.models.response_models import ProductCard
from app.services.supabase_service import SupabaseService
from app.services.llm_service import LLMService
from app.config import Settings

logger = logging.getLogger("house_ai")


class RecommendationEngine:
    """Platform product recommendation engine."""

    def __init__(self, settings: Settings):
        self.settings = settings

    def _calculate_score(self, product: Dict, budget_max: Optional[float]) -> float:
        """
        Derive a relevance score from real product fields.
        Uses: rating (0-5 → 0-10), views (popularity), price fit.
        """
        score = 5.0  # base score

        # Rating boost (rating is 0-5 scale typically)
        rating = float(product.get("rating") or 0)
        if rating > 0:
            score = rating * 2  # convert to 0-10

        # Popularity boost from views
        views = int(product.get("views") or 0)
        if views > 1000:
            score += 1.0
        elif views > 100:
            score += 0.5

        # Price fit bonus (product within budget)
        if budget_max and budget_max > 0:
            price = float(product.get("price") or 0)
            if price > 0 and price <= budget_max:
                fit_ratio = 1 - (price / budget_max)
                score += fit_ratio * 0.5  # small bonus for more affordable options

        # Condition bonus
        condition = product.get("condition", "")
        if condition == "new":
            score += 0.5
        elif condition == "used_excellent":
            score += 0.3

        return round(min(score, 10.0), 2)

    def _extract_search_term(self, query: str, focus: Optional[str]) -> Optional[str]:
        """Extract a simple search keyword from query for DB search."""
        # Use focus if provided (e.g. "gaming", "camera")
        if focus and len(focus) > 3:
            return focus
        # Use the first 3 meaningful words from query
        stop_words = {"menga", "kerak", "tavsiya", "qil", "ber", "the", "a", "an",
                      "for", "with", "and", "buy", "need", "want", "find", "get",
                      "uchun", "yaxshi", "eng", "qanday", "qaysi"}
        words = [w for w in query.lower().split() if w not in stop_words and len(w) > 2]
        return " ".join(words[:2]) if words else None

    async def recommend(
        self,
        supabase: SupabaseService,
        llm: LLMService,
        query: str,
        focus: Optional[str] = None,
        budget_min: Optional[float] = None,
        budget_max: Optional[float] = None,
        category: Optional[str] = None,
        language: str = "en",
        top_k: int = 5,
    ) -> Dict:
        """
        Recommendation pipeline using real platform products:
        1. Fetch matching products from the real products table
        2. Score and rank by relevance
        3. Generate explanation via LLM
        """
        search_term = self._extract_search_term(query, focus)

        # 1. Fetch real platform products
        products = await supabase.get_platform_products(
            category=category,
            min_price=budget_min,
            max_price=budget_max,
            search_term=search_term,
            limit=20,
        )

        # If search_term filtered too tightly, retry without it
        if not products and search_term:
            products = await supabase.get_platform_products(
                category=category,
                min_price=budget_min,
                max_price=budget_max,
                limit=20,
            )

        if not products:
            return {
                "products": [],
                "message": self._no_products_message(language),
                "tokens_used": 0,
            }

        # 2. Score and rank
        scored = [
            (self._calculate_score(p, budget_max), p)
            for p in products
        ]
        scored.sort(key=lambda x: x[0], reverse=True)
        top_products = scored[:top_k]

        # 3. Build product cards
        cards = []
        for score, p in top_products:
            specs: Dict[str, str] = {}
            raw_specs = p.get("specs") or {}
            if isinstance(raw_specs, dict):
                specs = {k: str(v) for k, v in raw_specs.items()}

            card = ProductCard(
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
                overall_score=score,
                strengths=self._identify_strengths(p),
                weaknesses=[],
                best_for=self._best_use_case(p, focus),
                specs=specs,
            )
            cards.append(card)

        # 4. Generate explanation
        explanation, tokens = await self._generate_explanation(
            llm, cards, query, focus, language
        )

        return {
            "products": cards,
            "message": explanation,
            "tokens_used": tokens,
        }

    def _identify_strengths(self, product: Dict) -> List[str]:
        """Identify product strengths from real product fields."""
        strengths = []

        if product.get("condition") == "new":
            strengths.append("Yangi holat")
        elif product.get("condition") == "used_excellent":
            strengths.append("A'lo holat")

        rating = float(product.get("rating") or 0)
        review_count = int(product.get("review_count") or 0)
        if rating >= 4.5 and review_count > 0:
            strengths.append(f"Yuqori reyting: {rating}/5 ({review_count} sharh)")
        elif rating >= 4.0:
            strengths.append(f"Yaxshi reyting: {rating}/5")

        if product.get("delivery_available"):
            strengths.append("Yetkazib berish mavjud")

        if product.get("warranty"):
            strengths.append(f"Kafolat: {product['warranty']}")

        return strengths or ["Platformada mavjud"]

    def _best_use_case(self, product: Dict, focus: Optional[str]) -> str:
        """Determine best use case from focus or category."""
        if focus:
            focus_lower = focus.lower()
            if any(w in focus_lower for w in ["gaming", "game", "o'yin"]):
                return "O'yin va yuqori unumdorlik"
            if any(w in focus_lower for w in ["camera", "photo", "kamera"]):
                return "Fotografiya va kontent yaratish"
            if any(w in focus_lower for w in ["budget", "arzon", "cheap"]):
                return "Tejamkor narxda kundalik foydalanish"
        category = (product.get("category") or "").lower()
        if "phone" in category or "telefon" in category:
            return "Kundalik smartfon foydalanish"
        return "Umumiy maqsadda foydalanish"

    async def _generate_explanation(
        self,
        llm: LLMService,
        cards: List[ProductCard],
        query: str,
        focus: Optional[str],
        language: str,
    ) -> tuple:
        """Generate natural language explanation of recommendations."""
        products_text = "\n".join(
            f"- {c.name} ({c.brand}): {c.price:,.0f} {c.currency}"
            + (f", Reyting: {c.overall_score}/10" if c.overall_score else "")
            + (f", Holat: {c.condition}" if c.condition else "")
            + (f", Joylashuv: {c.location}" if c.location else "")
            + (f", Link: {c.product_url}" if c.product_url else "")
            for c in cards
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
                    "Quyidagi real platformadagi mahsulotlar ro'yxatiga asoslanib "
                    "foydalanuvchiga foydali tavsiya bering. "
                    "Mahsulot linkini ham eslatib o'ting. "
                    f"{lang_instruction}\n\n"
                    f"Platformadagi mahsulotlar:\n{products_text}"
                ),
            },
            {"role": "user", "content": query},
        ]

        if focus:
            messages[0]["content"] += f"\nFoydalanuvchi fokusi: {focus}"

        try:
            result = await llm.complete(messages, temperature=0.7)
            return result["content"], result["tokens"]["total"]
        except Exception as e:
            logger.error(f"Recommendation explanation error: {e}")
            return "Platformamizdagi eng yaxshi variantlarni taqdim etdim.", 0

    @staticmethod
    def _no_products_message(language: str) -> str:
        msgs = {
            "en": "Sorry, I couldn't find any products matching your criteria on our platform. Try adjusting your budget or preferences.",
            "uz": "Kechirasiz, platformamizda mezonlaringizga mos mahsulot topilmadi. Byudjet yoki talablarni o'zgartirib ko'ring.",
            "ru": "Извините, на нашей платформе не нашлось товаров по вашим критериям. Попробуйте изменить бюджет или предпочтения.",
        }
        return msgs.get(language, msgs["uz"])
