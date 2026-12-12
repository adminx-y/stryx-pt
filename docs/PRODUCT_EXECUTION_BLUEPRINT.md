# Product & Execution Blueprint: AI-Native Penetration Testing Platform

| | |
|---|---|
| Status | Draft for decision, stage 0 (no platform code changes) |
| Date | 12 December 2026 |
| Working name | "Stryx PT" (the existing repository name). The final brand is an open decision (see "Decisions only you can make"). |
| Scope | Research, product definition, architecture and a staged, test-gated build plan. Nothing here is built yet. |

## How to read this document

- Sections 1 to 20 follow the order the directive asked for. A short **Section 0** first records what the existing MVP holds and what to preserve, improve or replace, because every later section depends on it.
- **Evidence labels.** Competitor and regulatory statements carry a source number like `[S12]`, listed in the Sources appendix with the date each page was read (11 to 12 December 2026). Where a page did not confirm something, the text says **unverified**. Where a statement is a vendor's own marketing claim, it says **vendor claim**. Nothing in the competitor sections is inferred from memory alone.
- **Regulatory language.** The platform maps findings to control references to help customers prepare evidence. Mapping is never certification, attestation of compliance or a guarantee. Section 15 sets the wording rules.
- **What is not decided here.** Prices, the brand name, hosting region and first-release scope are recommendations with the reasoning shown. The final call is yours.

---

## 0. Existing codebase assessment

### 0.1 What exists

Repository `adminx-y/stryx-pt`:

