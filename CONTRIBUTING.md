# Contributing to VeriModern (Team StrawHats)

To prevent merge conflicts during CODE RED '26, each teammate owns a strictly isolated folder and develops on their own dedicated feature branch. **Never push directly to `main`.**

---

## 4-Branch Workflow

| Teammate | Assigned Folder | Feature Branch |
| :--- | :--- | :--- |
| **Aditya Kumar Gupta** | `parser/` | `feat/aditya-parser` |
| **Sneha Kumari Shah** | `sandbox/` | `feat/sneha-sandbox` |
| **Nidhi Teresa Paul** | `backend/` | `feat/nidhi-backend` |
| **Bhuvanesh D** | `frontend/` | `feat/bhuvanesh-frontend` |

### Daily Git Flow

1. **Sync `main` and switch to your branch:**
   ```bash
   git checkout main
   git pull origin main
   git checkout -b feat/<your-name>-<module>   # first time only
   # or if the branch already exists:
   git checkout feat/<your-name>-<module>
   git merge main
   ```

2. **Work only inside your assigned folder:**
   - Need a shared interface change? Update `contracts/` only after all 4 teammates agree via a separate small PR.
   - Read your folder's `README_TASK.md` for exact inputs, outputs, and acceptance criteria.

3. **Commit and push to your feature branch:**
   ```bash
   git add <your-folder>/
   git commit -m "<module>: concise description of change"
   git push -u origin feat/<your-name>-<module>
   ```

4. **Open a Pull Request into `main`** on GitHub and have at least one teammate review before merging.

---

## Security & Secret Hygiene Rules

- **NEVER commit `.env` or `keys/ed25519_priv.pem`.** Both are listed in `.gitignore`.
- **ALWAYS commit `keys/ed25519_pub.pem`** once generated so anyone can independently verify signed manifests.
- Only commit fake/synthetic demo keys inside `samples/` (like `TEST_FAKE_PAYROLL_KEY_998877`).
