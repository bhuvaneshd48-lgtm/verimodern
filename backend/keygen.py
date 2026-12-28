"""
VeriModern Ed25519 Keypair Generator (backend/keygen.py).

Generates:
  - keys/ed25519_priv.pem  (private signing key — GITIGNORED)
  - keys/ed25519_pub.pem   (pinned public verification key — COMMITTED)
"""

from __future__ import annotations

import os
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_PRIV_PATH = ROOT_DIR / os.getenv("ED25519_PRIVATE_KEY_PATH", "keys/ed25519_priv.pem")
DEFAULT_PUB_PATH = ROOT_DIR / os.getenv("ED25519_PUBLIC_KEY_PATH", "keys/ed25519_pub.pem")


def generate_keypair(
    priv_path: Path = DEFAULT_PRIV_PATH,
    pub_path: Path = DEFAULT_PUB_PATH,
    overwrite: bool = False,
) -> tuple[Path, Path]:
    priv_path.parent.mkdir(parents=True, exist_ok=True)
    pub_path.parent.mkdir(parents=True, exist_ok=True)

    if priv_path.exists() and pub_path.exists() and not overwrite:
        return priv_path, pub_path

    private_key = Ed25519PrivateKey.generate()
    public_key = private_key.public_key()

    priv_pem = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )
    pub_pem = public_key.public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    )

    priv_path.write_bytes(priv_pem)
    pub_path.write_bytes(pub_pem)
    return priv_path, pub_path


def ensure_keypair() -> tuple[Path, Path]:
    return generate_keypair(overwrite=False)


if __name__ == "__main__":
    priv, pub = generate_keypair(overwrite=False)
    print(f"Private key: {priv}")
    print(f"Public key : {pub}")