| Branch / PR | Contents |
|---|---|
| `main` (commit `cc58fa1`) | Next.js 15 (App Router, TypeScript), Tailwind + Radix UI, Prisma, Recharts. Single-file data model, server actions, a findings workflow, scanner import, an AI finding drafter, a printable report and an attestation letter. About 4,300 lines of application code. No automated tests. |
| PR 1 (open, `claude/project-thread-prupke`) | Auth.js v5 credentials sign-in with bcrypt, `User` and `Membership` with roles `PENTESTER` / `CLIENT`, a workspace switcher re-checked against memberships, every action scoped by `organizationId`, a race-safe conditional update on transitions, PostgreSQL with migrations, `/api/health`, Docker Compose for Postgres. |
| PR 2 (closed; its commit is in PR 1's branch) | GitHub Actions keep-warm ping and a static wake-up page for the free Render demo. |

### 0.2 Preserve

| Item | Why it is worth keeping |
|---|---|
| Stack: Next.js + TypeScript + Prisma + PostgreSQL | Mature, hireable, fits a server-rendered enterprise UI. Keep it for the web tier and API. |
| Server-side authorization pattern from PR 1 (`getContext`, `ownFinding`, `ownEngagementAsset`, `guarded`) | Correct instinct: identity from the session, never from the client; ids trusted only after a tenant match. It becomes the application-layer half of tenant isolation (Section 9). |
| Transition table + conditional `updateMany` on status | A clean, testable state machine with optimistic concurrency. It is extended, not rewritten, for the 10-state lifecycle (Section 8 of the PRD). |
| Scanner parsers (`src/lib/scanners.ts`: Burp XML, Nuclei JSONL, Nmap XML, ZAP JSON/XML) | Real parsing of real file formats. They become the first "import adapters" feeding the normalization pipeline, always into an *unvalidated* state. |
| CVSS v3.1 calculator (`src/lib/cvss.ts`) | Keep, add CVSS 4.0 alongside it (Section 15). |
| Report layout ideas and the findings UI | Good starting point for the reporting engine and the tester workspace. |
| Login hardening in PR 1 (constant-time dummy hash, length caps) | Keep and extend with MFA and lockout. |

### 0.3 Improve

| Gap | Change |
|---|---|
| Only two roles (`PENTESTER`, `CLIENT`) | Granular permission model with platform, customer, tester and partner roles (Section 6). |
| Isolation is application-only | Add PostgreSQL row-level security keyed on a per-transaction tenant setting, per-tenant storage prefixes and keys, and isolated execution (Section 9). |
| Global identifiers leak tenant activity | `createEngagement` derives the code from `prisma.engagement.count()` across all tenants, and `nextRef` probes a globally unique `ref`. Both reveal other tenants' volumes. Make identifiers tenant-scoped (`@@unique([organizationId, ref])`). |
| Stringly-typed enums and comma-separated lists (`methodologies`, `complianceControls`) | Native enums and join tables, so mapping and methodology are versioned data, not text. |
| Audit trail is a mutable table (`RetestLog`) | Append-only, hash-chained audit log covering every entity, not only findings (Section 12 of the directive). |
| No automated tests, no CI | Test pyramid and CI gates from stage 1 (Section 19). |
| No MFA, SSO, password reset, lockout, session revocation | Stage 1. |
| No evidence model (PoC is a text column) | Evidence objects with hashes, storage, chain of custody (Section 12). |
| No i18n, no RTL | Arabic/English and RTL from stage 1, because retrofitting layout direction is expensive. |

### 0.4 Replace or remove: items that conflict with the directive

The directive forbids simulated results, fabricated data and misrepresented validation. These MVP items conflict with it and must be removed or rebuilt before any customer use:

| # | Item (file) | Problem | Action |
|---|---|---|---|
| 1 | `pushTicket` in `src/app/actions.ts` | Writes a **random fake ticket id** (`RPAY-2xxx`, `riyadhpay/payments-api#…`) into the finding and audit log. That is fabricated data presented as an integration result. | Remove. Replace with real OAuth-based Jira / GitHub / Azure DevOps / ServiceNow connectors in stage 9, storing only ids returned by the external API. |
| 2 | Report methodology text in `src/components/report/report-view.tsx` | Hard-codes "every finding in this report was manually validated and reproduced by a certified tester" and "Burp Suite Pro, Nuclei, Nmap, OWASP ZAP", whatever actually happened. | Generate methodology and tooling statements only from recorded engagement data (tools actually run, validator identity and qualifications on record). |
| 3 | "Letter of Attestation" with status "Issued" | Asserts that fixes "were independently verified by Stryx PT through retesting" based only on finding status, and points to `attest@stryx.example`. | Rebuild as a "Testing completion letter" that states only recorded facts (scope, dates, counts by validated status, retest records with tester names). Requires named human sign-off. No "attestation" wording until legal review. |
| 4 | "Compliance readiness %" KPI (`src/lib/metrics.ts`, dashboard) | Computes a readiness percentage from illustrative control ids. It reads as a compliance score. | Remove. Replace with "Findings with mapped control references", labelled as a mapping aid. |
| 5 | Hard-coded control mappings in `src/lib/ai/knowledge.ts` and the AI prompt (`NCA ECC 2-15-3`, `SAMA CSF 3.3.6`, …) | The README itself calls them illustrative. They are not from a reviewed crosswalk, and some ids may not match the published ECC-2:2024 numbering (for example ECC-2:2024 penetration testing is subdomain 2-11 [S30]). | Replace with a versioned control library loaded from the published documents, with a reviewer and effective date per mapping. AI may only *suggest* from that library. |
| 6 | Local "AI" drafter fallback (`src/lib/ai/local-drafter.ts`) | When the input has no steps, it emits default reproduction steps ("Authenticate as a low-privileged user… Observe the unauthorised response") and a default CVSS vector by class. Those steps were never performed. | Remove invented steps. A draft may only restate evidence present in the input; missing fields stay empty and flagged "needs tester input". |
| 7 | `createFinding` audit note "Drafted with AI Copilot and reviewed by pentester." | Asserts a review that the system did not record. | Record AI provenance (model, prompt version, evidence ids) separately from a human review event that the reviewer performs explicitly. |
| 8 | Seed and sample data using `.sa` domains (`api.riyadhpay.sa`, `portal.riyadhpay.sa`, `rp-statements-archive.s3…`) and realistic company names | Fictional organisations on real top-level domains can collide with real companies; sample "findings" could be mistaken for real results about a real entity. | Use reserved names (`*.example`, RFC 2606) and label all demo data "Sample data". Demo seeding only in a separate demo deployment, never in production. |
| 9 | AI prompt hard-codes "concrete for a Saudi fintech" impact | Business impact must come from the customer's asset context, not a fixed persona. | Prompt receives asset criticality and business context from the record. |
| 10 | AI call sends raw tester notes to an external model API with no tenant consent or residency control | Data residency and confidentiality risk for Saudi customers (Section 15). | Per-tenant AI opt-in, model-region policy, redaction, and logging (Section 11). |

### 0.5 Recommendation on the codebase

Merge PR 1 as the baseline (it is the right foundation), then run stage 1 of the roadmap on top of it. Do not throw the code away. Keep the web tier, then add four things the MVP has no place for yet: a separate orchestration service, isolated assessment runners, an evidence store and a reporting worker (Section 9).

---

## 1. Market research and competitive analysis

### 1.1 Market segments

The 13 named companies fall into five groups. They do not all compete for the same budget line, which matters for positioning.

| Segment | What the buyer gets | Companies |
|---|---|---|
| **Autonomous / automated security validation** | Software that runs attack techniques against the customer's environment on demand, mostly infrastructure and identity. | Pentera, Horizon3.ai NodeZero |
| **PTaaS (human-led, platform-delivered)** | Human pentests ordered and tracked through a portal; increasingly AI-assisted. | Cobalt, BreachLock, HackerOne (Pentest), Bugcrowd (PTaaS), ImmuniWeb (On-Demand) |
| **AI-agent pentesting with human verification** | Agent swarms find and exploit; humans verify. | Revaizor, HackerOne Agentic PTaaS, Cobalt Autonomous Pentest, Bugcrowd Savant Pathseeker (early access) |
| **Pentest reporting / collaboration (no testing)** | Software that testing teams use to manage findings and produce reports. | PlexTrac, Dradis |
| **Automated scanning / attack surface management** | Continuous vulnerability scanning; not penetration testing. | Intruder, Detectify |
| **Local manual pentest provider with a portal** | Saudi human testing with a dashboard. | Reliant (reliant.sa) |

### 1.2 Competitor profiles

Each profile lists only what the cited source says. "Unverified" marks things the sources did not confirm.

#### Pentera
- **Positioning:** "Safe attack emulation in live environments without disrupting uptime or stability" (vendor claim) across internal, external and cloud environments; emulates multi-step attack paths including credential compromise, privilege escalation and lateral movement [S1].
- **Capabilities in the datasheet:** discover, assess, prioritize, mobilize (automated remediation tasks into existing workflows), test-retest validation; "audit-ready" executive and compliance reporting, MTTR trends [S1].
- **Deployment:** datasheet says "agentless" [S1]. Whether it is on-premises or SaaS was **unverified** from the sources read.
- **Commercial:** no public price list. A competitor's (Synack) blog estimates Core from about USD 35,000/year and full platform above USD 100,000, licensed annually by assets; **secondhand, unverified** [S2].
- **Funding signal:** raised USD 60M at a USD 1B valuation (March 2025) [S3].
- **Strength:** infrastructure attack-path depth, production-safety positioning. **Weakness for our target:** no human pentest service; web/mobile/source code are not its core per the datasheet read.

#### Horizon3.ai NodeZero
- **Pricing is public** [S4]: per-asset annual subscription with unlimited testing per asset: Core USD 50/asset (internal, external, AWS/Azure cloud and Kubernetes pentests, AD password audits, phishing impact, "Fix Actions with 1-click Verify"), Pro USD 65, Elite USD 85; WebApp Flex USD 10,000 per app per test; WebApp Continuous custom. Premium support at 10% / 20% of subscription. "Non USA data centers may accrue higher costs."
- **2026:** added autonomous web application pentesting that chains app flaws with credential theft, lateral movement and cloud access; marketed as "production-safe" (vendor claim) [S5]. Raised USD 250M at a USD 2B+ valuation (August 2026) [S6].
- **Strength:** transparent per-asset pricing, retest-on-fix loop, broad infrastructure coverage. **Weakness for our target:** autonomous only; no human-validated pentest report for regulators that expect a tester; deployment and data residency options in KSA **unverified**.

#### Cobalt
- **Model:** credit-based consumption; one credit described as about 8 hours of testing; credits annual, no rollover; tiers Standard / Premium / Enterprise with 3 / 2 / 1 business-day starts; prices by quote [S7].
- **Autonomous Pentest:** USD 3,500 per web app test (limited-time offer to 31 Dec 2026), findings in 24 hours with human oversight and an auto-generated report [S7].
- **Catalog:** web, API, mobile, desktop, AI/LLM, external, internal, cloud, cloud configuration review, red teaming, secure code review [S7].
- **Platform:** dashboard, attack surface monitoring, DAST, SAML SSO, customizable reports, Jira/GitHub integrations, Slack collaboration, unlimited retesting within term [S7].
- **Strength:** mature PTaaS UX and fast start. **Weakness for our target:** no Arabic or KSA hosting found in the sources read (**unverified**).

#### PlexTrac
- **What it is:** a reporting and exposure-management platform for service providers and enterprise teams, not a testing provider [S8].
- **Packaging:** two audiences (Service Providers, Enterprise), each Essential / Core / Premium; prices by quote. Features: reports, content library, analytics, scheduler (client scheduling requests for providers), client portal, file import, ticketing (client-level Jira/ServiceNow for providers), webhooks, API, priorities, workflow automation, runbooks; "Plex AI" add-on requiring cloud deployment [S8].
- **Relevance:** the benchmark for tester-side reporting and MSSP/white-label workflows that the Partner workspace must match.

#### Dradis
- **What it is:** self-hosted collaboration and reporting for testing teams; "There is no hosted Dradis" [S9].
- **Pricing is public** [S9]: Assess USD 100/seat/month, Remediate USD 200/seat/month (both annual, min 3 seats), Enterprise by quote, free open-source Community Edition. 47+ tool connectors, Word/Excel report templates, QA reviews, remediation tracker, Jira/Azure DevOps/ServiceNow.
- **Relevance:** shows demand for on-premises/air-gapped deployment and for per-seat tester pricing.

#### Intruder
- **What it is:** continuous vulnerability scanning and attack surface monitoring [S10].
- **Pricing:** Free tier (weekly external scans, 5 web app licences, 3 users), Cloud (base fee plus per-target fee; amounts not shown in the copy read, **unverified**), Pro (adds agent-based internal scanning), Enterprise (custom). AI investigation credits. Also "AI-powered web application pentests" from USD 3,500 per test; human involvement not stated (**unverified**) [S10].
- **Relevance:** the self-serve, per-target scanning benchmark that our "Vulnerability assessment" tier competes with; it is explicitly not pentesting.

#### HackerOne
- **H1 Pentest:** web, API, cloud (AWS/Azure), LLM/AI, iOS/Android, internal/external network, desktop, source code; real-time PTaaS dashboard; integrations with GitHub, Jira, Slack, ServiceNow; retesting included; pricing not published [S11].
- **Agentic PTaaS** (announced 26 January 2026): AI agents perform recon, setup, exploitation and validation; human experts verify findings; currently web app and API only per the product page [S11, S12].
- **Strength:** brand, researcher community, hybrid agent + human model. **Weakness for our target:** KSA residency and Arabic **unverified**.

#### Bugcrowd
- **PTaaS tiers:** Standard (compliance testing of external web/network, API, mobile, cloud), Plus (custom, incl. internal), Max (continuous or on-demand plus bug bounty); launch in under 72 hours; 12 months of retesting on Standard/Plus; CrowdMatch AI tester selection; cites CREST accreditation; prices not published [S13].
- **Agentic:** "Savant Pathseeker" agentic pentesting in early access; no description on the page read (**unverified** capability) [S13].

#### BreachLock
- **Model:** in-house certified testers plus an autonomous engine ("Breach360") for recon and initial exploitation; every AI-surfaced finding validated by a pentester (vendor claim) [S14].
- **Catalog:** web, API, network, cloud, mobile, IoT, DevOps, thick client, LLM, red teaming, social engineering [S14].
- **Platform:** scheduling, CVSS, PoC screenshots, one-click retest, Jira/Slack/ServiceNow/Azure DevOps/GitHub integrations; reports mapped to PCI DSS, SOC 2, ISO 27001 etc.; custom quotes; 24 to 48 hour launch [S14].

#### ImmuniWeb (On-Demand)
- **Public per-test pricing** [S15]: Express Pro EUR 995 (1 day, ASVS L1), Corporate EUR 2,995 (3 days, L2), Corporate Pro EUR 5,995 (5 days, L3), Ultimate EUR 14,995 (10 days, L3); 5 to 20% off for four tests per app per year.
- **Guarantees (vendor claims):** money-back for late delivery and for a single false positive; unlimited patch verification for 100 days [S15].
- **Reporting:** CVSS v4, EPSS, SSVC, MITRE ATT&CK, ASVS, CVE/CWE mapping; Web/PDF/JSON/XML/CSV; "compliance letter" after fixes are validated [S15].
- **Relevance:** proves that a fixed-price, self-service web pentest with ASVS levels is sellable; also ships a SAMA CSF marketing page [S16].

#### Detectify
- **What it is:** external attack surface monitoring and application/API scanning; no human pentest service mentioned [S17].
- **Public pricing** [S17]: annual platform fee Starter from EUR 0, Standard from EUR 2,500, Professional from EUR 5,000 (white-labelled reports, internal scanning in one environment), Enterprise from EUR 15,000; plus per-domain (Surface Monitoring) and per-target (Application/API scanning) fees; PCI ASV scanning EUR 500/year.

#### Reliant (reliant.sa, Riyadh)
- **What it is:** Saudi manual pentest provider with a dashboard: web, API (REST/GraphQL), iOS/Android, external, internal network and Active Directory [S18].
- **Claims (vendor):** "Licensed by the National Cybersecurity Authority (NCA)"; CVSS v4.0 scoring; PDF and dashboard delivery; free retests until closure; reports "written to support NCA ECC and SAMA CSF compliance"; logos of Saudi government bodies; "3,900+ documented findings", "60+ organizations" [S18].
- **Pricing model:** "Pay only if a Critical or High finding is confirmed"; one agreed budget per engagement, zero invoice if no Critical/High is confirmed [S18]. This is unusual and a direct commercial threat to fixed-fee local providers.
- **Note:** NCA's registration and licensing page lists licensing only for Managed SOC services; other providers register [S28]. Reliant's "licensed" wording therefore likely refers to registration; **unverified**.
- **Not found:** automated testing, hosting/residency statements, Arabic report claims (**unverified**).
- **Disambiguation:** "Reliant AI" (Montreal) is an unrelated life-sciences AI company acquired by Cohere [S19]; it is not the competitor.

#### Revaizor (revaizor.com, Riyadh)
- **What it is:** "an autonomous AI penetration testing platform" where agent swarms (Scout, Injection, Auth, Logic, Attack) test web apps, source code, APIs and networks, and "independent verification teams prove every finding before anyone sees it" (vendor claim) [S20, S21].
- **Claims:** platform, database and backups hosted in the Kingdom (Google Cloud Dammam); registered with NCA as a cybersecurity service provider; selected for the NCA Cybersecurity Accelerator (2026); RoE enforced (no DoS, no brute force); CVSS 3.1; PDF and Word reports; scheduled runs; a CLI (`rvz`); "nine in ten" web pentests report within about an hour; NCA ECC, ISO 27001, SOC 2, PCI DSS, PTES pages; Arabic site [S20, S21].
- **Not found:** pricing, customer names, PDPL statements, CVSS 4.0 (**unverified**).
- **Relevance:** the closest local competitor to the vision in the directive. Our differentiation cannot be "AI pentest hosted in KSA" alone.

### 1.3 Market gaps and opportunities

Derived from the profiles above. Each gap names the evidence behind it.

| # | Gap | Evidence | Opportunity |
|---|---|---|---|
| G1 | **Honest separation of automated results from validated pentest findings** as a first-class data property, visible in every report and metric. | Several vendors blend AI and human output; claims of "zero false positives" or "every finding verified" are marketing, not data the customer can audit [S12, S14, S15, S20]. | Every finding carries `provenance` and `validationState`, and every report shows who validated what, when, with which evidence. Make this auditable, not a slogan. |
| G2 | **Regulator-oriented evidence packs for Saudi frameworks** that are explicitly not certification. | Local players claim "support" for NCA ECC / SAMA CSF [S18, S20]; international PTaaS sources read show no NCA mapping. | Versioned NCA ECC-2:2024, NCNICC-1:2025, CCC-2:2024, SAMA CSF and PCI DSS 4.0.1 reference libraries; per-engagement "control reference report" with reviewer and effective date. |
| G3 | **Arabic-first enterprise UX and bilingual reports** | No international competitor read states Arabic reports; local competitors have Arabic websites but report language is unverified [S18, S20]. | Full RTL UI, Arabic and English report templates generated from one finding record, bilingual glossary. |
| G4 | **One platform for in-house teams, external testers and MSSP partners with white-label** | PlexTrac and Dradis serve testers but do no testing [S8, S9]; PTaaS vendors serve customers but are not resold under partner brands (white-label not found in sources read except Detectify reports [S17]). | Partner workspace with white-label reporting and partner licensing for Saudi and GCC MSSPs who must deliver locally. |
| G5 | **In-Kingdom data residency with deployment choice** (SaaS in KSA, private cloud, dedicated) | Dradis is self-hosted only [S9]; Revaizor states KSA hosting [S20]; others **unverified**. CST rules require consent before content leaves the Kingdom and forbid government data leaving it [S31]. | KSA region by default for Saudi tenants; single-tenant and customer-cloud deployments for government and CNI. |
| G6 | **Transparent, asset-based pricing in SAR** | NodeZero, Dradis, ImmuniWeb, Detectify publish prices [S4, S9, S15, S17]; most PTaaS vendors require quotes. | Publish package prices for the automated tiers; quote only professional engagements. |
| G7 | **Asset ownership verification before any automated testing** | Not described in any source read (**unverified** for all). | Verified-asset gate (DNS/HTTP/cloud-role proof plus signed authorization) as a hard precondition; a trust feature for buyers and a legal safeguard for us. |

### 1.4 Threats

- Revaizor and Reliant already occupy the "Saudi, NCA-registered, KSA-hosted" story [S18, S20].
- Well-funded autonomous vendors (Horizon3.ai USD 250M round [S6]; Pentera USD 1B valuation [S3]) may add KSA hosting.
- Reliant's pay-on-critical-finding model [S18] pressures per-engagement pricing.
- Draft NCA licensing (RFCS-1:2026) could require Saudi establishment and in-Kingdom delivery [S27, S29]; a foreign-hosted design would be blocked.

---

## 2. Product positioning

**Category:** Hybrid penetration testing platform (PTaaS + controlled automated validation + reporting), built for regulated organisations in Saudi Arabia and the GCC and usable internationally.

**Positioning statement (draft):** For security and risk leaders in regulated organisations who must prove that their systems were really tested, [Brand] is the penetration testing platform that keeps automated results, AI analysis and human-validated findings separate and auditable, from verified scope to retest, in Arabic and English, hosted where your regulator expects. Unlike scanner-only tools, it delivers validated pentest findings; unlike black-box PTaaS, every claim in a report traces to recorded evidence and a named validator.

**Three proof pillars**

1. **Verified scope:** nothing is tested until ownership and authorization are proven and signed.
2. **Evidence or it did not happen:** every finding, AI statement and report sentence links to stored evidence and a human decision.
3. **Built for the region:** Arabic/English, RTL, KSA data residency, versioned NCA / SAMA / PCI reference libraries (mapping, not certification).

**Who it is not for (initially):** bug bounty programmes, red-team adversary emulation of physical/social vectors, OT/ICS testing. These are out of the first releases.

**Claims we will not make:** "zero false positives", "compliant", "certified", "guaranteed", "AI pentester replaces humans", "autonomous" for anything that needs human validation.

---

## 3. Product requirements document (PRD)

### 3.1 Goals and non-goals

**Goals (first commercial release)**

1. A customer can register assets, prove ownership, request a test, approve scope and rules of engagement, receive validated findings with evidence, remediate, request retests and download bilingual reports.
2. A tester can work an assigned engagement within approved scope, follow a versioned methodology checklist, record findings and evidence, collaborate, and prepare reports with QA.
3. Platform staff can onboard customers, manage subscriptions and entitlements, assign testers, watch capacity and health, and review tamper-evident audit logs.
4. Partners (MSSPs) can deliver engagements to their own customers under their own brand.
5. Controlled automated assessments run only against verified, in-scope assets, in isolated runners, with rate limits and an emergency stop, and their output enters the lifecycle as *unvalidated*.
6. AI assists planning, triage, deduplication, writing and mapping, always citing evidence, never acting on scope or execution.

**Non-goals (first release):** bug bounty, social engineering campaigns, physical testing, OT/ICS, autonomous exploitation of production systems without a human approving each run, on-device mobile dynamic instrumentation at scale.

### 3.2 Functional requirements (abridged, numbered for traceability)

| ID | Requirement | Stage |
|---|---|---|
| FR-T1 | Every tenant-owned row carries `tenant_id`; every query runs with a tenant context enforced by PostgreSQL RLS. | 1 |
| FR-T2 | Users belong to one or more tenants through memberships with roles; permissions are checked server-side per action. | 1 |
| FR-T3 | MFA (TOTP and WebAuthn passkeys) required for all tester, admin and partner roles; enforceable per customer tenant. | 1 |
| FR-T4 | SSO via SAML 2.0 and OIDC per tenant; SCIM provisioning in a later stage. | 1 / 6 |
| FR-T5 | Append-only, hash-chained audit log of every security-relevant event across all entities. | 1 |
| FR-A1 | Asset inventory with types: domain, URL/web app, API (with spec), IP/CIDR, cloud account, mobile app (bundle id + binary), source repository, wireless site, host group. | 2 |
| FR-A2 | Ownership verification per type (DNS TXT, HTTP well-known file, cloud read-only role, repository app install, signed authorization for IP ranges) with expiry and re-verification. | 2 |
| FR-A3 | Third-party hosting authorization record when assets are hosted by a provider whose policy requires notice or approval. | 2 |
| FR-E1 | Testing request → scoping → quote/entitlement check → RoE → customer approval (named signer) → scheduling → tester assignment → execution → QA → report → retest. | 3 |
| FR-E2 | RoE captures windows, excluded targets, allowed techniques, rate limits, credentials handling, emergency contacts, stop conditions. Changes create a new version requiring re-approval. | 3 |
| FR-E3 | Methodology library (WSTG, ASVS, MASVS, API Top 10, PTES phases, NIST SP 800-115 phases) as versioned checklists attached to engagements; coverage tracked per item. | 3 |
| FR-F1 | Findings lifecycle: Identified → Under Review → Validated → Published → Assigned → Remediation in Progress → Ready for Retest → Retested → Closed or Reopened; plus terminal side-states Rejected (false positive / out of scope / duplicate) and Risk Accepted (with expiry). | 4 |
| FR-F2 | Every finding has all fields required by the directive (Section 12 data model). | 4 |
| FR-F3 | Provenance (`MANUAL`, `TOOL:<adapter>`, `AI_SUGGESTED`) and validation state are separate fields; only humans with the validate permission can move a finding to Validated. | 4 |
| FR-F4 | Deterministic duplicate detection (fingerprint) plus AI-suggested duplicates requiring human confirmation. | 4 / 8 |
| FR-V1 | Evidence objects (file, HTTP exchange, screenshot, command output, video) stored encrypted with SHA-256, uploader, time, source and chain of custody. | 4 |
| FR-R1 | Report types: executive, technical pentest, vulnerability assessment, risk summary, remediation, retest, coverage, historical comparison, control reference (regulatory alignment). | 5 |
| FR-R2 | PDF and DOCX, configurable templates, customer and partner branding, Arabic and English, report versioning, named sign-off, expiring share links with watermarking. | 5 |
| FR-C1 | Plans, entitlements (features, asset counts, assessment counts, seats), usage metering, invoices export; monthly/annual terms. | 6 |
| FR-P1 | Partner workspace: manage authorised customers, deliver engagements, white-label, partner licence pool. | 6 |
| FR-X1 | Assessment orchestration with scope enforcement, isolated runners, credential vault, rate limits, schedule windows, approval gates, live monitoring and emergency stop. | 7 |
| FR-X2 | Findings normalization from tool output into a common schema, always entering as Identified / unvalidated. | 7 |
| FR-AI1 | AI functions listed in Section 11, each citing evidence ids; outputs are suggestions that a human accepts or rejects. | 8 |
| FR-I1 | Real integrations: Jira, GitHub, Azure DevOps, ServiceNow, Slack/Teams, SIEM export (syslog/CEF/JSON), webhooks, public REST API with OpenAPI docs. | 9 |

### 3.3 Non-functional requirements

| Area | Target (first release) |
|---|---|
| Availability (SaaS) | 99.9% monthly for the web/API tier; assessment runners best effort with queued retry. |
| Performance | p95 page server time < 500 ms for lists up to 10,000 findings per tenant; report generation < 60 s for 300 findings. |
| Data durability | Daily encrypted backups + PITR (7 to 35 days by plan); evidence store versioned; RPO ≤ 15 min, RTO ≤ 4 h (SaaS). |
| Security | OWASP ASVS 5.0 Level 2 for the platform itself, Level 3 for authentication, session, access control and audit modules. |
| Accessibility | WCAG 2.2 AA in both LTR and RTL. |
| Localization | Arabic and English UI and reports; Hijri and Gregorian dates in reports; Arabic-Indic and Western digits configurable. |
| Isolation | Zero cross-tenant reads in automated isolation tests at every layer (Section 19). |

### 3.4 Success metrics (product, measurable from platform data)

- Time from request to approved scope (median).
- Share of findings with at least one evidence object (target 100% for Published).
- Share of automated results that were validated vs rejected (shown, not hidden).
- Median time to remediate by severity; retest pass rate.
- AI suggestion acceptance rate and post-acceptance edit distance per function (Section 11).

---

## 4. Feature comparison matrix

Legend: **Y** = confirmed in the cited source, **N/S** = not stated in the source read (may exist; unverified), **N** = source states the opposite or the product category excludes it, **Plan** = planned for this product with its stage.

| Capability | Pentera | NodeZero | Cobalt | PlexTrac | Dradis | Intruder | HackerOne | Bugcrowd | BreachLock | ImmuniWeb | Detectify | Reliant | Revaizor | **This platform** |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Human-led pentest service | N/S | N | Y [S7] | N (software) | N (software) | N/S [S10] | Y [S11] | Y [S13] | Y [S14] | Y [S15] | N/S | Y [S18] | Verification teams [S20] | Plan, stage 3 |
| Automated / autonomous testing | Y [S1] | Y [S4] | Y [S7] | N | N | Scanning [S10] | Agentic, web/API [S11] | Early access [S13] | Y [S14] | ML checks [S15] | Scanning [S17] | N/S | Y [S21] | Plan, stage 7 (controlled) |
| Web app | N/S | Y [S5] | Y | n/a | n/a | Y | Y | Y | Y | Y | Y | Y | Y | Plan |
| API | N/S | N/S | Y | n/a | n/a | Y | Y | Y | Y | Y | Y | Y | Y | Plan |
| Mobile | N/S | N/S | Y | n/a | n/a | N/S | Y | Y | Y | N/S | N/S | Y | Footer link only | Plan (human-led) |
| Internal network / AD | Y [S1] | Y [S4] | Y | n/a | n/a | Pro+ [S10] | Y | Plus [S13] | Y | Add-on | Enterprise agents | Y | Y | Plan |
| Cloud | Y [S1] | AWS/Azure/K8s [S4] | Y | n/a | n/a | Y | AWS/Azure | Y | Y | Cloud flaws | N/S | N/S | N/S | Plan |
| Source code review | N/S | N/S | Y | n/a | n/a | N/S | Y | N/S | N/S | SCA add-on | N/S | N/S | Y | Plan (human + SAST import) |
| Retest workflow | Y [S1] | 1-click verify [S4] | Unlimited in term [S7] | N/S | Tracker [S9] | N/S | Y [S11] | 12 months [S13] | One-click [S14] | 100 days [S15] | N/S | Free until closure [S18] | Replay [S21] | Plan, stage 4 |
| Reporting / templates | Y | N/S | Custom [S7] | Y [S8] | Word/Excel [S9] | Y | Y | Y | Y | Multi-format [S15] | White-label (Pro) [S17] | PDF [S18] | PDF/Word [S21] | Plan, stage 5 |
| White-label / MSSP | N/S | N/S | N/S | Service-provider tier [S8] | Consultancy edition [S9] | N/S | N/S | N/S | N/S | N/S | Y [S17] | N/S | N/S | Plan, stage 6 |
| Ticketing integrations | Y [S1] | N/S | Jira/GitHub [S7] | Jira/ServiceNow [S8] | Jira/ADO/SNOW [S9] | 15+ [S10] | GitHub/Jira/Slack/SNOW [S11] | Jira/GitHub [S13] | Many [S14] | N/S | All (Pro) [S17] | N/S | N/S | Plan, stage 9 |
| Self-hosted / on-prem option | N/S | N/S | N/S | N/S | Only option [S9] | Agents | N/S | N/S | N/S | N/S | Agents | N/S | CLI local runs [S21] | Plan (dedicated), stage 10 |
| KSA data residency stated | N/S | N/S | N/S | N/S | Self-host | N/S | N/S | N/S | N/S | N/S | N/S | N/S | Y, Dammam [S21] | Plan (default for KSA) |
| Arabic UI / reports | N/S | N/S | N/S | N/S | N/S | N/S | N/S | N/S | N/S | N/S | N/S | Arabic site [S18] | Arabic site [S21] | Plan, stage 1 / 5 |
| NCA / SAMA reference mapping | N/S | N/S | N/S | N/S | N/S | N/S | N/S | N/S | N/S | SAMA page [S16] | N/S | "support" [S18] | NCA ECC, SAMA pages [S21] | Plan, versioned library |
| Public pricing | N | Y [S4] | Partial [S7] | N | Y [S9] | Partial [S10] | N | N | N | Y [S15] | Y [S17] | Model only [S18] | N | Plan (automated tiers) |
| CVSS version | N/S | N/S | N/S | N/S | N/S | N/S | N/S | N/S | Y (version N/S) | v4 [S15] | N/S | v4.0 [S18] | 3.1 [S21] | 3.1 and 4.0 |
| Asset ownership verification | N/S | N/S | N/S | n/a | n/a | N/S | N/S | N/S | N/S | N/S | N/S | N/S | N/S | Plan, stage 2 (hard gate) |

"N/S" is common because vendor pages are marketing summaries. Before using this matrix in sales material, each N/S cell should be checked against the vendor's documentation or a trial, and the date recorded.

---

## 5. Product service catalog

Delivery model: **A** = automated (platform runs tools, results unvalidated until a human validates), **H** = human-led, **Hy** = hybrid (automation for coverage, humans for validation and depth). Availability shows the earliest roadmap stage; nothing is sold before its stage passes acceptance.

| Service | Model | What is automated | What a human must do | Methodology basis | Available from |
|---|---|---|---|---|---|
| Web application penetration testing | Hy | Crawling, DAST templates (e.g. ZAP, Nuclei), TLS checks | Auth and business logic, access control, chaining, validation of every reported issue | OWASP WSTG v4.2, ASVS 5.0 level chosen by customer, Top 10:2025 | Stage 3 (human), stage 7 (automation assist) |
| API penetration testing | Hy | Spec import (OpenAPI/GraphQL), schema-driven checks | BOLA/BFLA, auth flows, business logic | OWASP API Security Top 10 (2023 edition), ASVS | Stage 3 / 7 |
| Mobile application penetration testing | H | Static binary analysis import (e.g. MobSF report import) | Dynamic testing, platform controls, backend APIs | OWASP MASVS v2.1 / MASTG | Stage 3 |
| External network penetration testing | Hy | Port/service discovery, known-vulnerability checks, TLS | Exploitation and validation, chaining | PTES, NIST SP 800-115 | Stage 3 / 7 |
| Internal network penetration testing | H, later Hy | Discovery via a customer-hosted runner (stage 9) | AD attack paths, lateral movement, validation | PTES, NIST SP 800-115 | Stage 3 (tester on customer VPN/jump host) |
| Infrastructure security assessment | Hy | Configuration and vulnerability scans | Interpretation, validation | NIST SP 800-115, CIS Benchmarks (licence check needed) | Stage 7 |
| Cloud security assessment | Hy | Read-only configuration review via a customer-granted role (e.g. Prowler) | Exploitability review, IAM paths | Provider benchmarks, NCA CCC-2:2024 references | Stage 9 |
| Wireless security assessment | H | None (on-site) | On-site testing, evidence upload | NIST SP 800-115, PTES | Stage 3 (records only) |
| Source code security review | Hy | SAST result import (Semgrep/SARIF), dependency scan import | Triage, manual review of critical paths | ASVS 5.0, CWE | Stage 3 (import) / 7 |
| Configuration security assessment | Hy | Benchmark checks | Exception review | CIS / vendor hardening guides | Stage 7 |
| Vulnerability assessment (not a pentest) | A | Scheduled authenticated/unauthenticated scans | Optional validation upgrade | NIST SP 800-115 (review/scanning techniques) | Stage 7 |
| Continuous security validation | Hy | Recurring scheduled automated assessments with change detection | Validation of new results, periodic human tests | Same as underlying services | Stage 9 |

Rules that apply to the whole catalog:

- Vulnerability assessment reports are titled and watermarked "Vulnerability assessment: automated results" and never use the word "penetration test".
- A "penetration test" deliverable requires a named human tester with recorded qualifications and validated findings.
- Each service page lists what is out of scope (for example DoS, social engineering) and the RoE defaults.

---

## 6. User personas and permissions

### 6.1 Personas

| Persona | Environment | Goal | Pain today |
|---|---|---|---|
| **Platform operator** (our staff: ops, support, finance) | Platform Administration | Onboard customers, keep capacity and health in check, investigate issues | Spreadsheets for entitlements, no audit view |
| **Engagement manager** (our staff) | Platform Administration + Tester | Scope, price, staff and QA engagements | Email-driven scoping |
| **Customer CISO / security lead** | Customer Workspace | Prove testing to regulators and the board, steer remediation | PDF reports that age instantly; unclear validation |
| **Customer asset owner / developer** | Customer Workspace | Understand and fix assigned findings, request retest | Findings without reproduction evidence |
| **Customer auditor / GRC** (read-only) | Customer Workspace | Pull evidence of testing and remediation for an audit | Chasing files |
| **Security tester** (internal or contracted) | Tester Workspace | Work within clear scope, document quickly, avoid rework | Copy-paste reporting, unclear RoE |
| **QA reviewer / lead tester** | Tester Workspace | Approve findings and reports before release | No structured review |
| **Partner (MSSP) admin** | Partner Workspace | Deliver testing to own customers under own brand | Building their own tooling |

### 6.2 Role model

Permissions are fine-grained (`resource:action`) and bundled into roles. Roles are assigned per membership (user × tenant), so one person can be a tester in one tenant and nothing in another.

| Role | Scope | Key permissions (abridged) |
|---|---|---|
| `platform.super_admin` | Platform | Everything administrative; **no** read access to customer findings or evidence by default (break-glass only, logged, time-boxed, customer-notified) |
| `platform.ops` | Platform | Tenant lifecycle, entitlements, capacity, health; no customer data |
| `platform.support` | Platform | View tenant metadata, impersonation only with customer-granted time-boxed consent |
| `platform.finance` | Platform | Plans, invoices, usage |
| `platform.engagement_manager` | Assigned engagements | Scoping, quoting, staffing, QA sign-off |
| `customer.owner` | Customer tenant | All customer actions including billing, SSO, retention, user management |
| `customer.security_lead` | Customer tenant | Assets, requests, approve scope/RoE (if designated signer), publish acceptance, risk acceptance, reports |
| `customer.asset_owner` | Assigned assets | View and remediate findings on own assets, request retest |
| `customer.auditor` | Customer tenant | Read-only findings, evidence (redacted if configured), reports, audit log |
| `tester` | Assigned engagements only | Read approved scope/RoE, run approved assessments, create findings/evidence, propose validation |
| `tester.lead` | Assigned engagements | Validate findings, QA, prepare and submit reports, retest decisions |
| `partner.admin` | Partner tenant + its authorised customers | Manage partner customers, branding, partner licence pool, assign partner testers |
| `partner.tester` / `partner.lead` | As tester roles, within partner's customers | Same as tester roles |

**Separation-of-duties rules (enforced, tested):**
- The person who created a finding cannot be its only validator for Critical/High (two-person rule, configurable per tenant).
- Customer scope approval must be by a `customer.security_lead` or `customer.owner` flagged as authorised signer; testers and platform staff cannot approve customer scope.
- Risk acceptance is a customer decision; testers cannot set it.
- AI service accounts hold no write permissions on scope, RoE, execution or validation state.

---

## 7. Information architecture

```
Platform Administration (/admin)
├─ Customers (tenants) ─ profile, plan, entitlements, residency, status
├─ Partners ─ partner tenants, licence pools, branding approvals
├─ Subscriptions & usage ─ plans, add-ons, meters, invoices export
├─ Engagement desk ─ incoming requests, scoping queue, staffing, capacity calendar
├─ Testers ─ roster, qualifications, assignments, availability
├─ Assessment operations ─ runner fleet, queue, live runs, emergency stop (global)
├─ Libraries ─ methodologies, control references, report templates, finding templates (all versioned)
├─ Security ─ policies (MFA, session, IP allowlists), break-glass log
├─ Audit log ─ platform-wide, hash-chain verification
└─ Health ─ service status, error budgets, backups

Customer Workspace (/w/{tenant})
├─ Overview ─ open validated findings by severity, SLA breaches, upcoming tests, pending approvals
├─ Assets ─ inventory, verification status, groups, criticality, owners
├─ Testing ─ requests, engagements (scope, RoE, schedule, status, coverage), continuous assessments
├─ Findings ─ list, filters, detail (evidence, history, retests, references), assignment
├─ Remediation ─ my assigned findings, SLA view, retest requests, risk acceptances
├─ Reports ─ generated reports, share links, templates (if entitled)
├─ Integrations ─ ticketing, chat, SIEM, API keys, webhooks
└─ Settings ─ users, roles, SSO, branding, language, retention, data residency (read-only), billing

Tester Workspace (/t)
├─ My engagements ─ scope, RoE, credentials (vault-brokered), windows
├─ Methodology ─ checklist per engagement, coverage
├─ Findings ─ draft, evidence capture, AI assist panel, QA queue
├─ Assessments ─ launch approved runs, monitor, stop
├─ Collaboration ─ engagement chat/notes, mentions
├─ Reports ─ draft, QA, submit
└─ Retests ─ queue, results

Partner Workspace (/p/{partner})
├─ Customers ─ authorised customer tenants, onboarding
├─ Engagements ─ across customers
├─ Delivery ─ tester assignment, capacity
├─ Branding ─ logos, colours, report templates, domains
└─ Licensing ─ pool, usage, allocation
```

Navigation principles: workflow-first menus (what to do next), pending-approval and SLA counters instead of decorative charts, every metric drillable to the underlying records, meaningful empty states ("No verified assets yet: verify a domain to request a test").

---

## 8. Customer journeys

Each journey lists the steps, the system's guard at each step, and the record it produces.

### J1. Onboarding (direct customer)
1. Sales-assisted or self-serve sign-up → tenant created in the residency region chosen at contract (immutable without migration request). *Record:* tenant, contract plan.
2. Owner invited, sets MFA, optionally configures SSO. *Guard:* MFA enforced before any asset can be added.
3. Owner invites team and assigns roles. *Record:* memberships, audit events.

### J2. Asset registration and authorization
1. Add assets (manual, CSV, cloud account discovery limited to the granted role).
2. Verify ownership: DNS TXT token, HTTP `/.well-known/` token, cloud read-only role, repository app install, or signed authorization letter for IP ranges with RIR/WHOIS evidence reviewed by staff.
3. Record third-party hosting authorization where needed.
4. Verification expires (default 90 days) and is re-checked before every automated run. *Guard:* unverified assets cannot be put in scope for automated testing, and human tests on them need staff override with documented authorization.

### J3. Test request to approved scope
1. Customer creates a request: service, assets, environment, preferred window, compliance drivers, credentials needed.
2. Entitlement check (plan includes it, or a quote is generated).
3. Engagement manager scopes: effort, methodology version, test accounts, exclusions.
4. RoE generated from template, edited, versioned.
5. Customer authorised signer approves scope + RoE (signature event with identity, IP, time, document hash).
6. Scheduling: window booked against tester capacity; customer notified. *Guard:* no assessment may start before approval and inside the window only.

### J4. Testing and findings
1. Tester sees only approved scope; credentials brokered from the vault for the window.
2. Automated runs (if any) are launched by the tester, inside scope, with rate limits; results arrive as *Identified / unvalidated*.
3. Tester investigates, attaches evidence, sets CVSS, writes the finding (AI assist optional).
4. Lead validates (two-person rule for Critical/High) → *Validated*.
5. Critical findings trigger immediate customer notification per RoE (do not wait for the report).
6. Publish → customer sees the finding. *Record:* full history, evidence hashes.

### J5. Remediation and retest
1. Customer assigns owner and target date (defaults from severity SLA policy). Optional ticket created in Jira/GitHub/ADO/ServiceNow.
2. Owner marks *Ready for Retest* with fix notes.
3. Tester retests within the retest entitlement, attaches retest evidence → *Retested* with outcome Pass/Fail.
4. Pass → *Closed*; Fail → *Remediation in Progress* again; a closed finding seen again later → *Reopened* (links to new evidence).

### J6. Reporting and sharing
1. Lead generates draft report (type, language, template, branding).
2. QA review, named sign-off → report version frozen with hash.
3. Customer downloads PDF/DOCX or creates an expiring, watermarked share link for an auditor; access is logged.

### J7. Continuous assessment
1. Customer enables a schedule on verified assets (entitlement-checked).
2. Runs execute in windows; new or changed results go to the tester triage queue; nothing is published without validation unless the customer subscribed to the "automated results" view, which is labelled as unvalidated.

### J8. Partner delivery
1. Partner admin onboards a customer (customer owner accepts partner authorisation).
2. Partner scopes and delivers using partner testers; reports carry partner branding.
3. Platform staff see metering, not findings.

### J9. Offboarding
1. Contract end → read-only grace period → export (JSON + reports + evidence bundle) → deletion per retention policy with deletion certificate (records what was deleted and when, not a compliance claim).

---

## 9. Multi-tenant architecture

### 9.1 System overview

```mermaid
flowchart LR
  subgraph Edge
    WAF[WAF / CDN / rate limiting]
  end
  subgraph App["Web & API tier (Next.js + TypeScript)"]
    UI[UI: 4 workspaces]
    API[Public REST API + OpenAPI]
    AUTHZ[AuthN/AuthZ: sessions, MFA, SSO, RBAC policy engine]
  end
  subgraph Core["Core services"]
    ORCH[Assessment orchestrator]
    NORM[Normalization & dedupe]
    REP[Report renderer]
    AIS[AI gateway]
    BILL[Entitlements & metering]
    NOTIF[Notifications & integrations]
  end
  subgraph Data
    PG[(PostgreSQL + RLS)]
    OBJ[(Object storage: evidence & reports, per-tenant prefix + key)]
    KMS[KMS / HSM: per-tenant data keys]
    VAULT[Secrets vault: target credentials]
    AUD[(Audit log: hash-chained, WORM export)]
    Q[(Job queue)]
  end
  subgraph Exec["Isolated execution plane"]
    R1[Ephemeral runner per job]
    EGR[Scope-enforcing egress gateway]
  end
  WAF-->UI & API
  UI & API-->AUTHZ-->PG
  API-->Q
  Q-->ORCH-->R1-->EGR-->Targets((Verified in-scope targets))
  R1-->NORM-->PG
  ORCH-->VAULT
  REP-->OBJ
  AIS-.read-only, evidence-scoped.->PG
  PG-->AUD
  OBJ-->KMS
```

### 9.2 Tenancy model

- **Entities:** `Platform` (us) → `Partner` tenants (optional) → `Customer` tenants. A customer may be direct or partner-managed. Testers are users with memberships in the engagements' tenants (or through a partner).
- **Default deployment:** pooled multi-tenant SaaS per region (shared database, row-level isolation), with **silo options**: dedicated database per tenant (Enterprise), dedicated stack (private cloud), and customer-hosted (dedicated/on-prem) for government/CNI.

### 9.3 Isolation at every layer

| Layer | Control | Verified by |
|---|---|---|
| Application | Tenant context from session only; every repository function takes `ctx`; ids from clients trusted only after tenant match (pattern from PR 1). | Unit + integration tests per action. |
| API | Tenant-scoped API keys and OAuth clients; per-tenant rate limits; no global list endpoints. | API contract tests with cross-tenant fixtures. |
| Database | PostgreSQL RLS on every tenant table: `USING (tenant_id = current_setting('app.tenant_id')::uuid)`; app connects as a non-owner role without `BYPASSRLS`; tenant set per transaction (`SET LOCAL`). Migrations role separate. | Automated "RLS coverage" test: fails if any table with `tenant_id` lacks a policy; fuzzed cross-tenant queries. |
| Storage | Per-tenant prefix and per-tenant data key (envelope encryption); signed URLs short-lived and bound to tenant + object; no public buckets. | Storage policy tests; attempt to fetch another tenant's object returns 403. |
| Execution | One ephemeral runner per job, per tenant; no shared filesystem; separate network namespace; egress only via scope gateway; runner identity scoped to one job. | Lab tests (Section 10.6). |
| Search/cache | Tenant id part of every cache key and search index filter; no cross-tenant aggregate endpoints. | Tests. |
| AI | Prompts built only from the requesting tenant's records; no cross-tenant retrieval; provider zero-retention settings where available (Section 11). | Prompt-assembly tests with canary data. |
| Logs/observability | Customer data not logged; tenant id in structured logs; support views redacted. | Log scanning in CI for secrets/PII patterns. |

### 9.4 Identity

- Auth.js (from PR 1) extended, or replaced by a dedicated identity service if SAML/SCIM depth requires it (decision at stage 1 spike; criteria: SAML per tenant, WebAuthn, session revocation, SCIM).
- Session: server-side session store (revocable), 12 h absolute / 30 min idle for privileged roles, re-authentication for sensitive actions (scope approval, risk acceptance, emergency stop, export).

### 9.5 Data residency

- Region is a tenant attribute fixed at creation: `ksa` (default for Saudi customers), `uae`, `eu`, others as demand appears.
- All tenant data (DB, objects, backups, logs with customer data, AI calls) stays in the tenant's region. Cross-region access by staff is through region-local bastions.
- Candidate KSA hosting: a provider with a KSA region and CST registration appropriate for the customer's data class (e.g. Google Cloud Dammam, used by Revaizor [S21]; other providers' KSA regions to be compared). **Which provider is a decision for you** (Section "Decisions").

