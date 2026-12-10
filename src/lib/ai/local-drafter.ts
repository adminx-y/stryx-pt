import { classify, extractContext } from "./knowledge";
import { parseScannerOutput } from "../scanners";
import { scoreVector } from "../cvss";

export type FindingDraft = {
  title: string;
  cvssVector: string;
  cvssScore: number;
  severity: string;
  cwe: string;
  owasp: string;
  complianceControls: string[];
  executiveSummary: string;
  description: string;
  businessImpact: string;
  poc: string;
  remediation: string;
  detectedSource: string;
};

/** Deterministic, offline drafter. Used when no LLM key is configured, or as a fallback. */
export function draftLocally(input: string): FindingDraft {
  const { scanner, issues } = parseScannerOutput(input);
  const rank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3, INFO: 4 } as const;
  const first = [...issues].sort((a, b) => rank[a.severity] - rank[b.severity])[0];
  const corpus = first ? `${first.title}\n${first.description}\n${first.evidence}\n${first.location}` : input;
  const vc = classify(corpus);
  const ctx = extractContext(first ? `${first.location}\n${first.description}\n${first.evidence}` : input);
  if (!ctx.endpoint && first?.location) {
    const path = first.location.match(/https?:\/\/[^/]+(\/[^\s?]*)/)?.[1];
    if (path && path !== "/") ctx.endpoint = path;
  }

  const httpBlock = input.match(/((?:GET|POST|PUT|PATCH|DELETE)\s+\S+\s+HTTP\/[\d.]+[\s\S]*?)(?:\n{3,}|$)/)?.[1]?.trim();
  const noteLines = input
    .split(/\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^(GET|POST|PUT|PATCH|DELETE|HTTP\/|Host:|Authorization:|Content-|Cookie:|Accept|User-Agent|X-|\{|\}|<)/i.test(l))
    .slice(0, 6);

  const steps = first
    ? [`Run ${scanner} against ${first.location}.`, `Confirm the issue manually: ${first.title}.`, "Capture request/response evidence and assess impact."]
    : noteLines.length
      ? noteLines.map((l) => l.replace(/^[-*\d.)\s]+/, ""))
      : ["Authenticate as a low-privileged user.", "Replay the request with the modified value.", "Observe the unauthorised response."];

  const poc = [
    httpBlock ?? first?.evidence ?? "",
    "",
    "# Reproduction steps",
    ...steps.map((s, i) => `${i + 1}. ${s}`),
  ]
    .join("\n")
    .trim();

  const { score, severity } = scoreVector(vc.vector);
  const description = [
    vc.summary(ctx),
    first?.description && first.description !== vc.summary(ctx) ? `\n\nScanner detail (${scanner}): ${first.description}` : "",
    !first && noteLines.length ? `\n\nTester observations:\n${noteLines.map((l) => "- " + l.replace(/^[-*\d.)\s]+/, "")).join("\n")}` : "",
    ctx.host ? `\n\nAffected host: ${ctx.host}.` : "",
  ].join("");

  return {
    title: first && vc.id === "generic" ? first.title : vc.title(ctx),
    cvssVector: vc.vector,
    cvssScore: score,
    severity,
    cwe: first?.cwe ?? vc.cwe,
    owasp: vc.owasp,
    complianceControls: vc.controls,
    executiveSummary: vc.summary(ctx).replace(/`/g, ""),
    description,
    businessImpact: vc.impact,
    poc,
    remediation: (first?.remediation ? first.remediation + "\n\n" : "") + vc.fix,
    detectedSource: scanner === "Unknown" ? "Pentester notes" : scanner,
  };
}
