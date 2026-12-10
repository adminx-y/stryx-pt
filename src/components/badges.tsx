import { cn } from "@/lib/utils";
import { SEVERITY_LABEL, STATUS_LABEL, type FindingStatus, type Severity } from "@/lib/domain";

const sevClass: Record<Severity, string> = {
  CRITICAL: "bg-sev-critical/15 text-sev-critical border-sev-critical/30",
  HIGH: "bg-sev-high/15 text-sev-high border-sev-high/30",
  MEDIUM: "bg-sev-medium/15 text-sev-medium border-sev-medium/30",
  LOW: "bg-sev-low/15 text-sev-low border-sev-low/30",
  INFO: "bg-sev-info/15 text-sev-info border-sev-info/30",
};
const sevDot: Record<Severity, string> = {
  CRITICAL: "bg-sev-critical",
  HIGH: "bg-sev-high",
  MEDIUM: "bg-sev-medium",
  LOW: "bg-sev-low",
  INFO: "bg-sev-info",
};

export function SeverityBadge({ severity, score, className }: { severity: string; score?: number; className?: string }) {
  const s = (severity as Severity) in sevClass ? (severity as Severity) : "INFO";
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold leading-4", sevClass[s], className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", sevDot[s])} />
      {SEVERITY_LABEL[s]}
      {score !== undefined && <span className="font-mono font-medium opacity-80">{score.toFixed(1)}</span>}
    </span>
  );
}

const statusClass: Record<FindingStatus, string> = {
  TRIAGE: "bg-violet-500/12 text-violet-500 dark:text-violet-300 border-violet-500/30",
  OPEN: "bg-rose-500/12 text-rose-600 dark:text-rose-300 border-rose-500/30",
  IN_REMEDIATION: "bg-amber-500/12 text-amber-600 dark:text-amber-300 border-amber-500/30",
  READY_FOR_RETEST: "bg-sky-500/12 text-sky-600 dark:text-sky-300 border-sky-500/30",
  VERIFIED_FIXED: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 border-emerald-500/30",
  RISK_ACCEPTED: "bg-zinc-500/12 text-zinc-600 dark:text-zinc-300 border-zinc-500/30",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const s = (status as FindingStatus) in statusClass ? (status as FindingStatus) : "OPEN";
  return <span className={cn("inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4", statusClass[s], className)}>{STATUS_LABEL[s]}</span>;
}

export function EnvBadge({ env }: { env: string }) {
  return env === "PRODUCTION" ? (
    <span className="inline-flex items-center rounded border border-rose-500/30 bg-rose-500/10 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-rose-600 dark:text-rose-300">Prod</span>
  ) : (
    <span className="inline-flex items-center rounded border border-sky-500/30 bg-sky-500/10 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-300">Staging</span>
  );
}

export function CriticalityBadge({ level }: { level: string }) {
  return <SeverityBadge severity={level} />;
}
