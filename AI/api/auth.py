"""זיהוי השואל לפי ה־JWT של אתר CheckIn.

האתר כבר יודע מי מחובר, ולכן התפקיד לא נבחר ידנית כמו ב־Streamlit (README סעיף 4).
החתימה נבדקת עם אותו JWT_SECRET של השרת. בלי טוקן תקין, השואל נחשב גולש.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
from dataclasses import dataclass

from rag.prompts import UserRole

# מנהל ארגון (תוספת של Claude) מקבל את התשובות של ראש צוות: הוא מנהל את כל הצוותים
SITE_ROLES = {"EMPLOYEE": UserRole.EMPLOYEE, "TEAM_LEADER": UserRole.TEAM_LEAD, "ORG_ADMIN": UserRole.TEAM_LEAD}


@dataclass(frozen=True)
class Asker:
    # מזהה קבוע לשואל, כדי ששיחות של משתמשים שונים לא יתערבבו
    key: str
    role: UserRole


GUEST = Asker(key="guest", role=UserRole.GUEST)


def decode_base64url(part: str) -> bytes:
    return base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))


def read_verified_claims(token: str, secret: str) -> dict | None:
    """מחזירה את תוכן הטוקן רק אם החתימה (HS256) תקינה והוא לא פג."""
    try:
        header_part, payload_part, signature_part = token.split(".")
        if json.loads(decode_base64url(header_part)).get("alg") != "HS256":
            return None
        signed = f"{header_part}.{payload_part}".encode()
        expected = hmac.new(secret.encode(), signed, hashlib.sha256).digest()
        if not hmac.compare_digest(expected, decode_base64url(signature_part)):
            return None
        claims = json.loads(decode_base64url(payload_part))
    except (ValueError, AttributeError):
        return None
    if not isinstance(claims, dict) or claims.get("exp", 0) < time.time():
        return None
    return claims


def identify_asker(authorization: str | None, secret: str) -> Asker:
    if not secret or not authorization or not authorization.startswith("Bearer "):
        return GUEST
    claims = read_verified_claims(authorization.removeprefix("Bearer ").strip(), secret)
    if not claims or claims.get("role") not in SITE_ROLES:
        return GUEST
    return Asker(key=f"user-{claims.get('sub')}", role=SITE_ROLES[claims["role"]])
