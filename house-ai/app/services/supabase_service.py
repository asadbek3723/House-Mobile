"""
House AI — Supabase Service
Async Supabase client for products, blog posts, chat sessions, and vector search.
"""

import logging
from typing import Optional, List, Dict, Any
from datetime import datetime

from supabase import create_client, Client

from app.config import Settings, get_settings

logger = logging.getLogger("house_ai")


class SupabaseService:
    """Supabase async client wrapper."""

    def __init__(self, settings: Settings):
        self.client: Client = create_client(
            settings.SUPABASE_URL,
            settings.SUPABASE_SERVICE_KEY or settings.SUPABASE_KEY,
        )
        self.url = settings.SUPABASE_URL
        self.key = settings.SUPABASE_SERVICE_KEY or settings.SUPABASE_KEY
        self.platform_url = settings.PLATFORM_URL

    # ── Vector Search ────────────────────────────────────

    async def vector_search(
        self,
        table: str,
        query_embedding: List[float],
        top_k: int = 3,
        threshold: float = 0.75,
    ) -> List[Dict[str, Any]]:
        """Perform pgvector similarity search via RPC."""
        try:
            result = self.client.rpc(
                "match_documents",
                {
                    "query_embedding": query_embedding,
                    "match_count": top_k,
                    "match_threshold": threshold,
                    "target_table": table,
                },
            ).execute()
            return result.data or []
        except Exception as e:
            logger.error(f"Vector search error: {e}")
            return []

    async def search_products_by_embedding(
        self,
        query_embedding: List[float],
        top_k: int = 3,
        threshold: float = 0.75,
    ) -> List[Dict[str, Any]]:
        """Search products by vector similarity."""
        try:
            result = self.client.rpc(
                "match_products",
                {
                    "query_embedding": query_embedding,
                    "match_count": top_k,
                    "match_threshold": threshold,
                },
            ).execute()
            return result.data or []
        except Exception as e:
            logger.error(f"Product vector search error: {e}")
            return []

    async def search_blog_posts_by_embedding(
        self,
        query_embedding: List[float],
        top_k: int = 3,
        threshold: float = 0.75,
    ) -> List[Dict[str, Any]]:
        """Search blog posts by vector similarity."""
        try:
            result = self.client.rpc(
                "match_blog_posts",
                {
                    "query_embedding": query_embedding,
                    "match_count": top_k,
                    "match_threshold": threshold,
                },
            ).execute()
            return result.data or []
        except Exception as e:
            logger.error(f"Blog post vector search error: {e}")
            return []

    # ── Products ─────────────────────────────────────────

    async def get_products(
        self,
        brand: Optional[str] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        limit: int = 10,
    ) -> List[Dict[str, Any]]:
        """Fetch products with optional filters."""
        try:
            query = self.client.table("ai_products").select("*")
            if brand:
                query = query.ilike("brand", f"%{brand}%")
            if min_price is not None:
                query = query.gte("price", min_price)
            if max_price is not None:
                query = query.lte("price", max_price)
            query = query.limit(limit)
            result = query.execute()
            return result.data or []
        except Exception as e:
            logger.error(f"Get products error: {e}")
            return []

    async def get_product_by_name(self, name: str) -> Optional[Dict[str, Any]]:
        """Find a product by name (fuzzy match)."""
        try:
            result = (
                self.client.table("ai_products")
                .select("*")
                .ilike("name", f"%{name}%")
                .limit(1)
                .execute()
            )
            return result.data[0] if result.data else None
        except Exception as e:
            logger.error(f"Get product by name error: {e}")
            return None

    async def get_products_by_names(self, names: List[str]) -> List[Dict[str, Any]]:
        """Find multiple products by their names."""
        products = []
        for name in names:
            product = await self.get_product_by_name(name)
            if product:
                products.append(product)
        return products

    def _build_product_url(self, product_id: str) -> str:
        """Build a direct product URL from its ID."""
        return f"{self.platform_url}/product/{product_id}"

    def _normalize_product(self, p: Dict[str, Any]) -> Dict[str, Any]:
        """Normalize a raw products row: add product_url, handle images."""
        pid = p.get("id", "")
        p["product_id"] = pid
        p["product_url"] = self._build_product_url(pid) if pid else None
        # Resolve first image
        images = p.get("images") or []
        if isinstance(images, list) and images:
            p["image_url"] = images[0]
        elif isinstance(images, str):
            p["image_url"] = images
        else:
            p["image_url"] = None
        # Alias title → name for ProductCard compatibility
        p.setdefault("name", p.get("title", ""))
        p.setdefault("brand", p.get("brand") or "")
        p.setdefault("in_stock", p.get("in_stock", True))
        p.setdefault("currency", p.get("currency", "UZS"))
        return p

    async def get_platform_products(
        self,
        category: Optional[str] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        search_term: Optional[str] = None,
        brand: Optional[str] = None,
        limit: int = 10,
    ) -> List[Dict[str, Any]]:
        """
        Fetch real platform listings from the products table.
        These are actual user-listed products with real prices and availability.
        """
        try:
            query = (
                self.client.table("products")
                .select(
                    "id, title, price, currency, images, category, brand, "
                    "condition, location, in_stock, created_at"
                )
                .eq("status", "active")
                .eq("in_stock", True)
            )
            if category:
                query = query.ilike("category", f"%{category}%")
            if brand:
                query = query.ilike("brand", f"%{brand}%")
            if min_price is not None:
                query = query.gte("price", min_price)
            if max_price is not None:
                query = query.lte("price", max_price)
            if search_term:
                query = query.ilike("title", f"%{search_term}%")
            result = query.order("created_at", desc=True).limit(limit).execute()
            return [self._normalize_product(p) for p in (result.data or [])]
        except Exception as e:
            logger.error(f"Get platform products error: {e}")
            return []

    async def search_platform_products_by_name(
        self,
        names: List[str],
        limit_per_name: int = 2,
    ) -> List[Dict[str, Any]]:
        """Search real products table by a list of product names (for compare engine)."""
        results: List[Dict[str, Any]] = []
        seen_ids: set = set()
        for name in names:
            try:
                result = (
                    self.client.table("products")
                    .select(
                        "id, title, price, currency, images, category, brand, "
                        "condition, location, in_stock, created_at"
                    )
                    .eq("status", "active")
                    .ilike("title", f"%{name}%")
                    .limit(limit_per_name)
                    .execute()
                )
                for p in (result.data or []):
                    if p["id"] not in seen_ids:
                        seen_ids.add(p["id"])
                        results.append(self._normalize_product(p))
            except Exception as e:
                logger.error(f"Search products by name '{name}' error: {e}")
        return results

    async def get_personalized_products(
        self,
        user_id: str,
        limit: int = 5,
    ) -> List[Dict[str, Any]]:
        """
        Return products matching the user's interest categories.
        Falls back to latest products if no interests found.
        """
        try:
            # Try to get user interests from the user_interests table
            interests_result = (
                self.client.table("user_interests")
                .select("category, brand")
                .eq("user_id", user_id)
                .limit(5)
                .execute()
            )
            interests = interests_result.data or []
            if interests:
                categories = [i["category"] for i in interests if i.get("category")]
                brands = [i["brand"] for i in interests if i.get("brand")]
                # Build OR filter for categories
                if categories:
                    query = (
                        self.client.table("products")
                        .select(
                            "id, title, price, currency, images, category, brand, "
                            "condition, location, in_stock, created_at"
                        )
                        .eq("status", "active")
                        .eq("in_stock", True)
                        .in_("category", categories)
                        .order("created_at", desc=True)
                        .limit(limit)
                    )
                    result = query.execute()
                    if result.data:
                        return [self._normalize_product(p) for p in result.data]
            # Fallback: just return latest products
            result = (
                self.client.table("products")
                .select(
                    "id, title, price, currency, images, category, brand, "
                    "condition, location, in_stock, created_at"
                )
                .eq("status", "active")
                .eq("in_stock", True)
                .order("created_at", desc=True)
                .limit(limit)
                .execute()
            )
            return [self._normalize_product(p) for p in (result.data or [])]
        except Exception as e:
            logger.error(f"Get personalized products error: {e}")
            return []

    async def set_price_alert(
        self,
        user_id: str,
        product_id: str,
        target_price: float,
        currency: str = "UZS",
    ) -> bool:
        """Save a price alert for a user on a specific product."""
        try:
            self.client.table("price_alerts").upsert(
                {
                    "user_id": user_id,
                    "product_id": product_id,
                    "target_price": target_price,
                    "currency": currency,
                    "is_active": True,
                },
                on_conflict="user_id,product_id",
            ).execute()
            return True
        except Exception as e:
            logger.error(f"Set price alert error: {e}")
            return False

    async def get_user_profile(self, user_id: str) -> Optional[Dict[str, Any]]:
        """
        Fetch user profile for personalization context.
        Returns name, role, and order count.
        """
        try:
            result = (
                self.client.table("profiles")
                .select("id, full_name, username, role, created_at")
                .eq("id", user_id)
                .single()
                .execute()
            )
            profile = result.data
            if not profile:
                return None
            # Get order count for personalization context
            order_result = (
                self.client.table("orders")
                .select("id", count="exact")
                .eq("user_id", user_id)
                .execute()
            )
            profile["order_count"] = order_result.count or 0
            return profile
        except Exception as e:
            logger.error(f"Get user profile error: {e}")
            return None

    # ── Chat Sessions ────────────────────────────────────

    async def create_session(
        self,
        user_id: Optional[str] = None,
        anonymous_session_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Create a new chat session."""
        try:
            data = {"created_at": datetime.utcnow().isoformat()}
            if user_id:
                data["user_id"] = user_id
            if anonymous_session_id:
                data["anonymous_session_id"] = anonymous_session_id

            result = (
                self.client.table("chat_sessions").insert(data).execute()
            )
            return result.data[0] if result.data else {}
        except Exception as e:
            logger.error(f"Create session error: {e}")
            return {}

    async def get_session(self, session_id: str) -> Optional[Dict[str, Any]]:
        """Get a chat session by ID."""
        try:
            result = (
                self.client.table("chat_sessions")
                .select("*")
                .eq("id", session_id)
                .limit(1)
                .execute()
            )
            return result.data[0] if result.data else None
        except Exception as e:
            logger.error(f"Get session error: {e}")
            return None

    # ── Chat Messages ────────────────────────────────────

    async def save_message(
        self,
        session_id: str,
        role: str,
        content: str,
        summary: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Save a chat message."""
        try:
            data = {
                "session_id": session_id,
                "role": role,
                "content": content,
                "created_at": datetime.utcnow().isoformat(),
            }
            if summary:
                data["summary"] = summary

            result = (
                self.client.table("chat_messages").insert(data).execute()
            )
            return result.data[0] if result.data else {}
        except Exception as e:
            logger.error(f"Save message error: {e}")
            return {}

    async def get_session_messages(
        self,
        session_id: str,
        limit: int = 10,
    ) -> List[Dict[str, Any]]:
        """Get recent messages for a session."""
        try:
            result = (
                self.client.table("chat_messages")
                .select("*")
                .eq("session_id", session_id)
                .order("created_at", desc=True)
                .limit(limit)
                .execute()
            )
            messages = result.data or []
            messages.reverse()  # chronological order
            return messages
        except Exception as e:
            logger.error(f"Get messages error: {e}")
            return []

    # ── Summaries ────────────────────────────────────────

    async def save_summary(self, session_id: str, summary: str) -> None:
        """Save conversation summary for a session."""
        try:
            # Upsert the latest summary message
            await self.save_message(session_id, "system", summary, summary=summary)
        except Exception as e:
            logger.error(f"Save summary error: {e}")

    async def get_previous_summary(self, session_id: str) -> Optional[str]:
        """Get the most recent summary for a session."""
        try:
            result = (
                self.client.table("chat_messages")
                .select("summary")
                .eq("session_id", session_id)
                .not_.is_("summary", "null")
                .order("created_at", desc=True)
                .limit(1)
                .execute()
            )
            if result.data and result.data[0].get("summary"):
                return result.data[0]["summary"]
            return None
        except Exception as e:
            logger.error(f"Get summary error: {e}")
            return None

    # ── AI Usage Logging ─────────────────────────────────

    async def log_ai_usage(
        self,
        model: str,
        input_tokens: int,
        output_tokens: int,
        cost_usd: float,
        latency_ms: int,
        intent: Optional[str] = None,
        user_id: Optional[str] = None,
        session_id: Optional[str] = None,
    ) -> None:
        """
        Persist AI usage stats to ai_usage_logs table.
        Silent fail — never blocks the main response.
        """
        try:
            self.client.table("ai_usage_logs").insert({
                "user_id": user_id,
                "session_id": session_id,
                "model": model,
                "intent": intent,
                "input_tokens": input_tokens,
                "output_tokens": output_tokens,
                "total_tokens": input_tokens + output_tokens,
                "cost_usd": cost_usd,
                "latency_ms": latency_ms,
            }).execute()
        except Exception as e:
            logger.error(f"AI usage log error (non-fatal): {e}")
