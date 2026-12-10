# Stryx PT — PTaaS & Offensive Security Management (MVP)

Next.js 15 (App Router, TypeScript) · Tailwind CSS + shadcn/ui-style Radix components · Prisma + SQLite · Recharts · Inter / JetBrains Mono.

## Quick start

```bash
npm install          # also runs `prisma generate`
npm run setup        # creates prisma/dev.db and seeds RiyadhPay Fintech demo data
npm run dev          # http://localhost:3000
```

Reset demo data any time with `npm run db:reset`.

## What's inside

| Module | Route | Highlights |
| --- | --- | --- |
| Workspace shell | all pages | Client workspace switcher (multi-tenant, cookie-scoped), **Pentester / Client** demo role toggle, dark/light theme |
| Dashboard | `/` | KPIs (active engagements, open crit/high, MTTR, retest queue, compliance readiness), severity distribution, top OWASP/CWE, live activity feed |
| Assets & scoping | `/assets` | Filterable inventory (Web, API, External IP, Cloud, Mobile, AI/LLM; Prod/Staging), 5-step **New Engagement** wizard (targets, Black/Grey/White box + methodology, NCA ECC-2:2024 / SAMA CSF / ISO 27001 / PCI DSS, rules of engagement & window, review) |
| Findings | `/findings`, `/findings/[id]` | Filters by severity, status, asset, engagement, compliance control; detail page with interactive **CVSS v3.1 calculator**, syntax-highlighted PoC, remediation, dev fix notes, comments, mock **Push to Jira / GitHub**, role-gated **Request Retest** / **Verify Fix & Close**, full audit timeline |
| Copilot & Import | `/import`, "New finding" modal | **AI Finding Drafter** (Claude API if `ANTHROPIC_API_KEY` is set, deterministic local engine otherwise), drag-and-drop parser for Burp XML, Nuclei JSON/JSONL, Nmap XML, ZAP JSON/XML → **Triage Queue** |
| Reporting | `/engagements/[id]/report` | Printable full report (cover, executive summary + charts, scope, methodology, control mapping, findings table, detailed findings) and one-page **Letter of Attestation** (`window.print()` → PDF) |

## Workflow rules (enforced server-side in `src/app/actions.ts`)

`Triage → Open` (pentester validates) → `In Remediation` (client) → `Ready for Retest` (client requests retest) → `Verified Fixed` (pentester verifies) or back to `In Remediation` (retest failed). Clients may also `Risk Accept` with a justification. Every transition is written to `RetestLog`.

## AI drafter

`POST /api/ai/draft-finding { input }` returns a structured draft. With `ANTHROPIC_API_KEY` (and optional `STRYX_AI_MODEL`, default `claude-sonnet-5-5`) it calls the Anthropic Messages API; on any error, or with no key, it uses the local engine in `src/lib/ai/` (vulnerability classifier, CVSS suggestion, CWE/OWASP/NCA/SAMA mapping, code-level fix templates).

## Moving to PostgreSQL

Change `provider = "postgresql"` in `prisma/schema.prisma`, set `DATABASE_URL`, and optionally convert the documented string unions into native enums. Every tenant-owned table carries `organizationId` for row-level security.

## Notes

Demo mode: there is no authentication; the role toggle and workspace switcher are cookies. Control IDs in the seed data are illustrative mappings for demonstration, not an authoritative crosswalk.
