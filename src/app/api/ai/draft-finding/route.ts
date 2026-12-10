import { NextResponse } from "next/server";
import { draftLocally, type FindingDraft } from "@/lib/ai/local-drafter";
import { scoreVector } from "@/lib/cvss";
import { getOptionalContext } from "@/lib/session";

const SYSTEM = `You are Stryx Copilot, a senior penetration tester writing findings for audit-ready reports (NCA ECC-2:2024, SAMA CSF, ISO 27001, PCI DSS).
Turn the pentester's rough notes or raw scanner output into ONE structured finding. Be precise and zero-fluff. Never invent evidence that is not in the input; keep PoC steps reproducible.
Respond with ONLY a JSON object with these keys:
title (string, specific: vuln class + location), cvssVector (CVSS:3.1 base vector string), cwe (e.g. "CWE-639"), owasp (OWASP Top 10 2021 / API Top 10 2023 / LLM Top 10 2025 id + name),
complianceControls (array of control ids like "NCA ECC 2-15-3", "SAMA CSF 3.3.6", "PCI DSS 6.2.4"), executiveSummary (2 sentences, non-technical),
description (technical root cause), businessImpact (concrete for a Saudi fintech), poc (HTTP request/commands followed by numbered steps), remediation (code-level fix with a short code snippet).`;

export async function POST(req: Request) {
  const ctx = await getOptionalContext();
  if (!ctx) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { input } = (await req.json().catch(() => ({}))) as { input?: unknown };
  if (typeof input !== "string") return NextResponse.json({ error: "Paste some notes or scanner output first." }, { status: 400 });
  if (!input || input.trim().length < 8) return NextResponse.json({ error: "Paste some notes or scanner output first." }, { status: 400 });

  const key = process.env.ANTHROPIC_API_KEY;
  if (key) {
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({
          model: process.env.STRYX_AI_MODEL || "claude-sonnet-5-5",
          max_tokens: 2000,
          system: SYSTEM,
          messages: [{ role: "user", content: input.slice(0, 40000) }],
        }),
      });
      if (!res.ok) throw new Error(`Anthropic API ${res.status}`);
      const data = (await res.json()) as { content: { type: string; text?: string }[] };
      const text = data.content.find((c) => c.type === "text")?.text ?? "";
      const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as Partial<FindingDraft>;
      const local = draftLocally(input);
      const vector = /^CVSS:3\.1\//.test(json.cvssVector ?? "") ? json.cvssVector! : local.cvssVector;
      const { score, severity } = scoreVector(vector);
      const draft: FindingDraft = { ...local, ...json, cvssVector: vector, cvssScore: score, severity, complianceControls: json.complianceControls ?? local.complianceControls };
      return NextResponse.json({ draft, engine: "claude" });
    } catch (e) {
      return NextResponse.json({ draft: draftLocally(input), engine: "local", warning: `LLM unavailable (${(e as Error).message}); used local drafter.` });
    }
  }
  return NextResponse.json({ draft: draftLocally(input), engine: "local" });
}
