"use client";
import * as React from "react";
import { Copy, Check } from "lucide-react";
import { CVSS_DEFINITIONS, computeCvss, parseVector, toVector, type CvssMetrics } from "@/lib/cvss";
import { SeverityBadge } from "@/components/badges";
import { SEVERITY_HEX } from "@/lib/domain";
import { cn } from "@/lib/utils";

export function CvssCalculator({
  vector,
  onChange,
  compact = false,
  readOnly = false,
}: {
  vector: string;
  onChange?: (vector: string) => void;
  compact?: boolean;
  readOnly?: boolean;
}) {
  const [m, setM] = React.useState<CvssMetrics>(() => parseVector(vector));
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => setM(parseVector(vector)), [vector]);
  const res = computeCvss(m);
  const v = toVector(m);

  const set = (k: keyof CvssMetrics, val: string) => {
    if (readOnly) return;
    const next = { ...m, [k]: val } as CvssMetrics;
    setM(next);
    onChange?.(toVector(next));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 rounded-lg border bg-muted/30 p-3">
        <div className="relative grid h-16 w-16 shrink-0 place-items-center">
          <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="hsl(var(--border))" strokeWidth="3" />
            <circle
              cx="18"
              cy="18"
              r="15.5"
              fill="none"
              stroke={SEVERITY_HEX[res.severity]}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={`${(res.score / 10) * 97.4} 97.4`}
              className="transition-all duration-300"
            />
          </svg>
          <span className="font-mono text-lg font-semibold tabular-nums">{res.score.toFixed(1)}</span>
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <SeverityBadge severity={res.severity} />
          <div className="text-[11px] text-muted-foreground">
            Impact <span className="font-mono text-foreground">{res.impact.toFixed(1)}</span> · Exploitability <span className="font-mono text-foreground">{res.exploitability.toFixed(1)}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(v);
              setCopied(true);
              setTimeout(() => setCopied(false), 1200);
            }}
            className="flex max-w-full items-center gap-1 truncate font-mono text-[10.5px] text-muted-foreground hover:text-foreground"
            title="Copy vector"
          >
            <span className="truncate">{v}</span>
            {copied ? <Check className="h-3 w-3 shrink-0 text-emerald-500" /> : <Copy className="h-3 w-3 shrink-0" />}
          </button>
        </div>
      </div>
      <div className={cn("grid gap-x-4 gap-y-2.5", compact ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1")}>
        {CVSS_DEFINITIONS.map((d) => (
          <div key={d.key}>
            <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{d.name}</span>
              <span className="font-mono">{d.key}</span>
            </div>
            <div className="flex gap-1">
              {d.options.map((o) => (
                <button
                  type="button"
                  key={o.value}
                  disabled={readOnly}
                  onClick={() => set(d.key, o.value)}
                  className={cn(
                    "flex-1 rounded-md border px-1.5 py-1 text-[11px] font-medium transition-colors disabled:cursor-default",
                    m[d.key] === o.value ? "border-primary/70 bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
