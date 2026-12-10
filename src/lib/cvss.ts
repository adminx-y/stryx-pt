// CVSS v3.1 base score calculator, per FIRST specification section 7.
import { severityFromScore, type Severity } from "./domain";

export type CvssMetrics = {
  AV: "N" | "A" | "L" | "P";
  AC: "L" | "H";
  PR: "N" | "L" | "H";
  UI: "N" | "R";
  S: "U" | "C";
  C: "H" | "L" | "N";
  I: "H" | "L" | "N";
  A: "H" | "L" | "N";
};

export const CVSS_DEFINITIONS: {
  key: keyof CvssMetrics;
  name: string;
  options: { value: string; label: string }[];
}[] = [
  { key: "AV", name: "Attack Vector", options: [{ value: "N", label: "Network" }, { value: "A", label: "Adjacent" }, { value: "L", label: "Local" }, { value: "P", label: "Physical" }] },
  { key: "AC", name: "Attack Complexity", options: [{ value: "L", label: "Low" }, { value: "H", label: "High" }] },
  { key: "PR", name: "Privileges Required", options: [{ value: "N", label: "None" }, { value: "L", label: "Low" }, { value: "H", label: "High" }] },
  { key: "UI", name: "User Interaction", options: [{ value: "N", label: "None" }, { value: "R", label: "Required" }] },
  { key: "S", name: "Scope", options: [{ value: "U", label: "Unchanged" }, { value: "C", label: "Changed" }] },
  { key: "C", name: "Confidentiality", options: [{ value: "H", label: "High" }, { value: "L", label: "Low" }, { value: "N", label: "None" }] },
  { key: "I", name: "Integrity", options: [{ value: "H", label: "High" }, { value: "L", label: "Low" }, { value: "N", label: "None" }] },
  { key: "A", name: "Availability", options: [{ value: "H", label: "High" }, { value: "L", label: "Low" }, { value: "N", label: "None" }] },
];

export const DEFAULT_METRICS: CvssMetrics = { AV: "N", AC: "L", PR: "N", UI: "N", S: "U", C: "H", I: "H", A: "H" };

const W = {
  AV: { N: 0.85, A: 0.62, L: 0.55, P: 0.2 },
  AC: { L: 0.77, H: 0.44 },
  UI: { N: 0.85, R: 0.62 },
  CIA: { H: 0.56, L: 0.22, N: 0 },
};

function roundUp(x: number) {
  const i = Math.round(x * 100000);
  if (i % 10000 === 0) return i / 100000;
  return (Math.floor(i / 10000) + 1) / 10;
}

export function computeCvss(m: CvssMetrics): { score: number; severity: Severity; impact: number; exploitability: number } {
  const pr = m.PR === "N" ? 0.85 : m.PR === "L" ? (m.S === "C" ? 0.68 : 0.62) : m.S === "C" ? 0.5 : 0.27;
  const iss = 1 - (1 - W.CIA[m.C]) * (1 - W.CIA[m.I]) * (1 - W.CIA[m.A]);
  const impact = m.S === "U" ? 6.42 * iss : 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15);
  const exploitability = 8.22 * W.AV[m.AV] * W.AC[m.AC] * pr * W.UI[m.UI];
  let score = 0;
  if (impact > 0) {
    score = m.S === "U" ? roundUp(Math.min(impact + exploitability, 10)) : roundUp(Math.min(1.08 * (impact + exploitability), 10));
  }
  return { score, severity: severityFromScore(score), impact: Math.max(0, Math.round(impact * 10) / 10), exploitability: Math.round(exploitability * 10) / 10 };
}

export function toVector(m: CvssMetrics) {
  return `CVSS:3.1/AV:${m.AV}/AC:${m.AC}/PR:${m.PR}/UI:${m.UI}/S:${m.S}/C:${m.C}/I:${m.I}/A:${m.A}`;
}

export function parseVector(v: string | null | undefined): CvssMetrics {
  const out = { ...DEFAULT_METRICS } as Record<string, string>;
  if (!v) return out as CvssMetrics;
  for (const part of v.replace(/^CVSS:3\.[01]\//, "").split("/")) {
    const [k, val] = part.split(":");
    const def = CVSS_DEFINITIONS.find((d) => d.key === k);
    if (def && def.options.some((o) => o.value === val)) out[k] = val;
  }
  return out as CvssMetrics;
}

export function scoreVector(v: string) {
  return computeCvss(parseVector(v));
}