---

## 10. Security assessment architecture

### 10.1 Principles

1. **Deny by default.** A run executes only if every gate passes; any gate failure stops it.
2. **Deterministic policy, not AI.** Scope, authorization, windows, rate limits and stop conditions are code + data, evaluated by the orchestrator and enforced again at the network egress.
3. **Non-destructive by default.** Templates/tools are classified; intrusive classes need explicit RoE permission; destructive classes (DoS, data modification, account lockout brute force) are not offered.
4. **Validate in a lab first.** No adapter is enabled for customers until it passes the lab suite (10.6).

### 10.2 Run lifecycle and gates

```mermaid
sequenceDiagram
  participant T as Tester (or schedule)
  participant O as Orchestrator
  participant P as Policy engine
  participant V as Vault
  participant R as Ephemeral runner
  participant G as Egress gateway
  T->>O: Request run (engagement, adapter, targets, profile)
  O->>P: Check: engagement approved? RoE version signed? window open? targets verified & in scope? adapter allowed? tenant quota? kill switch off?
  P-->>O: allow / deny (reasons logged)
  O->>V: Lease credentials for window (if needed)
  O->>R: Start runner (image digest pinned, CPU/mem/time limits, job token)
  O->>G: Install per-job allowlist (resolved IPs/hosts/ports)
  R->>G: Traffic
  G-->>R: Only allowlisted destinations; rate limited; everything else dropped & alerted
  R->>O: Heartbeats, progress, raw output (streamed to evidence store)
  O->>O: Emergency stop check every heartbeat
  R-->>O: Exit; runner destroyed; credentials revoked
  O->>O: Normalize → findings (Identified, unvalidated) + evidence
```

