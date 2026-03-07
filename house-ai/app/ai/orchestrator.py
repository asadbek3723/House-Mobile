"""
House AI — Orchestrator
Consolidates intent, language, and emotion detection into a single LLM call.
"""

import json
import logging
from typing import Dict, Optional, Tuple, Any

from app.services.llm_service import LLMService
from app.models.schemas import Intent, Language, Emotion

logger = logging.getLogger("house_ai")

class AIOrchestrator:
    """Consolidated orchestrator for House AI."""

    def __init__(self, llm: LLMService):
        self.llm = llm

    async def analyze_request(self, message: str, context_summary: Optional[str] = None) -> Dict[str, Any]:
        """
        Analyze user request in a single LLM call to get:
        intent, language, emotion, and corrected_text.
        """
        system_prompt = (
            "You are a linguistic analyzer for House Mobile AI. "
            "Analyze the user's message and return a JSON object with the following fields:\n"
            "- intent: One of [recommendation, comparison, product_detail, blog_search, trend_inquiry, budget_conversion, platform_help, general_chat, off_topic]\n"
            "  IMPORTANT: If the user mentions a specific smartphone model (like 'Note 20 Ultra', 'iPhone', etc.), "
            "  set intent to 'product_detail' or 'comparison' (if multiple), even if they ask for 'info' or 'how to find'.\n"
            "- language: One of [uz, ru, en]\n"
            "- emotion: One of [happy, confused, frustrated, angry, excited, neutral]\n"
            "- corrected_text: The user's message with light typo correction and normalization.\n"
            "- reasoning: Brief internal reasoning for this classification.\n\n"
            "Respond ONLY with valid JSON."
        )

        messages = [
            {"role": "system", "content": system_prompt},
        ]

        if context_summary:
            messages.append({"role": "system", "content": f"Conversation Summary: {context_summary}"})

        messages.append({"role": "user", "content": message})

        try:
            # Use gpt-4o-mini for fast, cheap analysis
            result = await self.llm.complete(
                messages, 
                model="gpt-4o-mini", 
                response_format={"type": "json_object"}, 
                temperature=0.1
            )
            data = json.loads(result["content"])
            
            # Map strings to Enums
            return {
                "intent": Intent(data.get("intent", "general_chat")),
                "language": Language(data.get("language", "uz")),
                "emotion": Emotion(data.get("emotion", "neutral")),
                "corrected_text": data.get("corrected_text", message),
                "tokens_used": result["tokens"]["total"]
            }
        except Exception as e:
            logger.error(f"Orchestrator analysis failed: {e}")
            # Fallback to defaults
            return {
                "intent": Intent.GENERAL_CHAT,
                "language": Language.UZBEK,
                "emotion": Emotion.NEUTRAL,
                "corrected_text": message,
                "tokens_used": 0
            }
