# Cryptographic Signing Keys (`keys/`)

VeriModern signs every Verification Manifest with **Ed25519** (`trusted_key_id`: `strawhats-round2-pinned-ed25519`) so judges and downstream CI pipelines can independently verify artifact integrity.

## Files

- `keys/ed25519_priv.pem` — **Private signing key (GITIGNORED)**. Generated locally by the backend keygen helper. Never commit or share this file.
- `keys/ed25519_pub.pem` — **Pinned public verification key (COMMITTED)**. Used by `POST /api/verify-manifest` and external verifiers to validate manifests and detect even a 1-byte tamper.

## Generating the Keypair

Once `backend/requirements.txt` is installed, Nidhi's keygen helper in `backend/` generates both keys:

```bash
python backend/keygen.py
```

Verify that `git status` shows only `keys/ed25519_pub.pem` as tracked/unignored and `keys/ed25519_priv.pem` remains ignored.
