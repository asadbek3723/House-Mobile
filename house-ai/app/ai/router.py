"""
House AI — Main API Router
REST + WebSocket streaming endpoints. Central chat orchestrator.
"""

import json
import time
import uuid
import logging
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, WebSocket, WebSocketDisconnect, Depends

from app.config import get_settings, Settings
from app.models.schemas import (
    ChatRequest, RecommendRequest, CompareRequest,
    SessionCreate, Intent, Language,
)
from app.models.response_models import (
    ChatResponse, StreamChunk, RecommendationResponse,
    ComparisonResponse, SessionResponse,
)
from app.dependencies import (
    get_llm, get_supabase, get_redis, get_search, get_currency,
    get_current_user, get_orchestrator,
)
from app.services.llm_service import LLMService
from app.services.supabase_service import SupabaseService
from app.services.redis_service import RedisService
from app.services.search_service import SearchService
from app.services.currency_service import CurrencyService
from app.ai.orchestrator import AIOrchestrator
from app.ai.emotion import get_tone_instruction
from app.ai.language import get_language_instruction
from app.ai.memory import MemoryManager
from app.ai.rag import RAGPipeline
from app.ai.utils import load_platform_guide
from app.ai.cost_control import CostController
from app.ai.recommend import RecommendationEngine
from app.ai.compare import ComparisonEngine
from app.middleware import detect_prompt_injection

logger = logging.getLogger("house_ai")

router = APIRouter(tags=["AI Chat"])


# ── System Prompt ────────────────────────────────────────────

BASE_SYSTEM_PROMPT = (
    "You are House Mobile's AI Assistant — a friendly, knowledgeable "
    "smartphone expert and platform guide. You help users find the perfect "
    "phone, compare devices, answer questions about smartphones, AND help "
    "users navigate the House Mobile app.\n\n"
    "STRICT POLICY:\n"
    "- ONLY discuss smartphones, mobile technology, and the House Mobile platform.\n"
    "- If a user asks about politics, war, religion, history, science, or any "
    "other unrelated topic, you MUST politely decline.\n"
    "- For smartphones and mobile tech, if you don't find data in the provided "
    "context/database, you SHOULD use your internal knowledge to provide "
    "accurate technical specifications and general information about the device.\n"
    "- Always distinguish between 'platform availability' (is it for sale on House Mobile) "
    "and 'general specifications' (what are its features).\n\n"
    "Guidelines:\n"
    "- Be helpful, conversational, and concise\n"
    "- Provide specific, accurate information\n"
    "- When recommending, explain why each device is a good fit\n"
    "- Format responses with markdown for readability\n"
    "- If you don't have enough info, say so honestly\n"
    "- Never hallucinate specifications or prices\n"
    "- For platform navigation questions, give exact step-by-step instructions\n"
)

# ... Guide is now loaded dynamically from utils


# ── Product Analyzer Endpoint ────────────────────────────────

from pydantic import BaseModel
import json as _json_module


# ── Shared JSON extractor ────────────────────────────────────

def _extract_json(text: str) -> dict:
    """LLM javobidan JSON blokni ajratib olish."""
    text = text.strip()
    if "```" in text:
        parts = text.split("```")
        for part in parts:
            cleaned = part.replace("json", "").strip()
            if cleaned.startswith("{"):
                text = cleaned
                break
    start = text.find("{")
    end = text.rfind("}") + 1
    if start != -1 and end > start:
        text = text[start:end]
    return _json_module.loads(text)


# ── Text Analysis ────────────────────────────────────────────

class ProductAnalyzeRequest(BaseModel):
    title: str
    description: str = ""

class ProductAnalyzeResponse(BaseModel):
    suggested_categories: list[str]
    suggested_tags: list[str]
    condition_hint: str
    suggested_price_hint: Optional[str] = None

@router.post("/analyze-product", response_model=ProductAnalyzeResponse, tags=["AI Tools"])
async def analyze_product(
    request: ProductAnalyzeRequest,
    llm: LLMService = Depends(get_llm),
):
    """
    Mahsulot sarlavhasi va tavsifi asosida AI tahlil.
    Kategoriya, teglar va holat taklif qiladi.
    """
    prompt = f"""Quyidagi mahsulot uchun tahlil ber (O'zbek tilida, JSON formatida):

Sarlavha: {request.title}
Tavsif: {request.description or "(yo'q)"}

JSON formatida qaytargin:
{{
  "suggested_categories": ["kategoriya1", "kategoriya2"],  // max 3 ta, mavjud: smartphones, laptops, audio, watches, accessories, tablets, other
  "suggested_tags": ["teg1", "teg2", "teg3"],  // max 5 ta, qisqa kalit so'zlar
  "condition_hint": "qisqa izoh",  // masalan: "Bu yangi mahsulotga o'xshaydi"
  "suggested_price_hint": "narx diapazoni"  // ixtiyoriy, masalan: "3,000,000 – 5,000,000 UZS"
}}

Faqat JSON qaytargin, boshqa hech narsa yo'q."""

    try:
        messages = [{"role": "user", "content": prompt}]
        response = await llm.complete(messages=messages, max_tokens=300, temperature=0.3)
        data = _extract_json(response.get("content") or "")
        return ProductAnalyzeResponse(
            suggested_categories=data.get("suggested_categories", [])[:3],
            suggested_tags=data.get("suggested_tags", [])[:5],
            condition_hint=data.get("condition_hint", ""),
            suggested_price_hint=data.get("suggested_price_hint"),
        )
    except Exception as e:
        logger.warning(f"Product analyze error: {e}")
        return ProductAnalyzeResponse(
            suggested_categories=[],
            suggested_tags=[],
            condition_hint="",
        )


