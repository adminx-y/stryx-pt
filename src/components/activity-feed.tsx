import Link from "next/link";
import { CheckCircle2, CircleDot, FileWarning, GitPullRequestArrow, MessageSquare, RotateCcw, ShieldAlert, ShieldCheck, Gauge, XCircle } from "lucide-react";
import { cn, timeAgo } from "@/lib/utils";
import { STATUS_LABEL, type FindingStatus } from "@/lib/domain";

export type FeedItem = {
  id: string;
  kind: "log" | "comment";
  action?: string;
  actor: string;
  role: string;
  note: string;
  toStatus?: string | null;
  createdAt: Date;
  finding: { id: string; ref: string; title: string; severity: string };
};

const ICONS: Record<string, { icon: typeof CircleDot; cls: string; verb: string }> = {
  CREATED: { icon: FileWarning, cls: "text-violet-400 bg-violet-500/10", verb: "reported" },
  VALIDATED: { icon: ShieldAlert, cls: "text-rose-400 bg-rose-500/10", verb: "validated" },
  STATUS_CHANGE: { icon: CircleDot, cls: "text-amber-400 bg-amber-500/10", verb: "updated" },
  RETEST_REQUESTED: { icon: RotateCcw, cls: "text-sky-400 bg-sky-500/10", verb: "requested a retest for" },
  RETEST_PASSED: { icon: CheckCircle2, cls: "text-emerald-400 bg-emerald-500/10", verb: "verified the fix for" },
  RETEST_FAILED: { icon: XCircle, cls: "text-rose-400 bg-rose-500/10", verb: "failed the retest for" },
  TICKET_PUSHED: { icon: GitPullRequestArrow, cls: "text-indigo-400 bg-indigo-500/10", verb: "pushed a ticket for" },
  RISK_ACCEPTED: { icon: ShieldCheck, cls: "text-zinc-400 bg-zinc-500/10", verb: "accepted the risk of" },
  CVSS_UPDATED: { icon: Gauge, cls: "text-orange-400 bg-orange-500/10", verb: "re-scored" },
  COMMENT: { icon: MessageSquare, cls: "text-teal-400 bg-teal-500/10", verb: "commented on" },
};

export function ActivityFeed({ items, compact = false }: { items: FeedItem[]; compact?: boolean }) {
  if (!items.length) return <p className="py-6 text-center text-sm text-muted-foreground">No activity yet.</p>;
  return (
    <ol className="relative space-y-4">
      {items.map((it, idx) => {
        const key = it.kind === "comment" ? "COMMENT" : it.action ?? "STATUS_CHANGE";
        const meta = ICONS[key] ?? ICONS.STATUS_CHANGE;
        const Icon = meta.icon;
        return (
          <li key={it.id} className="relative flex gap-3">
            {idx < items.length - 1 && <span className="absolute left-[13px] top-8 h-[calc(100%-12px)] w-px bg-border" />}
            <span className={cn("relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full", meta.cls)}>
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="leading-snug">
                <span className="font-medium">{it.actor}</span>{" "}
                <span className="text-muted-foreground">{meta.verb}</span>{" "}
                <Link href={`/findings/${it.finding.id}`} className="font-mono text-xs text-primary hover:underline">
                  {it.finding.ref}
                </Link>
                {!compact && <span className="text-muted-foreground"> · {it.finding.title}</span>}
                {it.toStatus && it.kind === "log" && key === "STATUS_CHANGE" && (
                  <span className="text-muted-foreground"> → {STATUS_LABEL[it.toStatus as FindingStatus]}</span>
                )}
              </p>
              {it.note && <p className={cn("mt-1 text-xs text-muted-foreground", it.kind === "comment" && "rounded-md border bg-muted/40 px-2.5 py-1.5 text-foreground/80")}>{it.note}</p>}
              <p className="mt-1 text-[11px] text-muted-foreground/70">{timeAgo(it.createdAt)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
