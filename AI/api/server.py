"""שרת HTTP קטן שמחבר את מנוע ה־RAG לאתר CheckIn.

הרצה (מתיקיית הפרויקט):
    uvicorn api.server:app --port 8001

השרת רק מעביר: מזהה את השואל מה־JWT, שומר את מצב השיחה ומזרים את התשובה.
כל הלוגיקה נשארת ב־rag/, בדיוק כמו בממשק ה־Streamlit.
"""

from __future__ import annotations

import logging
import os
from collections import OrderedDict
from collections.abc import Callable, Iterator
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from typing import Any

from starlette.applications import Starlette
from starlette.middleware import Middleware
from starlette.middleware.cors import CORSMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, StreamingResponse
from starlette.routing import Route

import config  # noqa: F401  (טוען את .env)
from api.auth import identify_asker
from rag.conversation_tracker import ConversationTracker
from rag.prompts import SERVICE_UNAVAILABLE_MESSAGE

logger = logging.getLogger(__name__)

MAX_QUESTION_LENGTH = 500
MAX_CONVERSATION_ID_LENGTH = 64
MAX_STORED_CONVERSATIONS = 500
MAX_HISTORY_TURNS = 10


@dataclass
class Conversation:
    tracker: ConversationTracker = field(default_factory=ConversationTracker)
    history: list[Any] = field(default_factory=list)  # list[ChatTurn]


class ConversationStore:
    """שיחות פעילות בזיכרון. כשיש יותר מדי, הישנה ביותר נמחקת."""

    def __init__(self, max_size: int = MAX_STORED_CONVERSATIONS) -> None:
        self.max_size = max_size
        self.conversations: OrderedDict[str, Conversation] = OrderedDict()

    def get(self, key: str) -> Conversation:
        conversation = self.conversations.pop(key, None) or Conversation()
        self.conversations[key] = conversation
        if len(self.conversations) > self.max_size:
            self.conversations.popitem(last=False)
        return conversation


def stream_answer(engine: Any, question: str, role: Any, conversation: Conversation) -> Iterator[str]:
    try:
        answer = engine.answer_question(
            question=question,
            role=role,
            tracker=conversation.tracker,
            chat_history=list(conversation.history),
        )
        yield from answer
    except Exception:
        logger.exception("Answering failed")
        yield SERVICE_UNAVAILABLE_MESSAGE
        return
    conversation.history.append(answer.to_chat_turn(question))
    del conversation.history[:-MAX_HISTORY_TURNS]


def read_chat_request(body: Any) -> tuple[str, str] | None:
    """מחזירה (שאלה, מזהה שיחה), או None אם הבקשה לא תקינה."""
    if not isinstance(body, dict):
        return None
    question = body.get("question")
    conversation_id = body.get("conversationId")
    if not isinstance(question, str) or not isinstance(conversation_id, str):
        return None
    question = question.strip()
    if not 0 < len(question) <= MAX_QUESTION_LENGTH:
        return None
    if not 0 < len(conversation_id) <= MAX_CONVERSATION_ID_LENGTH:
        return None
    return question, conversation_id


def create_app(load_engine: Callable[[], Any], jwt_secret: str, allowed_origins: list[str]) -> Starlette:
    store = ConversationStore()

    @asynccontextmanager
    async def lifespan(app: Starlette):
        app.state.engine = load_engine()
        yield

    async def chat(request: Request) -> StreamingResponse | JSONResponse:
        try:
            parsed = read_chat_request(await request.json())
        except ValueError:
            parsed = None
        if parsed is None:
            return JSONResponse({"error": "בקשה לא תקינה"}, status_code=400)
        question, conversation_id = parsed
        asker = identify_asker(request.headers.get("authorization"), jwt_secret)
        conversation = store.get(f"{asker.key}:{conversation_id}")
        return StreamingResponse(
            stream_answer(request.app.state.engine, question, asker.role, conversation),
            media_type="text/plain; charset=utf-8",
            headers={"Cache-Control": "no-cache"},
        )

    async def health(_: Request) -> JSONResponse:
        return JSONResponse({"status": "ok"})

    return Starlette(
        routes=[Route("/chat", chat, methods=["POST"]), Route("/health", health)],
        middleware=[
            Middleware(
                CORSMiddleware,
                allow_origins=allowed_origins,
                allow_methods=["POST", "GET"],
                allow_headers=["Authorization", "Content-Type"],
            )
        ],
        lifespan=lifespan,
    )


def load_answer_engine() -> Any:
    from rag.engine import create_answer_engine  # ייבוא כבד, רק בהפעלה האמיתית

    return create_answer_engine()


app = create_app(
    load_engine=load_answer_engine,
    jwt_secret=os.getenv("JWT_SECRET", ""),
    allowed_origins=os.getenv("ASSISTANT_ALLOWED_ORIGINS", "http://localhost:5180").split(","),
)
