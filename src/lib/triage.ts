import { classify, GENERIC_CLASS } from "./ai/knowledge";
import type { ParsedIssue } from "./scanners";
import type { Severity } from "./domain";
import { scoreVector } from "./cvss";

const DEFAULT_VECTOR: Record<Severity, string> = {
  CRITICAL: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",
  HIGH: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N",
  MEDIUM: "CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:L/I:L/A:N",
  LOW: "CVSS:3.1/AV:N/AC:H/PR:N/UI:R/S:U/C:L/I:N/A:N",
  INFO: "CVSS:3.1/AV:N/AC:H/PR:N/UI:R/S:U/C:N/I:N/A:N",
};

export function toTriageItem(i: ParsedIssue) {
  const vc = classify(`${i.title}\n${i.description}`);
  const matched = vc !== GENERIC_CLASS;
  // Informational scanner noise keeps its INFO rating even if the class has a default vector.
  const vector = matched && i.severity !== "INFO" ? vc.vector : DEFAULT_VECTOR[i.severity];
  const { severity, score } = scoreVector(vector);
  return {
    title: i.title,
    severity,
    cvssScore: score,
    scannerSeverity: i.severity,
    cvssVector: vector,
    cwe: i.cwe ?? (matched ? vc.cwe : "CWE-NA"),
    owasp: matched ? vc.owasp : "Unclassified",
    description: i.description,
    poc: i.evidence,
    remediation: [i.remediation, matched ? vc.fix : ""].filter(Boolean).join("\n\n"),
    location: i.location,
    confidence: i.confidence,
  };
}
export type TriagePreview = ReturnType<typeof toTriageItem>;
