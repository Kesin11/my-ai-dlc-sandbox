# External Dependency Map — GitHub Actions Workflow Run Analyzer CLI

> Source: `delivery-planning-questions.md` Q4 (= A). Consumes `bolt-plan.md`.

## Gated Items

None. Per Q4 = A: the only external system this project touches is the
GitHub Actions API itself, and every Bolt (1, 2, and 3) already depends
on it directly as a normal build dependency — not as a scheduling gate.
It is:

- **Available on demand** — no lead time, no approval process, no
  external-team hand-off.
- **Not owned by another team** — this is a single-developer, AI-only
  (per `team-allocation.md`) greenfield CLI tool with no organizational
  dependency.
- **Credentialed via environment variable** (`GITHUB_TOKEN`/`GH_TOKEN`)
  per `team.md`'s Mandated section — no provisioning step blocks any
  Bolt; the developer supplies their own token locally.

## Soft Constraint (tracked, not gating)

GitHub API **rate limiting** (429 responses / `X-RateLimit-Remaining`) is
a real operational constraint on Bolt 2 (Collection Hardening), which
implements retry/backoff for it (FR1.5, NFR3). This is handled as an
engineering requirement inside Bolt 2's Definition of Done
(`bolt-plan.md`), not as an external dependency that blocks scheduling —
no other team or process needs to grant access, raise a limit, or
approve anything for Bolt 2 to proceed.

## No Further Entries

This map is intentionally lightweight/empty beyond the above, consistent
with `delivery-planning.md`'s guidance ("Lightweight or empty when fully
AI-contained") and this project's Out of Scope boundary (no multi-repo,
no multi-user, no distributed system — per `requirements.md`).
