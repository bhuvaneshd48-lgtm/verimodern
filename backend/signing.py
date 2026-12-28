"""
VeriModern Ed25519 Manifest Signing & Verification (backend/signing.py).

Conforms to contracts/manifest.schema.json and keys/README.md.
"""

from __future__ import annotations

import base64
import copy
import hashlib
import json
import os
from pathlib import Path
from typing import Any

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import (
    Ed25519PrivateKey,
    Ed25519PublicKey,
)

from .keygen import ensure_keypair

ROOT_DIR = Path(__file__).resolve().parent.parent
TRUSTED_KEY_ID = "strawhats-round2-pinned-ed25519"


def _priv_key_path() -> Path:
    return ROOT_DIR / os.getenv("ED25519_PRIVATE_KEY_PATH", "keys/ed25519_priv.pem")


def _pub_key_path() -> Path:
    return ROOT_DIR / os.getenv("ED25519_PUBLIC_KEY_PATH", "keys/ed25519_pub.pem")


def sha256_hex(content: str | bytes) -> str:
    data = content.encode("utf-8") if isinstance(content, str) else content
    return hashlib.sha256(data).hexdigest()


def canonical_manifest_bytes(manifest: dict[str, Any]) -> bytes:
    """
    Canonicalize manifest payload for deterministic Ed25519 signing/verification.
    Excludes signature.signature_b64 so verification checks every other byte.
    """
    payload = copy.deepcopy(manifest)
    sig = payload.get("signature")
    if isinstance(sig, dict):
        sig["signature_b64"] = ""
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode("utf-8")


def _load_private_key() -> Ed25519PrivateKey:
    priv_path = _priv_key_path()
    if not priv_path.exists():
        ensure_keypair()
    key = serialization.load_pem_private_key(priv_path.read_bytes(), password=None)
    if not isinstance(key, Ed25519PrivateKey):
        raise TypeError("Configured private key is not an Ed25519 key")
    return key


def _load_public_key() -> Ed25519PublicKey:
    pub_path = _pub_key_path()
    if not pub_path.exists():
        raise FileNotFoundError(f"Pinned public key not found at {pub_path}")
    key = serialization.load_pem_public_key(pub_path.read_bytes())
    if not isinstance(key, Ed25519PublicKey):
        raise TypeError("Configured public key is not an Ed25519 key")
    return key


def build_and_sign_manifest(
    *,
    module_name: str,
    verification_mode: str,
    status: str,
    repair_attempts_used: int,
    end_to_end_latency_ms: int,
    gcov_c_branch_coverage_pct: float,
    original_c_source: str,
    verified_python3: str,
    test_vectors: list[dict[str, Any]],
    gcov_summary: str,
) -> dict[str, Any]:
    """Build a manifest matching contracts/manifest.schema.json and sign with Ed25519."""
    manifest: dict[str, Any] = {
        "manifest_version": "1.0",
        "module": module_name,
        "verification_mode": verification_mode,
        "status": status,
        "repair_attempts_used": repair_attempts_used,
        "end_to_end_latency_ms": end_to_end_latency_ms,
        "gcov_c_branch_coverage_pct": gcov_c_branch_coverage_pct,
        "artifacts_sha256": {
            "original_c_source": sha256_hex(original_c_source),
            "verified_python3": sha256_hex(verified_python3),
            "test_vectors_json": sha256_hex(json.dumps(test_vectors, sort_keys=True, separators=(",", ":"))),
            "gcov_summary": sha256_hex(gcov_summary),
        },
        "signature": {
            "algorithm": "Ed25519",
            "trusted_key_id": TRUSTED_KEY_ID,
            "signature_b64": "",
        },
    }

    private_key = _load_private_key()
    sig_bytes = private_key.sign(canonical_manifest_bytes(manifest))
    manifest["signature"]["signature_b64"] = base64.b64encode(sig_bytes).decode("ascii")
    return manifest


def verify_manifest_signature(manifest: dict[str, Any]) -> dict[str, Any]:
    """Verify Ed25519 signature against the pinned public key."""
    sig_block = manifest.get("signature")
    if not isinstance(sig_block, dict):
        return {
            "valid": False,
            "reason": "Missing signature block in manifest",
            "trusted_key_id": TRUSTED_KEY_ID,
        }

    algorithm = sig_block.get("algorithm")
    key_id = sig_block.get("trusted_key_id")
    sig_b64 = sig_block.get("signature_b64", "")

    if algorithm != "Ed25519":
        return {"valid": False, "reason": f"Unsupported algorithm: {algorithm}", "trusted_key_id": TRUSTED_KEY_ID}
    if key_id != TRUSTED_KEY_ID:
        return {"valid": False, "reason": f"Untrusted key id: {key_id}", "trusted_key_id": TRUSTED_KEY_ID}
    if not sig_b64:
        return {"valid": False, "reason": "Empty signature_b64", "trusted_key_id": TRUSTED_KEY_ID}

    try:
        sig_bytes = base64.b64decode(sig_b64, validate=True)
    except Exception:
        return {"valid": False, "reason": "Malformed base64 signature", "trusted_key_id": TRUSTED_KEY_ID}

    try:
        public_key = _load_public_key()
    except FileNotFoundError as exc:
        return {"valid": False, "reason": str(exc), "trusted_key_id": TRUSTED_KEY_ID}

    try:
        public_key.verify(sig_bytes, canonical_manifest_bytes(manifest))
        return {
            "valid": True,
            "reason": "Ed25519 signature verified against pinned public key.",
            "trusted_key_id": TRUSTED_KEY_ID,
            "algorithm": "Ed25519",
        }
    except InvalidSignature:
        return {
            "valid": False,
            "reason": "TAMPER DETECTED: Ed25519 signature verification failed against pinned public key.",
            "trusted_key_id": TRUSTED_KEY_ID,
            "algorithm": "Ed25519",
        }
