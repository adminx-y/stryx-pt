# Stryx PT — PTaaS & Offensive Security Management (MVP)

Next.js 15 (App Router, TypeScript) · Tailwind CSS + shadcn/ui-style Radix components · Prisma + PostgreSQL · Auth.js (credentials) · Recharts · Inter / JetBrains Mono.

## Quick start

```bash
cp .env.example .env     # then set AUTH_SECRET: openssl rand -base64 33
npm install              # also runs `prisma generate`
npm run db:up            # Postgres 16 via docker compose (or point DATABASE_URL/DIRECT_URL at any Postgres)
npm run setup            # applies migrations and seeds demo data + demo users
npm run dev              # http://localhost:3000
```

Reset demo data any time with `npm run db:reset`. After changing `prisma/schema.prisma`, create a migration with `npm run db:migrate`.

### Demo accounts

All seeded users share the password in `SEED_DEMO_PASSWORD` (default `stryx-demo-2026`). With `STRYX_SHOW_DEMO_ACCOUNTS="true"` the sign-in page lists them for one-click login.

| Email | Role | Workspaces |
| --- | --- | --- |
| faisal@stryx.example | Pentester | RiyadhPay, Tabuk Logistics |
| lina@stryx.example | Pentester | Tabuk Logistics |
| noura@riyadhpay.example | Client / CISO | RiyadhPay |
| omar@riyadhpay.example | Client | RiyadhPay |
| khalid@tabuklogistics.example | Client / CISO | Tabuk Logistics |

## Authentication, roles and tenant isolation

- **Users and memberships.** A `User` reaches an `Organization` (workspace) only through a `Membership` with a role: `PENTESTER` (Stryx staff assigned to that client) or `CLIENT`. The same person can hold different roles in different workspaces.
- **Sign-in.** Auth.js v5 credentials provider, bcrypt password hashes, encrypted JWT session cookie (12 h). `src/middleware.ts` sends signed-out visitors to `/login`.
- **Server-side checks.** `src/lib/session.ts` resolves the user, their active workspace (a cookie preference that is always re-checked against memberships) and their role. Every page query and server action in `src/app/actions.ts` is scoped by `organizationId`; ids from the browser are only used after an ownership match, so a finding from another tenant is a 404 / "not found". Role rules (who may validate, request a retest, verify a fix, import scanner output, re-score CVSS) are enforced in the actions, and the UI only mirrors them.
- **Audit trail.** `RetestLog.actorId` and `Comment.authorId` record which account acted.

## Deploying (e.g. Vercel + Neon)

1. Create a Postgres database (Neon: use the pooled connection string as `DATABASE_URL` and the direct one as `DIRECT_URL`).
2. Set `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET` and, for a demo, `STRYX_SHOW_DEMO_ACCOUNTS` and `SEED_DEMO_PASSWORD` in the host's environment.
3. On Vercel the `vercel-build` script runs `prisma migrate deploy` before `next build`. For a demo, also set `STRYX_SEED_ON_BUILD="true"` and the first build seeds the empty database (later builds leave data alone). Elsewhere, run `npm run setup` once against the database.

## What's inside

| Module | Route | Highlights |
| --- | --- | --- |
| Workspace shell | all pages | Sign-in, workspace switcher limited to the user's memberships, role badge for the active workspace, sign-out, dark/light theme |
| Dashboard | `/` | KPIs (active engagements, open crit/high, MTTR, retest queue, compliance readiness), severity distribution, top OWASP/CWE, live activity feed |
| Assets & scoping | `/assets` | Filterable inventory (Web, API, External IP, Cloud, Mobile, AI/LLM; Prod/Staging), 5-step **New Engagement** wizard (targets, Black/Grey/White box + methodology, NCA ECC-2:2024 / SAMA CSF / ISO 27001 / PCI DSS, rules of engagement & window, review) |
| Findings | `/findings`, `/findings/[id]` | Filters by severity, status, asset, engagement, compliance control; detail page with interactive **CVSS v3.1 calculator**, syntax-highlighted PoC, remediation, dev fix notes, comments, mock **Push to Jira / GitHub**, role-gated **Request Retest** / **Verify Fix & Close**, full audit timeline |
| Copilot & Import | `/import`, "New finding" modal | **AI Finding Drafter** (Claude API if `ANTHROPIC_API_KEY` is set, deterministic local engine otherwise), drag-and-drop parser for Burp XML, Nuclei JSON/JSONL, Nmap XML, ZAP JSON/XML → **Triage Queue** |
| Reporting | `/engagements/[id]/report` | Printable full report (cover, executive summary + charts, scope, methodology, control mapping, findings table, detailed findings) and one-page **Letter of Attestation** (`window.print()` → PDF) |

## Workflow rules (enforced server-side in `src/app/actions.ts` against the signed-in user's role)

`Triage → Open` (pentester validates) → `In Remediation` (client) → `Ready for Retest` (client requests retest) → `Verified Fixed` (pentester verifies) or back to `In Remediation` (retest failed). Clients may also `Risk Accept` with a justification. Every transition is written to `RetestLog`.

## AI drafter

`POST /api/ai/draft-finding { input }` returns a structured draft. With `ANTHROPIC_API_KEY` (and optional `STRYX_AI_MODEL`, default `claude-sonnet-5-5`) it calls the Anthropic Messages API; on any error, or with no key, it uses the local engine in `src/lib/ai/` (vulnerability classifier, CVSS suggestion, CWE/OWASP/NCA/SAMA mapping, code-level fix templates).

## Notes

Control IDs in the seed data are illustrative mappings for demonstration, not an authoritative crosswalk.