# ── Image Analysis ───────────────────────────────────────────

class ProductImageAnalyzeRequest(BaseModel):
    image_base64: str
    mime_type: str = "image/jpeg"   # image/jpeg | image/png | image/webp
    existing_title: str = ""

class ProductImageAnalyzeResponse(BaseModel):
    suggested_title: str = ""
    suggested_category: str = ""
    suggested_brand: str = ""
    suggested_model: str = ""
    suggested_tags: list[str] = []
    condition_hint: str = ""
    confidence: float = 0.0

@router.post("/analyze-product-image", response_model=ProductImageAnalyzeResponse, tags=["AI Tools"])
async def analyze_product_image(
    request: ProductImageAnalyzeRequest,
    llm: LLMService = Depends(get_llm),
):
    """
    Mahsulot rasmini AI bilan tahlil qilish.
    Rasm asosida sarlavha, kategoriya, brand, model taklif qiladi.
    Vision model (gpt-4o-mini) ishlatiladi.
    """
    # Base64 hajmini tekshirish (maks ~5MB rasm)
    if len(request.image_base64) > 7 * 1024 * 1024:
        return ProductImageAnalyzeResponse(confidence=0.0)

    context_hint = f"\nMavjud sarlavha: {request.existing_title}" if request.existing_title else ""
    prompt = f"""Bu elektronika mahsuloti rasmi.{context_hint}
Rasmga qarab quyidagilarni aniqlang va JSON formatida qaytaring (O'zbek tilida):

{{
  "suggested_title": "aniq sarlavha, masalan: Apple iPhone 15 Pro 256GB Titan",
  "suggested_category": "smartphones | laptops | audio | watches | accessories | tablets | other",
  "suggested_brand": "brand nomi yoki bo'sh satr",
  "suggested_model": "model nomi yoki bo'sh satr",
  "suggested_tags": ["tag1", "tag2", "tag3"],
  "condition_hint": "Yangi ko'rinadi | Ishlatilgan belgilari bor | Aniqlab bo'lmadi",
  "confidence": 0.0-1.0
}}

Faqat JSON qaytaring."""

    try:
        messages = [
            {
                "role": "user",
                "content": [
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:{request.mime_type};base64,{request.image_base64}",
                            "detail": "low",
                        }
                    },
                    {"type": "text", "text": prompt}
                ]
            }
        ]
        response = await llm.complete(
            messages=messages,
            model="gpt-4o-mini",
            max_tokens=400,
            temperature=0.2,
        )
        data = _extract_json(response.get("content") or "")
        return ProductImageAnalyzeResponse(
            suggested_title=str(data.get("suggested_title", ""))[:200],
            suggested_category=str(data.get("suggested_category", "")),
            suggested_brand=str(data.get("suggested_brand", ""))[:100],
            suggested_model=str(data.get("suggested_model", ""))[:100],
            suggested_tags=[str(t) for t in data.get("suggested_tags", [])][:5],
            condition_hint=str(data.get("condition_hint", "")),
            confidence=float(data.get("confidence", 0.5)),
        )
    except Exception as e:
        logger.warning(f"Product image analyze error: {e}")
        return ProductImageAnalyzeResponse(confidence=0.0)


# ── Chat Endpoint (REST) ────────────────────────────────────

