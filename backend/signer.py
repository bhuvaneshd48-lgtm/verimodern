"""Ed25519 signing and pinned-key verification helpers."""

from __future__ import annotations

import base64
import json
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import (
    Ed25519PrivateKey,
)


ROOT_DIR = Path(__file__).resolve().parent.parent
PRIVATE_KEY = ROOT_DIR / "keys" / "ed25519_priv.pem"
PUBLIC_KEY = ROOT_DIR / "keys" / "ed25519_pub.pem"
TRUSTED_KEY_ID = "strawhats-round2-pinned-ed25519"


def _ensure_keys() -> None:
    PRIVATE_KEY.parent.mkdir(parents=True, exist_ok=True)
    if PRIVATE_KEY.exists() and PUBLIC_KEY.exists():
        return
    private = Ed25519PrivateKey.generate()
    PRIVATE_KEY.write_bytes(private.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ))
    PRIVATE_KEY.chmod(0o600)
    PUBLIC_KEY.write_bytes(private.public_key().public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    ))


def sign_manifest(payload: dict) -> str:
    _ensure_keys()
    private = serialization.load_pem_private_key(
        PRIVATE_KEY.read_bytes(), password=None
    )
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"),
                           ensure_ascii=False).encode("utf-8")
    return base64.b64encode(private.sign(canonical)).decode("ascii")


def verify_manifest(payload: dict, signature: str) -> bool:
    if not PUBLIC_KEY.exists():
        return False
    try:
        public = serialization.load_pem_public_key(PUBLIC_KEY.read_bytes())
        canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"),
                               ensure_ascii=False).encode("utf-8")
        public.verify(base64.b64decode(signature, validate=True), canonical)
        return True
    except Exception:
        return False