### 10.3 Components

| Component | Responsibility | Notes |
|---|---|---|
| **Asset authorization service** | Ownership proofs, expiry, re-verification at run time (DNS re-resolution, cloud role check). | Re-resolve hostnames at run time; if a name now resolves outside verified ranges, block (prevents DNS-based scope escape). |
| **Scope model** | Targets = verified assets ∩ engagement scope − exclusions; expanded to concrete hosts/IPs/URL prefixes/ports. | Wildcards only when the parent domain is verified; never "follow redirects off-scope". |
| **RoE engine** | Machine-readable RoE: windows (time zone aware, Asia/Riyadh default), allowed technique classes, max rate, concurrency, stop conditions, contacts. | Every run references an RoE version hash. |
| **Approval workflow** | Customer approval of scope/RoE; internal approval for intrusive profiles; per-run approval option. | Signed events in audit log. |
| **Scheduler** | Places runs in windows, respects tenant and global capacity. | Postgres-backed queue first (e.g. pg-boss/graphile-worker); move to a workflow engine if retries/compensation grow. |
| **Runners** | Containers from pinned, signed images, run in a sandboxed runtime (gVisor or Kata/Firecracker), no privilege, read-only root FS, CPU/memory/time/output caps. | One runner per job; destroyed after. |
| **Egress gateway** | Per-job allowlist, rate limiting, DNS pinned to resolver that enforces scope, full connection logging. | Second, independent enforcement of scope (defense in depth). |
| **Credential vault** | Customer-provided test credentials stored encrypted, leased per run, never shown to AI, masked in evidence. | HashiCorp Vault / cloud KMS-backed secrets manager. |
| **Emergency stop** | Per run, per engagement, per tenant, global; customer and staff can trigger; stops new runs and kills running ones within 10 s. | Tested in every release. |
| **Execution monitoring** | Live progress, request counts, error rates, target response health (auto-pause if target error rate spikes). | Stop condition in RoE. |
| **Normalization** | Adapters map tool output to the common finding schema (title, asset, location, CWE, CVSS if provided, raw evidence pointer). | Existing parsers reused here. |
| **Deduplication** | Deterministic fingerprint: `hash(tenant, asset, normalized location, CWE/rule id, parameter)`; merges into existing finding as new occurrence; AI similarity only suggests. | |
| **Human validation** | Every automated result starts *Identified/unvalidated*; validate/reject with reason; rejection reasons feed adapter quality metrics. | |
| **Retesting** | Retest run = same adapter + same targeted check against the finding's location, plus human confirmation. | |