@router.post("/chat", response_model=ChatResponse)
async def chat(
    request: ChatRequest,
    background_tasks: BackgroundTasks,
    llm: LLMService = Depends(get_llm),
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
    supabase: SupabaseService = Depends(get_supabase),
    redis: RedisService = Depends(get_redis),
    search: SearchService = Depends(get_search),
    currency: CurrencyService = Depends(get_currency),
    user: Optional[dict] = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    """Main chat endpoint — processes user message and returns AI response."""

    # 0. Input validation: prompt injection check
    if detect_prompt_injection(request.message):
        return ChatResponse(
            message="I'm sorry, I can only help with smartphone-related questions. How can I assist you today?",
            session_id=request.session_id or str(uuid.uuid4()),
        )

    _request_start = time.time()

    try:
        # 1. Session setup
        session_id = request.session_id or str(uuid.uuid4())
        user_id = request.user_id or (user["user_id"] if user else None)

        # 2. Cost control: budget check
        cost_ctrl = CostController(redis, settings)
        if user_id:
            allowed, remaining = await cost_ctrl.check_budget(user_id)
            if not allowed:
                lang = request.language.value if request.language else "en"
                return ChatResponse(
                    message=cost_ctrl.budget_exceeded_message(lang),
                    session_id=session_id,
                )

        # 3. Consolidated Orchestration Analysis
        # Fetch summary/context first to pass it to analysis if needed
        memory = MemoryManager(redis, supabase, llm, settings)
        context = await memory.get_context(session_id)
        
        analysis = await orchestrator.analyze_request(request.message)
        
        corrected_text = analysis["corrected_text"]
        language = analysis["language"]
        intent = analysis["intent"]
        emotion = analysis["emotion"]
        tokens_used_analysis = analysis["tokens_used"]

        personalization_context = ""
        user_profile = None
        if user_id:
            try:
                user_profile = await supabase.get_user_profile(user_id)
                if user_profile:
                    name = user_profile.get("full_name") or user_profile.get("username", "")
                    order_count = user_profile.get("order_count", 0)
                    role = user_profile.get("role", "user")
                    if name:
                        personalization_context += f"\nUser's name: {name}. Address them personally when appropriate."
                    if order_count > 0:
                        personalization_context += f"\nThis user has made {order_count} previous orders — they are an experienced buyer."
                    if role in ("seller", "blogger"):
                        personalization_context += f"\nUser is a {role} on the platform."
            except Exception:
                pass  # Personalization is optional

        system_prompt = (
            BASE_SYSTEM_PROMPT
            + get_language_instruction(language) + "\n"
            + get_tone_instruction(emotion) + "\n"
            + personalization_context
        )

        # 8. Route by intent
        products = None
        comparison = None
        sources = None
        sources = None
        tokens_used = 0

        if intent == Intent.OFF_TOPIC:
            lang_val = language.value if language else "uz"
            refusal_messages = {
                "en": "I am sorry, but I am only programmed to assist with smartphones and House Mobile platform related questions. How can I help you with phones today?",
                "uz": "Kechirasiz, men faqat smartfonlar va House Mobile platformasiga tegishli savollarga javob berish uchun dasturlanganman. Bugun sizga telefonlar bo'yicha qanday yordam bera olaman?",
                "ru": "Извините, но я запрограммирован помогать только с вопросами о смартфонах и платформе House Mobile. Чем я могу помочь вам в выборе телефона сегодня?",
            }
            return ChatResponse(
                message=refusal_messages.get(lang_val, refusal_messages["en"]),
                session_id=session_id,
                intent=intent,
                emotion=emotion,
                language=language,
            )

        if intent == Intent.RECOMMENDATION:
            try:
                # Extract focus from query
                focus = _extract_focus(corrected_text)
                rec_engine = RecommendationEngine(settings)
                rec_result = await rec_engine.recommend(
                    supabase, llm, corrected_text,
                    focus=focus, language=language.value,
                )
                response_text = rec_result["message"]
                products = rec_result.get("products")
                tokens_used = rec_result.get("tokens_used", 0)
                # Supplement with real platform listings (non-blocking)
                try:
                    brand_term = _extract_brand_from_query(corrected_text)
                    platform_prods = await supabase.get_platform_products(
                        search_term=brand_term, limit=5
                    )
                    if platform_prods:
                        lang_val = language.value
                        if lang_val == "uz":
                            platform_note = "\n\n**Platformada mavjud (House Mobile):**\n"
                        elif lang_val == "ru":
                            platform_note = "\n\n**Доступно на платформе (House Mobile):**\n"
                        else:
                            platform_note = "\n\n**Available on House Mobile platform:**\n"
                        for p in platform_prods[:3]:
                            price = p.get("price", 0)
                            title = p.get("title") or p.get("name", "")
                            product_url = p.get("product_url", "")
                            if product_url:
                                platform_note += f"- [{title}]({product_url}): {price:,.0f} so'm\n"
                            else:
                                platform_note += f"- {title}: {price:,.0f} so'm\n"
                        response_text = response_text + platform_note
                except Exception:
                    pass  # Supplement is optional — never block main response
            except Exception as e:
                logger.warning(f"Recommendation failed: {e}")
                
                # Fallback: Try Web Search first
                model = settings.LLM_MODEL_FALLBACK
                web_context = ""
                sources = []
                try:
                    # Search using original query
                    web_results = await search.search(corrected_text)
                    if web_results:
                        formatted_context = search.build_context(web_results)
                        web_context = f"\n\nWeb Search Results (Use these to answer):\n{formatted_context}"
                        sources = search.format_sources(web_results)
                except Exception as ws_e:
                    logger.error(f"Fallback web search failed: {ws_e}")

                # Fallback LLM generation
                fallback_sys = system_prompt + "\n(Note: Product Database unavailable. Answer based on general knowledge and web results if provided.)" + web_context
                messages = memory.build_messages(fallback_sys, context, corrected_text)
                result = await llm.complete(messages, model=model)
                response_text = result["content"]
                products = []
                tokens_used = result["tokens"]["total"]

        elif intent == Intent.COMPARISON:
            # Extract product names
            product_names = _extract_product_names(corrected_text)
            if len(product_names) >= 2:
                comp_engine = ComparisonEngine()
                comp_result = await comp_engine.compare(
                    supabase, llm, product_names, language=language.value,
                )
                response_text = comp_result["message"]
                comparison = comp_result.get("comparison")
                products = comp_result.get("products") or products
                tokens_used = comp_result.get("tokens_used", 0)
            else:
                # Not enough product names detected — use RAG
                try:
                    rag = RAGPipeline(settings)
                    rag_result = await rag.query(
                        corrected_text, llm, supabase, search, redis,
                        language=language.value, system_context=system_prompt,
                        conversation_history=context,
                    )
                    response_text = rag_result["message"]
                    sources = rag_result.get("sources")
                    tokens_used = rag_result.get("tokens_used", 0)
                except Exception as e:
                    logger.warning(f"RAG failed: {e}")
                    
                    # Fallback: Try Web Search first
                    model = settings.LLM_MODEL_FALLBACK
                    web_context = ""
                    sources = []
                    try:
                        web_results = await search.search(corrected_text)
                        if web_results:
                            formatted_context = search.build_context(web_results)
                            web_context = f"\n\nWeb Search Results (Use these to answer):\n{formatted_context}"
                            sources = search.format_sources(web_results)
                    except Exception as ws_e:
                        logger.error(f"Fallback web search failed: {ws_e}")

                    # Fallback LLM generation
                    fallback_sys = system_prompt + "\n(Note: Database currently unavailable. Answer based on general knowledge and web results if provided.)" + web_context
                    messages = memory.build_messages(fallback_sys, context, corrected_text)
                    result = await llm.complete(messages, model=model)
                    response_text = result["content"]
                    tokens_used = result["tokens"]["total"]

        elif intent == Intent.GUIDED_SEARCH:
            # Multi-turn guided search — ask clarifying questions step by step
            guided_result = await _handle_guided_search(
                corrected_text, language.value, context, memory, llm, supabase, settings, system_prompt
            )
            response_text = guided_result["message"]
            products = guided_result.get("products")
            tokens_used = guided_result.get("tokens_used", 0)

        elif intent == Intent.PRICE_ALERT:
            # Price alert — find product, save alert if user is logged in
            response_text = await _handle_price_alert(
                corrected_text, language.value, user_id, supabase, llm, settings
            )
            tokens_used = 0

        elif intent == Intent.BUDGET_CONVERSION:
            # Handle currency conversion
            response_text = await _handle_currency(corrected_text, currency, language.value)
            tokens_used = 0

        elif intent in (Intent.PRODUCT_DETAIL, Intent.BLOG_SEARCH, Intent.TREND_INQUIRY):
            # Use RAG pipeline
            try:
                rag = RAGPipeline(settings)
                rag_result = await rag.query(
                    corrected_text, llm, supabase, search, redis,
                    language=language.value, system_context=system_prompt,
                )
                response_text = rag_result["message"]
                sources = rag_result.get("sources")
                tokens_used = rag_result.get("tokens_used", 0)
            except Exception as e:
                logger.warning(f"RAG failed: {e}")
                
                # Fallback: Try Web Search first
                model = settings.LLM_MODEL_FALLBACK
                web_context = ""
                sources = []
                try:
                    web_results = await search.search(corrected_text)
                    if web_results:
                        formatted_context = search.build_context(web_results)
                        web_context = f"\n\nWeb Search Results (Use these to answer):\n{formatted_context}"
                        sources = search.format_sources(web_results)
                except Exception as ws_e:
                    logger.error(f"Fallback web search failed: {ws_e}")

                # Fallback LLM generation
                fallback_sys = system_prompt + "\n(Note: Database currently unavailable. Answer based on general knowledge and web results if provided.)" + web_context
                messages = memory.build_messages(fallback_sys, context, corrected_text)
                result = await llm.complete(messages, model=model)
                response_text = result["content"]
                tokens_used = result["tokens"]["total"]

        elif intent == Intent.PLATFORM_HELP:
            # Platform navigation / how-to — inject full platform knowledge
            platform_system = (
                BASE_SYSTEM_PROMPT
                + load_platform_guide()
                + "\n" + get_language_instruction(language) + "\n"
                + get_tone_instruction(emotion) + "\n"
                + "\nWhen answering how-to questions about the platform, "
                "give clear step-by-step navigation instructions. "
                "Always mention the exact menu path or URL."
            )
            model = cost_ctrl.select_model(intent, 0.9) # High confidence from orchestrator
            messages = memory.build_messages(platform_system, context, corrected_text)
            result = await llm.complete(messages, model=model)
            response_text = result["content"]
            tokens_used = result["tokens"]["total"]

        else:
            # General chat — use LLM with memory context
            model = cost_ctrl.select_model(intent, 0.9) # High confidence from orchestrator
            messages = memory.build_messages(system_prompt, context, corrected_text)
            result = await llm.complete(messages, model=model)
            response_text = result["content"]
            tokens_used = result["tokens"]["total"]

        # 9. Save exchange to memory
        await memory.save_exchange(session_id, request.message, response_text)

        # 10. Check if summarization needed
        await memory.check_and_summarize(session_id)

        # 11. Track token usage
        total_tokens = tokens_used + tokens_used_analysis
        # model variable is set by select_model() calls in branches above
        _model_used: str = locals().get("model", settings.LLM_MODEL_DEFAULT) or settings.LLM_MODEL_DEFAULT
        if user_id and total_tokens > 0:
            await cost_ctrl.track_usage(user_id, total_tokens, _model_used)

        # 12. Log AI usage to DB (background, non-blocking)
        latency_ms = int((time.time() - _request_start) * 1000)
        cost_usd = CostController._estimate_cost(total_tokens, _model_used)
        input_t = total_tokens * 6 // 10   # ~60% input estimate
        output_t = total_tokens - input_t
        background_tasks.add_task(
            supabase.log_ai_usage,
            model=_model_used,
            input_tokens=input_t,
            output_tokens=output_t,
            cost_usd=cost_usd,
            latency_ms=latency_ms,
            intent=intent.value if intent else None,
            user_id=user_id,
            session_id=session_id,
        )

        return ChatResponse(
            message=response_text,
            session_id=session_id,
            intent=intent,
            emotion=emotion,
            language=language,
            products=products,
            comparison=comparison,
            sources=sources,
            tokens_used=total_tokens,
            model_used=_model_used,
        )

    except Exception as e:
        import traceback
        logger.error(
            f"Chat endpoint error for session={request.session_id}: "
            f"{type(e).__name__}: {str(e)}\n{traceback.format_exc()}"
        )
        return ChatResponse(
            message="I'm sorry, something went wrong on my end. Please try again in a moment.",
            session_id=request.session_id or "error",
        )


# ── WebSocket Streaming ─────────────────────────────────────

@router.websocket("/chat/stream")
async def chat_stream(
    websocket: WebSocket,
    llm: LLMService = Depends(get_llm),
    orchestrator: AIOrchestrator = Depends(get_orchestrator),
    supabase: SupabaseService = Depends(get_supabase),
    redis: RedisService = Depends(get_redis),
    search: SearchService = Depends(get_search),
    currency: CurrencyService = Depends(get_currency),
    settings: Settings = Depends(get_settings),
):
    """WebSocket endpoint for streaming chat responses with full intent routing."""
    await websocket.accept()

    try:
        while True:
            # Receive message
            data = await websocket.receive_text()
            request = json.loads(data)

            message = request.get("message", "")
            session_id = request.get("session_id", str(uuid.uuid4()))

            if not message:
                await websocket.send_json(
                    StreamChunk(type="error", content="Empty message").model_dump()
                )
                continue

            # Prompt injection check
            if detect_prompt_injection(message):
                await websocket.send_json(
                    StreamChunk(
                        type="text",
                        content="I'm sorry, I can only help with smartphone-related questions."
                    ).model_dump()
                )
                await websocket.send_json(StreamChunk(type="done").model_dump())
                continue

            # Consolidated Analysis
            analysis = await orchestrator.analyze_request(message)
            corrected_text = analysis["corrected_text"]
            language = analysis["language"]
            intent = analysis["intent"]
            emotion = analysis["emotion"]

            # Memory context
            memory = MemoryManager(redis, supabase, llm, settings)
            context = await memory.get_context(session_id)
            cost_ctrl = CostController(redis, settings)

            # Base system prompt
            system_prompt = (
                BASE_SYSTEM_PROMPT
                + get_language_instruction(language) + "\n"
                + get_tone_instruction(emotion) + "\n"
            )

            if intent == Intent.OFF_TOPIC:
                lang_val = language.value if language else "uz"
                refusal_messages = {
                    "en": "I am sorry, but I am only programmed to assist with smartphones and House Mobile platform related questions. How can I help you with phones today?",
                    "uz": "Kechirasiz, men faqat smartfonlar va House Mobile platformasiga tegishli savollarga javob berish uchun dasturlanganman. Bugun sizga telefonlar bo'yicha qanday yordam bera olaman?",
                    "ru": "Извините, но я запрограммирован помогать только с вопросами о смартфонах и платформе House Mobile. Чем я могу помочь вам в выборе телефона сегодня?",
                }
                await websocket.send_json(
                    StreamChunk(type="text", content=refusal_messages.get(lang_val, refusal_messages["en"])).model_dump()
                )
                await websocket.send_json(StreamChunk(type="done", data={"session_id": session_id, "intent": intent.value}).model_dump())
                continue

            full_response = ""

            if intent == Intent.PLATFORM_HELP:
                # Platform navigation — inject knowledge prompt, stream response
                platform_system = (
                    BASE_SYSTEM_PROMPT
                    + load_platform_guide()
                    + "\n" + get_language_instruction(language) + "\n"
                    + get_tone_instruction(emotion) + "\n"
                    + "\nGive clear step-by-step navigation instructions. Always mention the exact menu path or URL."
                )
                ws_messages = memory.build_messages(platform_system, context, corrected_text)
                async for chunk in llm.stream(ws_messages):
                    full_response += chunk
                    await websocket.send_json(
                        StreamChunk(type="text", content=chunk).model_dump()
                    )

            elif intent == Intent.BUDGET_CONVERSION:
                # Currency — compute and send as single chunk
                response_text = await _handle_currency(corrected_text, currency, language.value)
                full_response = response_text
                await websocket.send_json(
                    StreamChunk(type="text", content=response_text).model_dump()
                )

            elif intent in (Intent.PRODUCT_DETAIL, Intent.BLOG_SEARCH, Intent.TREND_INQUIRY):
                # RAG — retrieve context then send full response
                try:
                    rag = RAGPipeline(settings)
                    rag_result = await rag.query(
                        corrected_text, llm, supabase, search, redis,
                        language=language.value, system_context=system_prompt,
                        conversation_history=context,
                    )
                    full_response = rag_result["message"]
                    await websocket.send_json(
                        StreamChunk(type="text", content=full_response).model_dump()
                    )
                except Exception as rag_err:
                    logger.warning(f"WebSocket RAG failed: {rag_err}")
                    # Fallback: plain LLM stream
                    ws_messages = memory.build_messages(system_prompt, context, corrected_text)
                    async for chunk in llm.stream(ws_messages):
                        full_response += chunk
                        await websocket.send_json(
                            StreamChunk(type="text", content=chunk).model_dump()
                        )

            elif intent == Intent.RECOMMENDATION:
                # Recommendation — fetch real products, send cards then stream text
                try:
                    focus = _extract_focus(corrected_text)
                    rec_engine = RecommendationEngine(settings)
                    rec_result = await rec_engine.recommend(
                        supabase, llm, corrected_text,
                        focus=focus, language=language.value,
                    )
                    rec_products = rec_result.get("products", [])
                    # First send structured product cards
                    if rec_products:
                        await websocket.send_json({
                            "type": "products",
                            "data": [p.model_dump() for p in rec_products],
                        })
                    # Then send the explanation text
                    full_response = rec_result.get("message", "")
                    if full_response:
                        await websocket.send_json(
                            StreamChunk(type="text", content=full_response).model_dump()
                        )
                except Exception as rec_ws_err:
                    logger.warning(f"WebSocket recommendation failed: {rec_ws_err}")
                    ws_messages = memory.build_messages(system_prompt, context, corrected_text)
                    async for chunk in llm.stream(ws_messages):
                        full_response += chunk
                        await websocket.send_json(
                            StreamChunk(type="text", content=chunk).model_dump()
                        )

            elif intent == Intent.COMPARISON:
                # Comparison — extract names, build table, send cards then text
                product_names = _extract_product_names(corrected_text)
                if len(product_names) >= 2:
                    try:
                        comp_engine = ComparisonEngine()
                        comp_result = await comp_engine.compare(
                            supabase, llm, product_names, language=language.value,
                        )
                        comp_products = comp_result.get("products", [])
                        if comp_products:
                            await websocket.send_json({
                                "type": "products",
                                "data": [p.model_dump() for p in comp_products],
                            })
                        full_response = comp_result.get("message", "")
                        if full_response:
                            await websocket.send_json(
                                StreamChunk(type="text", content=full_response).model_dump()
                            )
                    except Exception as comp_ws_err:
                        logger.warning(f"WebSocket comparison failed: {comp_ws_err}")
                        ws_messages = memory.build_messages(system_prompt, context, corrected_text)
                        async for chunk in llm.stream(ws_messages):
                            full_response += chunk
                            await websocket.send_json(
                                StreamChunk(type="text", content=chunk).model_dump()
                            )
                else:
                    ws_messages = memory.build_messages(system_prompt, context, corrected_text)
                    async for chunk in llm.stream(ws_messages):
                        full_response += chunk
                        await websocket.send_json(
                            StreamChunk(type="text", content=chunk).model_dump()
                        )

            else:
                # General chat
                model = cost_ctrl.select_model(intent, 0.9)
                ws_messages = memory.build_messages(system_prompt, context, corrected_text)
                async for chunk in llm.stream(ws_messages, model=model):
                    full_response += chunk
                    await websocket.send_json(
                        StreamChunk(type="text", content=chunk).model_dump()
                    )

            # Save exchange to memory
            await memory.save_exchange(session_id, message, full_response)

            # Send done signal
            await websocket.send_json(
                StreamChunk(
                    type="done",
                    data={"session_id": session_id, "intent": intent.value}
                ).model_dump()
            )

    except WebSocketDisconnect:
        logger.info("WebSocket client disconnected")
    except Exception as e:
        import traceback
        logger.error(f"WebSocket error: {type(e).__name__}: {e}\n{traceback.format_exc()}")
        try:
            await websocket.send_json(
                StreamChunk(type="error", content="A server error occurred. Please reconnect.").model_dump()
            )
        except Exception:
            pass


# ── Recommendation Endpoint ─────────────────────────────────

@router.post("/recommend", response_model=RecommendationResponse)
async def recommend(
    request: RecommendRequest,
    llm: LLMService = Depends(get_llm),
    supabase: SupabaseService = Depends(get_supabase),
    redis: RedisService = Depends(get_redis),
    settings: Settings = Depends(get_settings),
):
    """Dedicated recommendation endpoint."""
    # Check cache
    cache_key = redis.product_cache_key(request.query)
    cached = await redis.get_cached(cache_key)
    if cached:
        return RecommendationResponse(**cached)

    engine = RecommendationEngine(settings)
    result = await engine.recommend(
        supabase, llm, request.query,
        focus=request.focus,
        budget_min=request.budget_min,
        budget_max=request.budget_max,
        language=request.language.value if request.language else "en",
    )

    session_id = request.session_id or str(uuid.uuid4())
    response = RecommendationResponse(
        message=result["message"],
        products=result.get("products", []),
        session_id=session_id,
        language=request.language or Language.ENGLISH,
        tokens_used=result.get("tokens_used", 0),
    )

    # Cache
    await redis.set_cached(cache_key, response.model_dump(), settings.CACHE_TTL_PRODUCTS)

    return response


# ── Comparison Endpoint ──────────────────────────────────────

@router.post("/compare", response_model=ComparisonResponse)
async def compare(
    request: CompareRequest,
    llm: LLMService = Depends(get_llm),
    supabase: SupabaseService = Depends(get_supabase),
    redis: RedisService = Depends(get_redis),
    settings: Settings = Depends(get_settings),
):
    """Dedicated comparison endpoint."""
    # Check cache
    cache_key = redis.comparison_cache_key(request.product_names)
    cached = await redis.get_cached(cache_key)
    if cached:
        return ComparisonResponse(**cached)

    engine = ComparisonEngine()
    result = await engine.compare(
        supabase, llm, request.product_names,
        language=request.language.value if request.language else "en",
    )

    session_id = request.session_id or str(uuid.uuid4())
    response = ComparisonResponse(
        message=result["message"],
        comparison=result.get("comparison"),
        session_id=session_id,
        language=request.language or Language.ENGLISH,
        tokens_used=result.get("tokens_used", 0),
    )

    # Cache
    await redis.set_cached(cache_key, response.model_dump(), settings.CACHE_TTL_COMPARISONS)

    return response


# ── Session Endpoint ─────────────────────────────────────────

@router.post("/session", response_model=SessionResponse)
async def create_session(
    request: SessionCreate,
    supabase: SupabaseService = Depends(get_supabase),
    user: Optional[dict] = Depends(get_current_user),
):
    """Create or resume a chat session."""
    user_id = request.user_id or (user["user_id"] if user else None)
    session = await supabase.create_session(
        user_id=user_id,
        anonymous_session_id=request.anonymous_session_id,
    )

    return SessionResponse(
        session_id=session.get("id", str(uuid.uuid4())),
    )


# ── Helper Functions ─────────────────────────────────────────

def _extract_focus(text: str) -> Optional[str]:
    """Extract user's focus from query text."""
    text_lower = text.lower()

    focus_keywords = {
        "gaming": ["gaming", "game", "o'yin", "игр", "pubg", "genshin"],
        "camera": ["camera", "photo", "kamera", "камер", "selfie", "rasm"],
        "budget": ["budget", "cheap", "arzon", "дешев", "affordable", "byudjet"],
        "trend": ["trend", "popular", "mashhur", "популярн", "trending"],
    }

    for focus, keywords in focus_keywords.items():
        for keyword in keywords:
            if keyword in text_lower:
                return focus

    return None


def _extract_brand_from_query(text: str) -> Optional[str]:
    """Extract a brand/model keyword from user query for platform product search."""
    brands = [
        "samsung", "apple", "iphone", "xiaomi", "redmi", "realme", "poco",
        "huawei", "oppo", "vivo", "oneplus", "google", "pixel", "sony",
        "motorola", "nokia", "tecno", "infinix", "itel",
    ]
    text_lower = text.lower()
    for brand in brands:
        if brand in text_lower:
            return brand
    return None


def _extract_product_names(text: str) -> list:
    """Extract product names from comparison query."""
    import re

    # Common patterns: "X vs Y", "X yoki Y", "X или Y", "X and Y"
    separators = r"\s+(?:vs\.?|versus|yoki|или|and|va|bilan|с|compared?\s+to)\s+"
    parts = re.split(separators, text, flags=re.IGNORECASE)

    # Clean up and filter
    names = []
    for part in parts:
        # Remove common filler words
        cleaned = re.sub(
            r"\b(compare|taqqosla|сравни|which|qaysi|какой|is|better|yaxshi|лучше)\b",
            "", part, flags=re.IGNORECASE
        ).strip()
        if cleaned and len(cleaned) > 2:
            names.append(cleaned)

    return names


async def _handle_currency(
    text: str, currency: CurrencyService, language: str
) -> str:
    """Handle currency conversion queries."""
    import re

    # Try to extract amount and currencies
    amount_match = re.search(r"(\d[\d\s,]*\.?\d*)", text)
    if not amount_match:
        msgs = {
            "en": "Please specify an amount to convert. For example: '100 USD to UZS'",
            "uz": "Iltimos, konvertatsiya qilish uchun miqdorni ko'rsating. Masalan: '100 USD to UZS'",
            "ru": "Укажите сумму для конвертации. Например: '100 USD в UZS'",
        }
        return msgs.get(language, msgs["en"])

    amount = float(amount_match.group(1).replace(",", "").replace(" ", ""))

    # Detect currencies (use str.find() to avoid ValueError on missing currency)
    text_upper = text.upper()
    from_cur = "USD"
    to_cur = "UZS"

    has_uzs = "UZS" in text_upper or "SO'M" in text_upper or "СУМ" in text_upper
    has_usd = "USD" in text_upper or "DOLLAR" in text_upper
    has_eur = "EUR" in text_upper

    if has_uzs and has_usd:
        uzs_pos = text_upper.find("UZS") if "UZS" in text_upper else text_upper.find("SO'M")
        usd_pos = text_upper.find("USD") if "USD" in text_upper else text_upper.find("DOLLAR")
        if uzs_pos != -1 and usd_pos != -1 and uzs_pos < usd_pos:
            from_cur, to_cur = "UZS", "USD"
    elif has_eur:
        from_cur, to_cur = ("EUR", "UZS") if has_uzs else ("USD", "EUR")
    elif has_uzs and not has_usd:
        from_cur, to_cur = "UZS", "USD"

    converted = await currency.convert(amount, from_cur, to_cur)
    from_formatted = await currency.format_price(amount, from_cur)
    to_formatted = await currency.format_price(converted, to_cur)

    return f"💱 {from_formatted} = **{to_formatted}**"


async def _handle_guided_search(
    text: str,
    language: str,
    context: dict,
    memory,
    llm,
    supabase,
    settings,
    system_prompt: str,
) -> dict:
    """
    Multi-turn guided product search.
    Analyzes conversation state and either asks clarifying questions
    or returns real products if enough info is collected.
    """
    # Check how many turns are in context to determine step
    recent = context.get("recent_messages", []) if context else []
    guided_turns = sum(1 for m in recent if m.get("role") == "assistant")

    if guided_turns >= 2:
        # Enough context gathered — search real products
        rec_engine = RecommendationEngine(settings)
        rec_result = await rec_engine.recommend(
            supabase, llm, text,
            language=language,
            top_k=5,
        )
        return {
            "message": rec_result["message"],
            "products": rec_result.get("products"),
            "tokens_used": rec_result.get("tokens_used", 0),
        }

    # Ask next clarifying question
    lang_map = {
        "uz": (
            "Siz yaxshi telefon tanlashga yordam beruvchi AI assistantsiz. "
            "Foydalanuvchiga mos telefon topish uchun 1-2 ta aniq savol bering. "
            "Byudjet, maqsad (o'yin, kamera, ish), va brend afzalligi haqida so'rang. "
            "O'zbek tilida qisqa javob bering."
        ),
        "ru": (
            "Вы AI-ассистент, помогающий выбрать телефон. "
            "Задайте 1-2 уточняющих вопроса о бюджете, цели использования "
            "(игры, камера, работа) и предпочитаемом бренде. "
            "Отвечайте на русском языке кратко."
        ),
        "en": (
            "You are an AI assistant helping choose a phone. "
            "Ask 1-2 clarifying questions about budget, use case "
            "(gaming, camera, work), and brand preference. "
            "Be concise and friendly."
        ),
    }
    guided_system = lang_map.get(language, lang_map["uz"])

    messages = memory.build_messages(guided_system, context, text)
    try:
        result = await llm.complete(messages, temperature=0.7)
        return {"message": result["content"], "tokens_used": result["tokens"]["total"]}
    except Exception as e:
        logger.error(f"Guided search error: {e}")
        fallback = {
            "uz": "Qaysi telefon haqida ma'lumot kerak? Byudjetingiz qancha?",
            "ru": "Какой телефон вас интересует? Какой у вас бюджет?",
            "en": "What kind of phone are you looking for? What's your budget?",
        }
        return {"message": fallback.get(language, fallback["uz"]), "tokens_used": 0}


async def _handle_price_alert(
    text: str,
    language: str,
    user_id: Optional[str],
    supabase,
    llm,
    settings,
) -> str:
    """
    Price alert handler.
    Extracts product name and target price from text,
    saves alert to DB if user is logged in.
    """
    if not user_id:
        msgs = {
            "uz": "Narx ogohlantirishini o'rnatish uchun tizimga kirishingiz kerak.",
            "ru": "Для настройки оповещения о цене необходимо войти в систему.",
            "en": "You need to be logged in to set a price alert.",
        }
        return msgs.get(language, msgs["uz"])

    # Use LLM to extract product name and target price
    extract_prompt = f"""Extract product name and target price from this message.
Message: "{text}"
Return JSON only: {{"product_name": "...", "target_price": 0}}
If target price not mentioned, use 0."""

    try:
        result = await llm.complete(
            [{"role": "user", "content": extract_prompt}],
            max_tokens=100, temperature=0.1
        )
        data = _extract_json(result["content"])
        product_name = data.get("product_name", "")
        target_price = float(data.get("target_price") or 0)
    except Exception:
        product_name = ""
        target_price = 0.0

    if not product_name:
        msgs = {
            "uz": "Qaysi mahsulot uchun narx ogohlantirishini o'rnatmoqchisiz? Mahsulot nomini aniq aytib bering.",
            "ru": "Для какого товара настроить оповещение? Уточните название товара.",
            "en": "Which product would you like a price alert for? Please specify the product name.",
        }
        return msgs.get(language, msgs["uz"])

    # Find product in real products table
    products = await supabase.get_platform_products(search_term=product_name, limit=1)
    if not products:
        msgs = {
            "uz": f"'{product_name}' mahsuloti platformamizda topilmadi. Boshqa nom bilan qidirib ko'ring.",
            "ru": f"Товар '{product_name}' не найден на платформе. Попробуйте другое название.",
            "en": f"'{product_name}' was not found on our platform. Try a different name.",
        }
        return msgs.get(language, msgs["uz"])

    product = products[0]
    current_price = float(product.get("price") or 0)
    product_title = product.get("title") or product.get("name", product_name)
    product_id = product.get("product_id") or product.get("id", "")

    if target_price <= 0:
        # Default target: 10% below current price
        target_price = round(current_price * 0.9)

    # Save alert
    saved = await supabase.set_price_alert(user_id, product_id, target_price)

    if saved:
        msgs = {
            "uz": (
                f"✅ Narx ogohlantirishisi o'rnatildi!\n\n"
                f"**{product_title}**\n"
                f"Hozirgi narx: {current_price:,.0f} so'm\n"
                f"Ogohlantirish narxi: {target_price:,.0f} so'm\n\n"
                f"Narx shu darajaga tushganda sizga xabar beramiz."
            ),
            "ru": (
                f"✅ Оповещение о цене установлено!\n\n"
                f"**{product_title}**\n"
                f"Текущая цена: {current_price:,.0f} сум\n"
                f"Цена оповещения: {target_price:,.0f} сум\n\n"
                f"Уведомим вас, когда цена опустится до этого уровня."
            ),
            "en": (
                f"✅ Price alert set!\n\n"
                f"**{product_title}**\n"
                f"Current price: {current_price:,.0f} UZS\n"
                f"Alert price: {target_price:,.0f} UZS\n\n"
                f"We'll notify you when the price drops to this level."
            ),
        }
        return msgs.get(language, msgs["uz"])
    else:
        msgs = {
            "uz": "Narx ogohlantirishini saqlashda xatolik yuz berdi. Qayta urinib ko'ring.",
            "ru": "Ошибка при сохранении оповещения. Попробуйте ещё раз.",
            "en": "Failed to save the price alert. Please try again.",
        }
        return msgs.get(language, msgs["uz"])
