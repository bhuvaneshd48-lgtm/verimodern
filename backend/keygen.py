"""Generate VeriModern's Ed25519 signing and pinned verification keypair."""

from __future__ import annotations

from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey


ROOT_DIR = Path(__file__).resolve().parent.parent
KEY_DIR = ROOT_DIR / "keys"


def generate_keypair() -> tuple[Path, Path]:
    KEY_DIR.mkdir(parents=True, exist_ok=True)
    private_key = Ed25519PrivateKey.generate()
    private_path = KEY_DIR / "ed25519_priv.pem"
    public_path = KEY_DIR / "ed25519_pub.pem"

    private_path.write_bytes(private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ))
    private_path.chmod(0o600)

    public_key = private_key.public_key()
    public_path.write_bytes(public_key.public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo,
    ))
    return private_path, public_path


if __name__ == "__main__":
    private, public = generate_keypair()
    print(f"Private key: {private}")
    print(f"Pinned public key: {public}")
