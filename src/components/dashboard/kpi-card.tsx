import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export function KpiCard({
  label,
  value,
  unit,
  hint,
  icon: Icon,
  tone = "default",
  children,
}: {
  label: string;
  value: string | number;
  unit?: string;
  hint?: React.ReactNode;
  icon: LucideIcon;
  tone?: "default" | "danger" | "warn" | "ok" | "info";
  children?: React.ReactNode;
}) {
  const toneCls = {
    default: "text-primary bg-primary/10",
    danger: "text-sev-critical bg-sev-critical/10",
    warn: "text-sev-medium bg-sev-medium/10",
    ok: "text-emerald-500 bg-emerald-500/10",
    info: "text-sky-500 bg-sky-500/10",
  }[tone];
  return (
    <div className="relative overflow-hidden rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span className={cn("grid h-7 w-7 place-items-center rounded-md", toneCls)}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="text-3xl font-semibold tabular-nums tracking-tight">{value}</span>
        {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
      </div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
      {children}
    </div>
  );
}
