import { CLOSED_STATUSES, OPEN_STATUSES, SEVERITIES, type FindingStatus, type Severity } from "./domain";
import { splitList } from "./utils";

type F = { severity: string; status: string; createdAt: Date; fixedAt: Date | null; owasp: string; cwe: string; complianceControls: string };

export function computeMetrics(findings: F[]) {
  const validated = findings.filter((f) => f.status !== "TRIAGE");
  const isOpen = (f: F) => OPEN_STATUSES.includes(f.status as FindingStatus);
  const openCritHigh = validated.filter((f) => isOpen(f) && (f.severity === "CRITICAL" || f.severity === "HIGH"));
  const fixed = validated.filter((f) => f.status === "VERIFIED_FIXED" && f.fixedAt);
  const mttrDays = fixed.length ? fixed.reduce((s, f) => s + (f.fixedAt!.getTime() - f.createdAt.getTime()) / 86400000, 0) / fixed.length : 0;
  const retestQueue = validated.filter((f) => f.status === "READY_FOR_RETEST").length;

  // Compliance readiness: share of mapped controls with no open Critical/High/Medium finding.
  const controls = new Map<string, boolean>();
  for (const f of validated) {
    for (const c of splitList(f.complianceControls)) {
      const blocking = isOpen(f) && ["CRITICAL", "HIGH", "MEDIUM"].includes(f.severity);
      controls.set(c, (controls.get(c) ?? true) && !blocking);
    }
  }
  const totalControls = controls.size;
  const passingControls = [...controls.values()].filter(Boolean).length;
  const readiness = totalControls ? Math.round((passingControls / totalControls) * 100) : 100;

  const severityDist = SEVERITIES.map((s: Severity) => ({
    severity: s,
    open: validated.filter((f) => f.severity === s && isOpen(f)).length,
    closed: validated.filter((f) => f.severity === s && CLOSED_STATUSES.includes(f.status as FindingStatus)).length,
  }));

  const catCounts = new Map<string, number>();
  for (const f of validated) {
    const key = f.owasp.split(" ")[0] + " · " + f.cwe;
    catCounts.set(key, (catCounts.get(key) ?? 0) + 1);
  }
  const owaspCounts = new Map<string, number>();
  for (const f of validated) owaspCounts.set(f.owasp, (owaspCounts.get(f.owasp) ?? 0) + 1);
  const topCategories = [...owaspCounts.entries()]
    .map(([name, count]) => ({ name, short: name.replace(/^(\w+:\d{4})\s/, "$1 "), cwe: validated.find((f) => f.owasp === name)?.cwe ?? "", count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    openCritHigh: openCritHigh.length,
    openCritical: openCritHigh.filter((f) => f.severity === "CRITICAL").length,
    mttrDays: Math.round(mttrDays * 10) / 10,
    retestQueue,
    readiness,
    passingControls,
    totalControls,
    severityDist,
    topCategories,
    totalValidated: validated.length,
    triage: findings.length - validated.length,
    openTotal: validated.filter(isOpen).length,
    closedTotal: validated.filter((f) => CLOSED_STATUSES.includes(f.status as FindingStatus)).length,
  };
}
