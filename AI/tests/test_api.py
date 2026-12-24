"""בדיקות לשרת ה־HTTP: זיהוי השואל מה־JWT, שמירת השיחה והזרמת התשובה (בלי מודל)."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
from dataclasses import dataclass, field

from starlette.testclient import TestClient

from api.auth import GUEST, identify_asker
from api.server import create_app
from rag.prompts import SERVICE_UNAVAILABLE_MESSAGE, UserRole

SECRET = "test-secret-that-is-at-least-32-characters"


def encode(part: dict) -> str:
    return base64.urlsafe_b64encode(json.dumps(part).encode()).rstrip(b"=").decode()


def make_token(role: str = "EMPLOYEE", sub: str = "7", secret: str = SECRET, expires_in: int = 3600) -> str:
    unsigned = f"{encode({'alg': 'HS256', 'typ': 'JWT'})}.{encode({'role': role, 'sub': sub, 'exp': time.time() + expires_in})}"
    signature = hmac.new(secret.encode(), unsigned.encode(), hashlib.sha256).digest()
    return f"{unsigned}.{base64.urlsafe_b64encode(signature).rstrip(b'=').decode()}"


@dataclass
class FakeAnswer:
    text: str

    def __iter__(self):
        yield from self.text.split(" ")

    def to_chat_turn(self, question: str):
        return (question, self.text)


@dataclass
class FakeEngine:
    calls: list = field(default_factory=list)
    fail: bool = False

    def answer_question(self, question, role, tracker, chat_history):
        if self.fail:
            raise RuntimeError("quota")
        self.calls.append({"question": question, "role": role, "history": chat_history})
        return FakeAnswer(f"תשובה {len(chat_history)}")


def make_client(engine: FakeEngine) -> TestClient:
    return TestClient(create_app(lambda: engine, SECRET, ["http://localhost:5180"]))


def ask(client: TestClient, question: str = "איך מתקנים?", conversation_id: str = "c1", token: str | None = None):
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    return client.post("/chat", json={"question": question, "conversationId": conversation_id}, headers=headers)


def test_valid_token_gives_site_role():
    assert identify_asker(f"Bearer {make_token('TEAM_LEADER')}", SECRET).role == UserRole.TEAM_LEAD
    assert identify_asker(f"Bearer {make_token('EMPLOYEE', sub='3')}", SECRET).key == "user-3"
    assert identify_asker(f"Bearer {make_token('ORG_ADMIN')}", SECRET).role == UserRole.TEAM_LEAD


def test_bad_tokens_fall_back_to_guest():
    assert identify_asker(None, SECRET) == GUEST
    assert identify_asker("Bearer not-a-token", SECRET) == GUEST
    assert identify_asker(f"Bearer {make_token(secret='another-secret-another-secret-123')}", SECRET) == GUEST
    assert identify_asker(f"Bearer {make_token(expires_in=-10)}", SECRET) == GUEST
    assert identify_asker(f"Bearer {make_token(role='ADMIN')}", SECRET) == GUEST
    assert identify_asker(f"Bearer {make_token()}", "") == GUEST


def test_chat_streams_answer_and_keeps_history():
    engine = FakeEngine()
    with make_client(engine) as client:
        first = ask(client, token=make_token())
        second = ask(client, token=make_token())
    assert first.status_code == 200
    assert first.text == "תשובה0"  # המילים מוזרמות בלי רווחים בבדיקה המדומה
    assert second.text == "תשובה1"
    assert engine.calls[0]["role"] == UserRole.EMPLOYEE


def test_conversations_of_different_users_are_separate():
    engine = FakeEngine()
    with make_client(engine) as client:
        ask(client, token=make_token(sub="1"))
        ask(client, token=make_token(sub="2"))
    assert [len(call["history"]) for call in engine.calls] == [0, 0]


def test_invalid_requests_are_rejected():
    with make_client(FakeEngine()) as client:
        assert ask(client, question="   ").status_code == 400
        assert ask(client, question="א" * 501).status_code == 400
        assert ask(client, conversation_id="").status_code == 400
        assert client.post("/chat", content=b"not json").status_code == 400


def test_engine_failure_returns_friendly_message():
    with make_client(FakeEngine(fail=True)) as client:
        response = ask(client)
    assert response.status_code == 200
    assert response.text == SERVICE_UNAVAILABLE_MESSAGE