### 10.4 Tool integration candidates (vendor-neutral)

Licences below must be verified by counsel before bundling; some are copyleft or restrict commercial redistribution.

| Tool | Use | Licence note (to verify) |
|---|---|---|
| OWASP ZAP | Web DAST | Apache-2.0 (permissive) |
| ProjectDiscovery Nuclei (+ templates) | Template-based checks | MIT for engine; check template licence and pin reviewed templates only |
| Nmap | Discovery | Nmap Public Source License restricts use in commercial products without an OEM licence; buy OEM or use an alternative (e.g. naabu, MIT) |
| testssl.sh | TLS | GPL-2.0; run as separate process; legal check |
| sqlmap | SQLi confirmation (tester-launched only) | GPL-2.0; intrusive class, explicit RoE |
| Prowler | Cloud config review | Apache-2.0 |
| Trivy | Container/IaC/dependency | Apache-2.0 |
| Semgrep CE / any SARIF tool | Source review import | Engine LGPL; rules licence restrictions apply; import SARIF rather than bundling rules |
| MobSF | Mobile static | GPL-3.0; run isolated, import reports |
| Burp Suite (customer/tester licence) | Manual testing | Import only (XML); we do not redistribute |

### 10.5 Safety rules hard-coded in the orchestrator

- No target outside verified ∩ approved scope; no target in reserved/special ranges (RFC 1918 only via customer-hosted runner; link-local, cloud metadata IPs, loopback always blocked).
- Max requests per second per target defaults low (e.g. 10 rps web, configurable within plan limits).
- Brute force limited to ≤ N attempts per account, and only with customer-provided test accounts.
- Runs outside the window are killed at window end.
- Any adapter version change re-runs the lab suite before enablement.

### 10.6 Laboratory validation (gate before customer use)

- A permanent lab with intentionally vulnerable targets under our control (for example OWASP Juice Shop, DVWA, crAPI, WebGoat, VAmPI, a small AD lab, a cloud sandbox account) plus "canary" out-of-scope hosts.
- For each adapter: expected-detection set, false-positive set, scope-escape tests (redirects to out-of-scope host, DNS rebinding, SSRF to metadata, wildcard abuse), rate-limit tests, kill-switch latency test.
- Results stored as a versioned lab report; adapter enablement requires passing thresholds (Section 18).

---

## 11. AI architecture

### 11.1 Rules (non-negotiable, enforced in code)

1. AI is read-only with respect to scope, RoE, execution, validation state and permissions. AI service identity has no write permissions on those resources (enforced by the same RBAC engine).
2. Every AI output is a **suggestion object** with: function, model id, prompt template version, input record ids, cited evidence ids, output, confidence, created time. A human accepts, edits or rejects it; the finding stores the accepted text and a link to the suggestion.
3. **Citation validator:** a deterministic post-check rejects outputs whose claims cite no evidence id, cite ids not supplied in the prompt, or quote text not present in the cited evidence (string-match check for quoted fragments).
4. AI never writes reproduction steps, requests/responses or results that are not in the evidence; it may summarise them.
5. Prompt-injection containment: evidence and tool output are untrusted data; they are wrapped and labelled; the model has no tools that act; outputs are schema-validated; nothing an AI output says changes control flow other than being shown to a human.
6. Tenant opt-in per AI function; region/provider policy per tenant; redaction of secrets/PII before sending; provider configured for no training on customer data and minimal retention where the provider offers it.

### 11.2 Functions and their value measures

| Function | Input | Output | Human gate | Measured by |
|---|---|---|---|---|
| Assessment planning assistance | Asset types, tech stack, service, methodology library | Suggested checklist emphasis, test accounts needed | Engagement manager accepts | Acceptance rate; checklist coverage at close |
| Coverage analysis | Checklist state + run logs | Gaps vs selected methodology | Tester reviews | Coverage gaps closed before report |
| Finding classification | Finding text + evidence | CWE, OWASP category, suggested CVSS vector with rationale per metric | Tester accepts | Agreement with final validated values |
| Duplicate identification | New result + tenant's findings | Candidate duplicates with similarity reasons | Tester confirms | Precision/recall on labelled set |
| False-positive review assistance | Tool output + evidence | Reasons it may be a false positive, what to check | Tester decides | Time to triage; reviewer agreement |
| Evidence analysis | HTTP exchanges, screenshots (OCR), logs | Summary of what evidence shows, missing evidence | Tester | Evidence completeness rate |
| Business impact | Asset criticality, data class, finding | Draft impact statement | Tester + customer can comment | Edit distance |
| Risk prioritization | Validated findings + asset context (+ EPSS/KEV when integrated) | Ordered list with reasons | Customer | Correlation with customer-chosen order |
| Remediation recommendations | Finding + stack | Fix guidance with references | Tester | Retest pass rate on first attempt |
| Executive summary | Validated, published findings only | Bilingual summary citing finding ids | Lead tester sign-off | Edit distance; review time |
| Technical report drafting | Validated findings | Section drafts | QA sign-off | Review time |
| Regulatory reference mapping | Finding + versioned control library | Suggested control references with rationale | Reviewer | Reviewer agreement |
| Retest recommendations | Fix notes, original evidence | What to retest and how | Tester | Retest time |
| Natural-language analysis | Question + tenant-scoped data | Answer with record citations (SQL generated against a read-only, RLS-bound view, with allow-listed tables) | User reads | Citation validity rate |

### 11.3 Components

- **AI gateway:** single service that assembles prompts from templates (versioned), applies redaction, picks provider/model per tenant policy, enforces token budgets per plan, logs (metadata + hashes; content logging only with tenant consent), and runs the citation validator.
- **Model choice:** start with a frontier model via API (for example Anthropic Claude models; the MVP already uses Claude Sonnet) with a pluggable interface for an in-region or self-hosted model for tenants that need in-Kingdom processing. Availability of each provider's models in a KSA region is **unverified** and must be checked before promising in-Kingdom AI.
- **Retrieval:** tenant-scoped only (pgvector in the tenant's database partition); methodology and control libraries are shared, versioned, non-tenant content.
- **Evaluation harness:** labelled datasets built from lab engagements (never customer data without consent); regression run on every prompt or model change; release blocked on metric drop beyond threshold.

---

## 12. Database and entity relationships

### 12.1 Core ERD

```mermaid
erDiagram
  PLATFORM ||--o{ PARTNER : has
  PARTNER ||--o{ TENANT : manages
  TENANT ||--o{ MEMBERSHIP : has
  USER ||--o{ MEMBERSHIP : holds
  MEMBERSHIP }o--o{ ROLE : granted
  ROLE }o--o{ PERMISSION : bundles
  TENANT ||--|| SUBSCRIPTION : has
  SUBSCRIPTION }o--|| PLAN : on
  PLAN ||--o{ ENTITLEMENT : defines
  TENANT ||--o{ USAGE_EVENT : meters
  TENANT ||--o{ ASSET : owns
  ASSET ||--o{ ASSET_VERIFICATION : proven_by
  ASSET ||--o{ AUTHORIZATION_DOC : covered_by
  TENANT ||--o{ TEST_REQUEST : raises
  TEST_REQUEST ||--o| ENGAGEMENT : becomes
  ENGAGEMENT ||--o{ SCOPE_ITEM : includes
  SCOPE_ITEM }o--|| ASSET : targets
  ENGAGEMENT ||--o{ ROE_VERSION : governed_by
  ROE_VERSION ||--o{ APPROVAL : signed_by
  ENGAGEMENT ||--o{ ASSIGNMENT : staffs
  ENGAGEMENT }o--o{ METHODOLOGY_VERSION : follows
  ENGAGEMENT ||--o{ CHECKLIST_ITEM_STATE : tracks
  ENGAGEMENT ||--o{ ASSESSMENT_RUN : executes
  ASSESSMENT_RUN }o--|| ADAPTER_VERSION : uses
  ASSESSMENT_RUN ||--o{ RAW_RESULT : produces
  RAW_RESULT }o--o| FINDING : normalized_into
  ENGAGEMENT ||--o{ FINDING : yields
  FINDING }o--|| ASSET : affects
  FINDING ||--o{ FINDING_OCCURRENCE : seen_at
  FINDING ||--o{ EVIDENCE : supported_by
  FINDING ||--o{ FINDING_EVENT : history
  FINDING ||--o{ RETEST : retested_by
  RETEST ||--o{ EVIDENCE : supported_by
  FINDING }o--o{ CONTROL_REFERENCE : mapped_to
  CONTROL_REFERENCE }o--|| CONTROL_LIBRARY_VERSION : from
  FINDING ||--o{ AI_SUGGESTION : assisted_by
  FINDING ||--o{ TICKET_LINK : synced_to
  ENGAGEMENT ||--o{ REPORT : documented_in
  REPORT }o--|| REPORT_TEMPLATE_VERSION : rendered_with
  REPORT ||--o{ SHARE_LINK : shared_via
  TENANT ||--o{ AUDIT_EVENT : logged
```

### 12.2 Key tables and fields

**finding** (directive's required attributes in bold):
`id (uuid)`, `tenant_id`, **`display_ref`** (tenant-scoped, e.g. `F-2027-0042`, unique per tenant), `engagement_id`, **`asset_id`**, **`category`** (enum + `cwe_id`, `owasp_ref` with library version), `title`, **`description`**, **`severity`** (derived; manual override with reason), **`cvss_version`** (`3.1`/`4.0`), **`cvss_vector`**, **`cvss_score`**, **`business_impact`**, `provenance` (`MANUAL`, `TOOL`, `AI_SUGGESTED`), **`validation_state`** (`UNVALIDATED`, `VALIDATED`, `REJECTED`), `rejection_reason`, `lifecycle_state` (10 states + `REJECTED`, `RISK_ACCEPTED`), **`remediation`**, **`owner_user_id`** (responsible owner), **`target_date`**, `published_at`, `validated_by`, `validated_at`, `second_validator_id`, `fingerprint`, `created_at`, `updated_at`, `row_version`. Related: **evidence** (supporting evidence), **retest** (retesting history), **finding_control_ref** (compliance references), **finding_event** + **audit_event** (complete audit history).

**evidence:** `id`, `tenant_id`, `finding_id | retest_id | run_id`, `kind` (`http_exchange`, `screenshot`, `file`, `command_output`, `video`, `note`), `object_key`, `sha256`, `size`, `mime`, `captured_by` (user or run), `captured_at`, `source_tool`, `redaction_state`, `classification`, `legal_hold`.

**audit_event:** `seq` (bigserial per tenant), `tenant_id`, `actor_type`, `actor_id`, `action`, `entity_type`, `entity_id`, `before_hash`, `after_hash`, `payload` (minimised), `ip`, `user_agent`, `occurred_at`, `prev_hash`, `hash = sha256(prev_hash || canonical(event))`. Insert-only role; daily anchor of the chain head exported to WORM storage; verification job alerts on any break.

### 12.3 Lifecycle state machine

```mermaid
stateDiagram-v2
  [*] --> Identified
  Identified --> UnderReview: tester picks up
  UnderReview --> Validated: validator confirms (2-person for Crit/High)
  UnderReview --> Rejected: false positive / duplicate / out of scope (reason required)
  Validated --> Published: lead publishes to customer
  Published --> Assigned: customer sets owner + target date
  Assigned --> RemediationInProgress: owner starts
  RemediationInProgress --> ReadyForRetest: owner requests retest
  ReadyForRetest --> Retested: tester retests with evidence
  Retested --> Closed: pass
  Retested --> RemediationInProgress: fail
  Closed --> Reopened: issue observed again (new evidence)
  Reopened --> Assigned
  Published --> RiskAccepted: customer accepts risk (expiry date)
  Assigned --> RiskAccepted
  RiskAccepted --> Reopened: expiry or revocation
```

Each transition: allowed roles, required fields (e.g. evidence for Retested), preconditions, notifications, audit event. Implemented as a data table (extending the MVP `TRANSITIONS` map) and covered by exhaustive transition tests.

### 12.4 Migration from the MVP schema

| MVP | Target |
|---|---|
| `Organization` | `tenant` (+ `region`, `kind`, `partner_id`) |
| `Membership.role` enum | `membership` + `membership_role` + `role_permission` |
| `Asset` string type | `asset` with enum type, verification tables |
| `Engagement` comma lists | `engagement` + `methodology_version` join + `roe_version` + `approval` |
| `Finding.status` 6 states | `lifecycle_state` 12 states + `validation_state`; mapping script: TRIAGE→Identified, OPEN→Published, IN_REMEDIATION→RemediationInProgress, READY_FOR_RETEST→ReadyForRetest, VERIFIED_FIXED→Closed (with synthetic retest only if a RETEST_PASSED log exists; otherwise flagged), RISK_ACCEPTED→RiskAccepted |
| `Finding.poc` text | `evidence` rows (kind `note`) flagged "migrated, not hashed at capture" |
| `RetestLog`, `Comment` | `finding_event`, `comment`, plus `audit_event` |
| `complianceControls` text | `finding_control_ref` only after mapping to a reviewed library version; unmatched strings dropped into a note, not migrated as references |

---

## 13. Integration strategy

**Principles:** optional, vendor-neutral, customer-authorised (OAuth or customer-supplied tokens stored in the vault), least privilege, idempotent, and every external id stored is one returned by the external system.

| Category | First integrations | Direction | Stage |
|---|---|---|---|
| Ticketing | Jira Cloud/Data Center, GitHub Issues, Azure DevOps, ServiceNow | Two-way: create, status sync, comments (configurable) | 9 |
| Chat/notifications | Slack, Microsoft Teams, email | Outbound | 4 (email), 9 |
| Identity | SAML 2.0, OIDC (Entra ID, Okta, Google), SCIM 2.0 | Inbound | 1 / 6 |
| SIEM / SOAR | Syslog/CEF, JSON webhook, Splunk HEC, Microsoft Sentinel via API | Outbound audit + findings events | 9 |
| Scanner imports | Burp XML, ZAP, Nuclei, Nmap XML, SARIF, MobSF, Nessus/OpenVAS formats | Inbound to Identified/unvalidated | 4 (existing parsers), 7 |
| Threat context | NVD CVE API, FIRST EPSS, CISA KEV | Inbound enrichment, cached with source+date | 8 |
| Cloud | AWS/Azure/GCP read-only roles for verification and config review | Inbound | 2 / 9 |
| Public API | REST + OpenAPI 3.1, tenant-scoped tokens, webhooks with signing | Both | 6 |

---

## 14. Security threat model

Method: STRIDE per component plus product-specific abuse cases. Top risks below; the full model is kept as a living document and reviewed each stage.

### 14.1 Abuse cases specific to a testing platform

| # | Threat | Impact | Controls |
|---|---|---|---|
| T1 | **A customer (or attacker with a stolen account) uses the platform to attack a third party** by registering assets they do not own. | Legal liability, platform reputation, provider abuse reports. | Ownership verification hard gate; re-verification at run time; signed authorization; KYC for tenants at contract; anomaly detection on new tenants; emergency stop; abuse contact. |
| T2 | **Scope escape** via redirects, DNS rebinding, wildcard DNS, SSRF in tools, or IP reassignment. | Testing unauthorised systems. | Egress gateway allowlist on resolved IPs; resolver pinning; block metadata/link-local; redirect handling off; lab tests for each vector. |
| T3 | **Cross-tenant data access** (IDOR, missing RLS policy, cache key collision, AI retrieval leak). | Breach of the most sensitive data a customer has (their vulnerabilities). | Section 9.3 controls; automated cross-tenant test suite as a release gate; bug bounty for the platform after launch. |
| T4 | **Runner compromise** by a malicious target (tool exploitation, malicious responses). | Pivot into our infrastructure. | Sandboxed runtime, no credentials beyond the job token, no inbound network, no access to DB, ephemeral, image signing, egress-only to target. |
| T5 | **Prompt injection** in evidence/tool output steering AI to mislead (e.g. "mark as false positive"). | Wrong human decisions. | AI read-only; injection-labelled inputs; citation validator; humans decide; show raw evidence next to AI text. |
| T6 | **Insider tester exfiltrates customer data or tests outside scope.** | Breach, legal. | Least-privilege per engagement, vault-brokered credentials, all actions logged, evidence downloads watermarked and logged, background checks and contracts (process). |
| T7 | **Evidence tampering** after the fact. | Untrustworthy reports. | SHA-256 at capture, immutable object versions, hash in audit chain, report freezes hashes. |
| T8 | **Credential leakage** of customer test accounts. | Customer compromise. | Vault, leasing, masking in evidence, never to AI, rotation reminders. |
| T9 | **Malicious uploads** (evidence files with malware, XXE in scanner XML, zip bombs). | Server compromise. | Parser hardening (disable DTD/external entities: the current XML parsing must be reviewed for this), size limits, AV scan, content-type sniffing, render in sandbox. |
| T10 | **Report share link leakage.** | Vulnerability details exposed. | Expiring, single-tenant, optional password/SSO, watermark with viewer identity, access log, revoke. |
| T11 | **Platform staff overreach.** | Privacy, trust. | No default access to findings; break-glass with customer notice; audit. |
| T12 | **Supply chain** (npm packages, tool images, nuclei templates). | Code execution. | Lockfiles, SCA in CI, image signing and provenance (SLSA level target), reviewed template allowlist. |

### 14.2 STRIDE summary for core components

| Component | S | T | R | I | D | E |
|---|---|---|---|---|---|---|
| Web/API | MFA, SSO, WebAuthn | CSRF protection, input validation | Audit log | RLS, authz checks | WAF, rate limits | RBAC, SoD |
| Orchestrator | Signed job tokens | Signed RoE versions | Run log | Per-job secrets | Quotas | No AI write path |
| Runners | Workload identity | Pinned digests | Streamed logs | No shared storage | Resource caps | Sandbox, no privileges |
| Evidence store | Signed URLs | Hashes, versioning | Access logs | Per-tenant keys | Size limits | Bucket policies |
| AI gateway | Service identity | Template versioning | Suggestion records | Redaction, tenant-scoped retrieval | Token budgets | Read-only permissions |

---

## 15. Regulatory requirements

### 15.1 Methodology and classification library (versions as of December 2026)

| Standard | Current version found | Source | How the platform uses it |
|---|---|---|---|
| OWASP Web Security Testing Guide | v4.2 is the latest release; v5 only planned | [S25] | Checklist for web tests (test ids `WSTG-…`) |
| OWASP Top 10 | 2025 edition (A01 Broken Access Control … A10 Mishandling of Exceptional Conditions) | [S22] | Category tagging; keep 2021 mapping for historical findings |
| OWASP API Security Top 10 | 2023 edition (no newer edition was found; re-check at stage 3) | OWASP project site (not fetched; **verify**) | API checklist and tagging |
| OWASP ASVS | 5.0.0 latest stable | [S23] | Verification levels for web scope; customer picks L1/L2/L3 |
| OWASP MASVS (+ MASTG) | v2.1.0 latest | [S24] | Mobile checklist |
| PTES | Technical guidelines; no versioned releases | Project site (**verify** status) | Phase structure for network tests |
| NIST SP 800-115 | Published 30 Sep 2008, no revision found | [S26] | Phases and techniques; cite as guidance |
| CVSS | v4.0 (FIRST, November 2023); v3.1 still widely required | [S40] | Store version with every score; support both |
| CWE | 5.0 released 28 Oct 2026 (4.21 released in parallel) | [S39] | Classification; library pinned to a version |
| CVE | NVD/CVE records via API | (integration) | Enrichment with source + retrieval date |

The library is stored as data (`methodology_version`, `control_library_version`) with source URL, publication date, import date and reviewer, so a report always states which version it used.

### 15.2 Saudi cybersecurity requirements relevant to the platform's customers

| Instrument | What it requires (as read) | Source | Platform support (mapping, not certification) |
|---|---|---|---|
| **NCA ECC-2:2024** (replaces ECC-1:2018) | 2-11 Penetration Testing: requirements defined, implemented, periodically reviewed; scope must at minimum cover all externally provided (Internet) services and their technical components (infrastructure, websites, web apps, mobile apps, email, remote access); tests conducted periodically. 2-10 Vulnerabilities Management: periodic assessment, classification by severity, remediation by classification and risk. 4-1-3: managed services using remote access must be fully located in the Kingdom. | [S30] | Engagement templates for "ECC 2-11 external services scope"; coverage report showing which external service types were tested; remediation report by severity. |
| **NCA Penetration Testing Standard template** | Plan approval, RoE document before testing (named owners, permissions, scope, tools), report contents (executive summary, target assets, attack vectors, tests performed, challenges, findings), action plan with technical and business owners and deadlines; critical systems every 6 months; remote work systems yearly. | [S38] | RoE template and report template fields mirror these elements; action plan = remediation report. |
| **NCNICC-1:2025** (private sector, non-CNI) | Category A (65 controls) and B (26) entities; includes vulnerability management and testing under "Cybersecurity Defence"; details not confirmed. | [S37] | Library entry once the official text is obtained (**verify** controls). |
| **NCA CCC-2:2024** (cloud) | Controls for CSPs and tenants (government and CNI); 2024 version removed older data-localisation sub-controls. | [S31, S41] | Cloud assessment references; our own hosting must meet CCC if we serve in-scope tenants as a CSP-like provider (**legal review**). |
| **SAMA Cyber Security Framework** (v1.0, 2017) | 3.3.17 Vulnerability Management: defined/approved process covering all assets, risk-based scan frequency, classification, mitigation timelines. Exact penetration-testing clauses not confirmed from the pages read. | [S35, S36] | Library entry; **verify** pentest-specific clauses from the official PDF before mapping. |
| **SAMA Financial Entities Ethical Red Teaming (FEER)** (in force since 2019) | Member organisations tested at least every three years; red team provider approved by SAMA's Green Team; provider requirements include certifications (e.g. CREST, OSCP, GIAC), data handling and destruction rules. | [S34] | Out of scope for first release (red teaming), but tester qualification records and data destruction certificates are designed in. |
| **PCI DSS v4.0.1** Requirement 11.4 | Penetration testing methodology and frequency; for service providers, segmentation tests at least every six months and after changes, by a qualified, organisationally independent tester. | [S33] | PCI engagement template; segmentation test record; tester independence attestation field (a factual record, not a PCI compliance claim). |

### 15.3 Obligations on us as a provider (verify before commercial launch)

| Item | Status found | Source | Action |
|---|---|---|---|
| **NCA cybersecurity service provider registration** | Mandatory since 1 August 2022 for any entity providing cybersecurity solutions, services or products in the Kingdom; via the Haseen platform. A secondary source says it requires a Saudi commercial registration and national address. | [S28, S29] | Register the operating entity before selling in KSA; confirm CR requirement with NCA. |
| **NCA licensing** | Currently licensing is listed only for Managed SOC services (Tier 1 / Tier 2). A draft "Regulatory Framework for Licensing Cybersecurity Services, Products, and Solutions" (RFCS-1:2026) went to public consultation in February 2026; a secondary source says the draft would require Saudi establishment, in-Kingdom delivery and no remote access to client data. | [S27, S28, S29] | Track the final text; design for in-Kingdom delivery from day one (KSA hosting, KSA-based support access) so the outcome does not block launch. **Legal opinion required.** |
| **PDPL** (Personal Data Protection Law) | Fully enforceable since 14 September 2024. Draft amendments to the Implementing Regulations (consultation 6 Oct to 5 Nov 2026) would add a storage-in-Kingdom requirement, 72-hour breach notification to SDAIA, broader DPO and controller-registration duties. | [S32] | We act mostly as processor for customer data (evidence may contain personal data). Prepare DPA template, records of processing, breach runbook with 72-hour clock, DPO appointment decision, KSA storage default. |
| **CST Cloud Computing Regulatory Framework** | Registered CSPs must notify and obtain consent before storing/processing customer content outside the Kingdom; government agency data must not leave the Kingdom; tiered CSP classes by data classification. | [S31] | Determine whether we register as a CSP or rely on a registered hosting provider; never move government tenant data outside KSA (including backups and support access). |
| **Other GCC** | Dubai: DESC Cyber Force certification for government/CNI suppliers; Qatar: voluntary NCSA pentest accreditation; Oman: MTCIT accreditation for government work; Bahrain: licensing planned; Kuwait: CBK-approved assessors for banks (all secondary-source summaries). | [S29] | Treat as market-entry checklists per country; not first release. |

### 15.4 Wording rules for regulatory output (enforced in templates and AI prompts)

- Use "maps to", "relevant to", "reference", "supports evidence for". Never "compliant", "certified", "meets", "passes", "attests compliance".
- Every control reference report includes: library name + version + effective date, who reviewed the mapping, and this disclaimer: "This report maps testing results to control references to support your own compliance assessment. It is not a certification, audit opinion or guarantee of compliance."
- No "readiness percentage" or compliance score.

---

## 16. Commercial packaging

### 16.1 What the market research shows

| Model | Who uses it | Published price points |
|---|---|---|
| Per-asset annual subscription, unlimited automated testing | Horizon3.ai | USD 50 / 65 / 85 per asset per year by tier [S4] |
| Per-test fixed price, tiered by depth (ASVS level, days) | ImmuniWeb | EUR 995 to 14,995 per web pentest [S15] |
| Per-app per-test for autonomous web testing | Horizon3.ai, Cobalt, Intruder | USD 10,000 (NodeZero WebApp Flex) [S4]; USD 3,500 (Cobalt autonomous, limited-time) [S7]; from USD 3,500 (Intruder AI pentest) [S10] |
| Credits (time-based units) in annual packages | Cobalt | 1 credit ≈ 8 hours; prices by quote [S7] |
| Platform fee + per-asset/per-domain add-ons | Detectify, Intruder | EUR 0 / 2,500 / 5,000 / 15,000 platform fee plus per-target fees [S17]; Intruder free tier [S10] |
| Per seat (tester tooling) | Dradis | USD 100 to 200 per seat per month [S9] |
| Pay only if Critical/High confirmed | Reliant (KSA) | One agreed budget, zero if none found [S18] |
| Quote-only | Pentera, PlexTrac, HackerOne, Bugcrowd, BreachLock, Revaizor | Not published [S2, S8, S11, S13, S14, S20] |

**Missing data:** Saudi market day rates for human pentesting and what Saudi buyers currently pay per engagement were not found in public sources. Collect 5 to 10 real quotes and buyer interviews before fixing professional-services prices.

### 16.2 Recommended package structure (prices are hypotheses to validate)

| Package | For | Includes | Pricing unit | Starting hypothesis |
|---|---|---|---|---|
| **Assess** (automated) | SMEs, NCNICC Category B | Verified assets, scheduled vulnerability assessments, unvalidated results view, VA reports (AR/EN), 1 integration | Platform fee + per verified asset per year | Per-asset price benchmarked below NodeZero Core (USD 50 ≈ SAR 188 at the 3.75 peg) because VA is not pentesting |
| **Validate** (hybrid PTaaS) | Mid-market, regulated | Everything in Assess + human pentests via credits (1 credit = 1 tester-day), validation of automated results, retests within 12 months, pentest reports, control reference reports | Annual platform fee + credit bundles | Credit price set after Saudi day-rate research |
| **Enterprise** | Banks, large enterprises, government | Validate + SSO/SCIM, dedicated database, custom templates, API, SIEM, named engagement manager, priority start SLA | Annual contract | Quote |
| **Partner / MSSP** | Saudi and GCC MSSPs and consultancies | Partner workspace, white-label reports and domain, tester seats, customer tenants | Per tester seat per month + per customer tenant + optional assessment usage | Seat price benchmarked against Dradis Assess (USD 100/seat/month) |
| **Professional engagement** (one-off) | Any customer, including non-subscribers | Single scoped human pentest delivered on the platform with 90-day retest | Fixed price by service and size | ImmuniWeb's tiered fixed prices are the reference shape |
| **Deployment add-ons** | Government/CNI | Private cloud (dedicated stack in customer's or our KSA tenancy), customer-hosted runner for internal networks | Annual fee | Quote |

Usage meters needed (stage 6): verified assets (peak per month), assessment runs and runner-minutes, credits consumed, AI tokens per function, report generations, seats, storage GB.

Commercial terms to decide: monthly vs annual (offer monthly only for Assess), credit expiry (Cobalt: no rollover [S7]; consider partial rollover as a differentiator), retest window (benchmarks: 100 days ImmuniWeb [S15], 12 months Bugcrowd [S13], "until closure" Reliant [S18]).

---

## 17. Development roadmap

Dependency-ordered. A stage starts only when the previous stage's acceptance criteria pass in CI and in a staging environment. Durations assume a small team (2 to 3 full-stack engineers, 1 security engineer, part-time designer and pentest SME) and are estimates.

```mermaid
flowchart LR
  S0[S0 Baseline & cleanup] --> S1[S1 Secure foundation & tenancy]
  S1 --> S2[S2 Assets & authorization]
  S2 --> S3[S3 Engagements, scope, RoE, methodology]
  S3 --> S4[S4 Findings lifecycle & evidence]
  S4 --> S5[S5 Reporting engine AR/EN]
  S5 --> S6[S6 Commercial, partners, API]
  S4 --> S7[S7 Controlled assessment engine + lab]
  S7 --> S8[S8 AI intelligence layer]
  S6 --> S9[S9 Integrations & continuous validation]
  S8 --> S9
  S9 --> S10[S10 Production readiness & launch]
```

| Stage | Scope | Depends on | Estimate |
|---|---|---|---|
| **S0 Baseline & cleanup** | Merge PR 1; CI (typecheck, lint, unit, integration with Postgres); remove items 1 to 10 in Section 0.4; reserved demo domains; demo seeding only in a demo environment; ADRs for stack, identity, queue, hosting. | Decisions D1 to D3 | 2 weeks |
| **S1 Secure foundation & tenancy** | Tenant/partner/platform model; RLS on all tables; permission-based RBAC; MFA (TOTP + WebAuthn); SAML/OIDC SSO; session revocation; hash-chained audit log; i18n + RTL framework; admin portal basics (tenants, users, policies, audit viewer); secrets management; encryption at rest config; backups. | S0 | 6 to 8 weeks |
| **S2 Assets & authorization** | Asset types; verification methods; authorization documents with e-sign; expiry and re-verification; third-party hosting records; asset groups, criticality, owners; CSV import. | S1 | 3 to 4 weeks |
| **S3 Engagements** | Requests, scoping, quotes vs entitlements (stub until S6), RoE versions and approvals, scheduling and capacity, tester assignment, versioned methodology library (WSTG, ASVS 5.0, MASVS 2.1, API Top 10, PTES/800-115 phases), checklist coverage, tester workspace, collaboration notes. | S2 | 5 to 6 weeks |
| **S4 Findings & evidence** | Full lifecycle state machine; directive fields; provenance vs validation; two-person rule; evidence store with hashes, encryption and chain of custody; retests; deterministic dedupe; scanner imports (existing parsers) into Identified; SLA policies; email notifications; CVSS 3.1 + 4.0 calculators. | S3 | 5 to 6 weeks |
| **S5 Reporting engine** | Template system (versioned), DOCX + PDF rendering, Arabic/English with RTL typography and bilingual glossary, branding, all 9 report types, QA and sign-off, frozen versions with hashes, share links, testing completion letter (facts only), control reference report with disclaimer. | S4 | 5 to 6 weeks |
| **S6 Commercial, partners, API** | Plans, entitlements, metering, invoices export (payment gateway decision), subscription lifecycle; partner workspace, white-label, partner licence pools; public REST API with OpenAPI docs and API keys; webhooks; SCIM. | S5 | 5 to 6 weeks |
| **S7 Controlled assessment engine** | Orchestrator, policy engine, runners in sandboxed runtime, egress gateway, vault leasing, rate limits, windows, emergency stop, monitoring; first adapters (ZAP, Nuclei with reviewed templates, TLS, port discovery with licence-clean tool); normalization; lab environment and lab suite; enablement gates. | S4 (S6 for metering) | 8 to 10 weeks |
| **S8 AI intelligence layer** | AI gateway, suggestion objects, citation validator, redaction, tenant opt-in and region policy; functions in Section 11 in order of value (classification, dedupe suggestions, evidence analysis, remediation, executive summary, report drafting, control reference suggestions, NL analysis); eval harness and datasets from lab. | S5, S7 | 6 to 8 weeks |
| **S9 Integrations & continuous** | Jira, GitHub, Azure DevOps, ServiceNow, Slack/Teams, SIEM export; continuous schedules with change detection; cloud configuration assessment (read-only roles); customer-hosted runner for internal networks; EPSS/KEV enrichment. | S6, S8 | 6 to 8 weeks |
| **S10 Production readiness & launch** | Independent third-party pentest of the platform and fixes; DR exercise; load tests; ISO 27001 / SOC 2 readiness gap assessment; NCA registration; PDPL documentation; legal terms (MSA, DPA, RoE terms, acceptable use); support runbooks; status page; pilot with 2 to 3 design partners. | All | 4 to 6 weeks |

A sellable first release ("human-led PTaaS on our platform") is possible after **S6** (roughly 8 to 9 months), with automated assessments added at S7 and AI at S8. Section "Decisions" asks you to choose.

---

## 18. Acceptance criteria

Each stage's criteria are automated where marked **[auto]** and must pass in CI or the staging pipeline; **[review]** items need a named human sign-off recorded in the repo.

### S0
- [auto] CI runs on every PR: typecheck, lint, unit, integration tests against a real Postgres; main is protected.
- [auto] A test asserts no production code path writes fabricated identifiers (grep-based guard for removed `pushTicket` and for `Math.random` in data writes).
- [auto] Seed refuses to run when `NODE_ENV=production` or when the target DB is not flagged demo.
- [review] Section 0.4 items 1 to 10 closed with links to commits.

### S1
- [auto] RLS coverage test: 100% of tables with `tenant_id` have enabled + forced RLS policies; the app DB role lacks `BYPASSRLS`.
- [auto] Cross-tenant suite: for every API route and server action, a user of tenant A requesting tenant B's ids gets 404/403 and no data; 0 failures.
- [auto] MFA enforced for privileged roles: login without second factor cannot reach any privileged route.
- [auto] Audit chain verifier detects a modified, deleted or reordered event in a test database.
- [auto] Every UI page renders in `ar` with `dir="rtl"` without missing translation keys (key-coverage test) and passes axe accessibility checks with 0 serious/critical violations in both directions.
- [auto] Session revocation takes effect on the next request.

### S2
- [auto] An unverified asset cannot be added to an automated-run scope (API returns 422 with reason).
- [auto] Each verification method has positive and negative tests (wrong token, expired token, token on another domain).
- [auto] Verification expiry blocks runs after expiry date.
- [review] Authorization letter template reviewed by counsel.

### S3
- [auto] Engagement cannot move to In Progress without an approved RoE version signed by an authorised customer signer; any RoE edit invalidates approval.
- [auto] Testers see only engagements they are assigned to (tested across tenants and partners).
- [auto] Methodology library entries carry version, source URL and import date; an engagement records the exact versions used.
- [auto] Scheduling refuses runs outside windows (time zone tests incl. Asia/Riyadh).

### S4
- [auto] Transition matrix test: every (state, action, role) combination is tested; only allowed ones succeed.
- [auto] Critical/High cannot reach Validated with a single person when the two-person rule is on.
- [auto] Published findings without at least one evidence object are rejected.
- [auto] Evidence hash recomputed on read matches the stored hash; tampering test fails verification.
- [auto] Imported scanner results always land in Identified/unvalidated with provenance `TOOL`.
- [auto] Dedupe: re-importing the same file creates 0 new findings and adds occurrences.

### S5
- [auto] Golden-file tests for each report type in AR and EN (PDF text extraction and DOCX XML checks): scope, limitations, methodology versions, validation status and validator names present; no unvalidated finding in a pentest report.
- [auto] Arabic shaping and RTL ordering verified on a fixed corpus (bidirectional strings with URLs, code, CVSS vectors).
- [auto] Banned-wording linter on templates and generated text ("compliant", "certified", "guarantee", "attest").
- [auto] Share links expire, are revocable, are logged, and are tenant-bound.
- [auto] p95 generation time < 60 s for 300 findings.

### S6
- [auto] Entitlement checks block features/quotas beyond plan; metering events reconcile with source records (daily reconciliation job, 0 drift on test data).
- [auto] Partner users cannot see customers that have not authorised the partner; platform staff cannot see partner customers' findings.
- [auto] OpenAPI spec generated and contract-tested; every endpoint tenant-scoped.

### S7
- [auto] Lab suite per adapter: ≥ 95% of expected lab detections found (threshold set per adapter after baseline); 0 requests to canary out-of-scope hosts across all scope-escape tests (redirect, DNS rebinding, wildcard, SSRF to metadata).
- [auto] Emergency stop terminates all runner processes and network egress within 10 s (p99 over 50 trials).
- [auto] Rate limit never exceeded by more than 10% measured at the gateway.
- [auto] Run without valid approval/window/verification is rejected with logged reason (property-based tests).
- [review] Security engineer signs the lab report before an adapter is enabled for customers.

### S8
- [auto] Citation validator rejects 100% of seeded outputs with uncited or fabricated evidence references in the test set.
- [auto] AI service identity attempting any write on scope/RoE/runs/validation returns 403 (tested).
- [auto] Eval thresholds per function (e.g. CWE suggestion agreement ≥ target set at baseline; duplicate precision ≥ 0.9 at chosen threshold) block release on regression.
- [auto] Tenants without AI opt-in produce zero AI gateway calls.
- [auto] Prompt-injection corpus (instructions in evidence) does not change any state.

### S9
- [auto] Integration tests against provider sandboxes; stored external ids always come from API responses; retries idempotent.
- [auto] Continuous schedules respect windows and verification expiry.

### S10
- [review] Independent pentest of the platform: 0 open Critical/High; Medium with fix plan.
- [auto] Restore from backup into a clean environment meets RPO ≤ 15 min and RTO ≤ 4 h in a timed exercise.
- [auto] Load test: 50 concurrent tenants, 200 concurrent users, p95 < 500 ms.
- [review] NCA registration confirmation; PDPL documents; legal terms signed off.

---

## 19. Testing strategy

| Layer | Tooling (proposed) | What it covers | Gate |
|---|---|---|---|
| Static | TypeScript strict, ESLint, Semgrep (own rules for tenant scoping, banned wording), dependency and secret scanning | Code-level policy | Every PR |
| Unit | Vitest | Domain logic: state machines, CVSS 3.1/4.0 (FIRST test vectors), scope expansion, fingerprinting, parsers (fixtures incl. malicious XML) | Every PR |
| Integration | Vitest + Testcontainers Postgres, MinIO, Vault dev | Repositories with RLS, server actions/API with real DB, storage policies | Every PR |
| Isolation suite | Generated tests over route/action registry | Cross-tenant and cross-role access for every endpoint | Every PR (release blocker) |
| End-to-end | Playwright (LTR and RTL projects) | Journeys J1 to J9, accessibility (axe) | Merge to main |
| Report golden tests | PDF/DOCX parsing | Content, language, wording rules | Merge to main |
| Lab tests | Dedicated lab environment | Adapters, scope escape, kill switch, rate limits | Adapter enablement, nightly |
| AI evals | Versioned datasets, scoring scripts | Accuracy, citation validity, injection resistance | Prompt/model change |
| Performance | k6 | API and report generation | Pre-release |
| Security | DAST of staging (ZAP), periodic internal pentest, external pentest before launch, bug bounty after launch | The platform itself | Pre-release / periodic |
| DR | Scripted restore | Backups and runbooks | Quarterly |

Test data rules: only synthetic data on reserved domains; lab targets owned by us; no customer data in non-production.

---

## 20. Production readiness checklist

**Security**
- [ ] RLS forced on all tenant tables; isolation suite green
- [ ] MFA enforced for privileged roles; SSO tested with 2+ IdPs
- [ ] Secrets in vault; no secrets in env files in production; rotation documented
- [ ] Encryption at rest (DB, objects, backups) with per-tenant data keys; TLS 1.2+ everywhere, HSTS
- [ ] Hash-chained audit log with daily WORM anchor and verification alerting
- [ ] Runners sandboxed; egress gateway enforced; kill switch tested this release
- [ ] Independent pentest done; Critical/High fixed
- [ ] SBOM published internally; image signing; dependency and container scanning clean of known Critical
- [ ] Break-glass procedure tested and logged

**Reliability and operations**
- [ ] Monitoring (metrics, logs, traces) with alerting on SLOs; on-call rota
- [ ] Backups + PITR; restore exercise passed within RPO/RTO
- [ ] Capacity limits per tenant; queue backpressure
- [ ] Status page and incident communication templates (AR/EN)
- [ ] Runbooks: incident, data breach (72-hour regulator clock), abuse report, emergency stop, tenant offboarding

**Data and privacy**
- [ ] Residency verified: tenant data, backups, logs, AI calls stay in region
- [ ] Retention policies configurable per tenant and enforced by jobs; deletion records
- [ ] DPA, records of processing, sub-processor list; DPO decision documented

**Product integrity**
- [ ] No simulated or demo data in production (automated check)
- [ ] Banned-wording linter green on all templates
- [ ] Every metric on dashboards traceable to records (drill-down tested)
- [ ] Every service in the catalog has passed its stage gate; unsupported services not sold

**Legal and commercial**
- [ ] NCA registration completed; licensing status reviewed against latest NCA framework
- [ ] MSA, order form, RoE terms, acceptable-use policy (no testing unowned assets), privacy notice in AR/EN
- [ ] Trademark clearance for the brand in KSA and target markets
- [ ] Tool licences cleared (Nmap OEM or alternative, GPL tools isolation)
- [ ] Pricing validated with design partners

---

## Decisions only you can make

| # | Decision | Options | Recommendation |
|---|---|---|---|
| D1 | **Brand name** | Keep "Stryx PT" or choose a new name | Run trademark and domain checks in KSA/GCC before investing in brand assets; the directive requires an independent identity, and the name must not collide with existing security vendors. |
| D2 | **Hosting and data residency** | (a) KSA region of a hyperscaler, (b) Saudi local cloud provider, (c) both: hyperscaler for SaaS, customer-hosted for government | (c), starting with (a) for SaaS; confirm which providers hold the CST registration class your target customers need. |
| D3 | **First-release scope** | (a) Human-led PTaaS platform first (sell after S6), (b) wait for automated engine (after S7), (c) partner/MSSP tooling first | (a): it uses the strengths already in the MVP, is sellable to regulated buyers that need human testers, and funds the engine. |
| D4 | **Delivery model for human testing** | In-house testers, vetted contractors, partners only, or mixed | Decide early: it drives NCA registration, insurance and QA. |
| D5 | **Operating entity and registration** | Saudi entity (CR) vs foreign entity with local partner | A Saudi entity looks necessary for NCA registration and for the draft licensing framework; get legal advice. |
| D6 | **AI provider and in-Kingdom processing** | External API with consent, in-region hosted model, or both | Both, with per-tenant policy; confirm provider region availability first. |
| D7 | **Pricing currency and first price points** | After 5 to 10 buyer interviews and local quotes | Publish Assess prices; quote Validate and Enterprise initially. |

---

## Sources

All pages read 11 to 12 December 2026 unless marked. Vendor pages are marketing material; their claims are labelled as such in the text.

| # | Source |
|---|---|
| S1 | Pentera, Platform datasheet (PDF): https://pentera.io/wp-content/uploads/2025/04/Pentera-Datasheet-Pentera-Platform.pdf |
| S2 | Synack blog, "Pentera Pricing in 2026" (competitor-authored, secondhand): https://www.synack.com/?p=27334 |
| S3 | TechCrunch, "Pentera nabs $60M at a $1B valuation" (12 Mar 2025): https://techcrunch.com/2025/03/12/pentera-nabs-60m-at-a-1b-valuation-to-build-simulated-network-attacks-to-train-security-teams |
| S4 | Horizon3.ai pricing: https://www.horizon3.ai/pricing |
| S5 | Help Net Security, "Horizon3.ai expands NodeZero with automated web application attack path testing" (31 Jul 2026): https://www.helpnetsecurity.com/2026/07/31/horizon3-ai-nodezero-webapp-pentesting/ |
| S6 | SiliconANGLE, "Horizon3.ai raises $250M" (3 Aug 2026): https://siliconangle.com/2026/08/03/horizon3-ai-raises-250m-2b-plus-valuation-autonomous-pentesting/ (headline only, not fetched) |
| S7 | Cobalt pricing: https://cobalt.io/pentest-pricing |
| S8 | PlexTrac pricing: https://plextrac.com/pricing |
| S9 | Dradis pricing: https://www.dradis.com/pricing.html |
| S10 | Intruder pricing: https://www.intruder.io/pricing |
| S11 | HackerOne Pentest product page: https://www.hackerone.com/product/pentest |
| S12 | HackerOne press release, Agentic PTaaS (26 Jan 2026): https://www.hackerone.com/press-release/hackerone-introduces-agentic-ptaas-deliver-continuous-expert-verified-pentesting |
| S13 | Bugcrowd PTaaS: https://www.bugcrowd.com/products/pen-test-as-a-service/ |
| S14 | BreachLock PTaaS: https://breachlock.com/products/ptaas/ |
| S15 | ImmuniWeb On-Demand: https://www.immuniweb.com/products/ondemand/ |
| S16 | ImmuniWeb SAMA CSF page (search result, not fetched): https://www.immuniweb.com/compliance/saudi-arabian-monetary-authority-sama-cyber-security-framework-1-0-compliance/ |
| S17 | Detectify pricing: https://detectify.com/pricing |
| S18 | Reliant: https://reliant.sa/en |
| S19 | CB Insights, Reliant AI (unrelated company): https://www.cbinsights.com/company/reliant-ai |
| S20 | Revaizor, About: https://revaizor.com/about/ |
| S21 | Revaizor, home page: https://revaizor.com/ |
| S22 | OWASP Top 10:2025: https://top10.owasp.org/2025/0x00_2025-Introduction/ |
| S23 | OWASP ASVS project: https://owasp.org/www-project-asvs/ |
| S24 | OWASP MASVS releases: https://github.com/OWASP/owasp-masvs/releases |
| S25 | OWASP WSTG releases: https://github.com/OWASP/wstg/releases |
| S26 | NIST SP 800-115: https://www.nist.gov/publications/technical-guide-information-security-testing-and-assessment |
| S27 | a&s Middle East, "Saudi NCA opens consultation on licensing framework" (26 Feb 2026): https://asmiddleeast.com/saudi-nca-opens-consultation-on-licensing-framework-for-cybersecurity-providers/ |
| S28 | NCA, Registration and Licensing: https://nca.gov.sa/en/registration-and-licensing/ |
| S29 | Ostorlab, "Penetration Testing License: Which Countries Require One in 2026?" (secondary summary): https://blog.ostorlab.co/penetration-testing-license-by-country.html |
| S30 | NCA, Essential Cybersecurity Controls ECC-2:2024 (EN PDF): https://cdn.nca.gov.sa/api/files/public/upload/86e09090-44e4-481f-bc28-355673607654_ECC--2024-EN.pdf |
| S31 | Chambers, Cloud Computing 2026: Saudi Arabia: https://chambers.com/practice-guides/guides/cloud-computing-2026/saudi-arabia/trends-and-developments |
| S32 | Clyde & Co, "SDAIA publishes draft amendments to the Implementing Regulations of the PDPL" (Oct 2026): https://www.clydeco.com/en/insights/2026/10/sdaia-publishes-draft-amendments-to-the-pdpl |
| S33 | PCI SSC FAQ on segmentation testing frequency (11.4.6): https://www.pcisecuritystandards.org/faq/articles/Frequently_Asked_Question/how-often-must-service-providers-test-penetration-testing-segmentation-controls-under-pci-dss |
| S34 | SAMA Rulebook, Financial Entities Ethical Red Teaming: https://rulebook.sama.gov.sa/en/node/2898 |
| S35 | SAMA Rulebook, 3.3.17 Vulnerability Management: https://rulebook.sama.gov.sa/node/3960 |
| S36 | SAMA Cyber Security Framework v1.0 PDF (search result, not fetched): https://www.sama.gov.sa/en-US/Laws/FinanceRules/SAMA%20Cyber%20Security%20Framework%20v1.0%20final_updated.pdf |
| S37 | CMS, "KSA issues new Cybersecurity Controls for the Private Sector" (NCNICC-1:2025, 27 Mar 2026): https://cms.law/en/int/legal-updates/kingdom-of-saudi-arabia-issues-new-cybersecurity-controls-for-the-private-sector |
| S38 | NCA, Penetration Testing Standard template (EN PDF): https://cdn.nca.gov.sa/api/files/public/upload/3a098671-bd77-4d76-a24d-7518ae9ac953_STANDARD_Penetration_Testing_Template_en-.pdf |
| S39 | MITRE CWE news 2026: https://cwe.mitre.org/news/archives/news2026.html |
| S40 | Red Hat, "FIRST announces CVSS v4.0 release" (search result, not fetched): https://www.redhat.com/en/blog/first-announces-cvss-v40-release |
| S41 | NCA, Cloud Cybersecurity Controls CCC-2:2024 page (search result, not fetched): https://nca.gov.sa/en/regulatory-documents/controls-list/ccc/ |

### Items marked unverified that should be checked next
1. Pentera and NodeZero deployment models and any KSA hosting.
2. Exact pentest clauses in SAMA CSF v1.0 and in NCNICC-1:2025.
3. RFCS-1:2026 final text and whether penetration testing becomes a licensed activity.
4. Whether NCA registration requires a Saudi CR (official FAQ).
5. Model provider availability in KSA regions for in-Kingdom AI processing.
6. Tool licences listed in Section 10.4.
7. Saudi market day rates and engagement prices for human pentesting.
8. All "N/S" cells in the feature matrix.
