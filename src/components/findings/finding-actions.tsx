"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, GitBranch, Loader2, RotateCcw, Save, ShieldOff, Wrench, XCircle, ShieldCheck, Send, GitPullRequest, ClipboardCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useRole } from "@/components/providers";
import { addComment, pushTicket, saveDevNotes, transitionFinding, updateCvss, type TransitionKey } from "@/app/actions";
import { CvssCalculator } from "./cvss-calculator";
import { StatusBadge } from "@/components/badges";
import { STATUS_LABEL, type FindingStatus } from "@/lib/domain";
import { cn } from "@/lib/utils";

type Btn = { key: TransitionKey; label: string; icon: typeof CheckCircle2; variant: "default" | "success" | "outline" | "destructive"; primary?: boolean; needsNote?: boolean };

function actionsFor(role: string, status: string): Btn[] {
  if (role === "PENTESTER") {
    if (status === "TRIAGE") return [{ key: "validate", label: "Validate & publish to client", icon: ShieldCheck, variant: "default", primary: true }];
    if (status === "READY_FOR_RETEST")
      return [
        { key: "verifyFix", label: "Verify Fix & Close", icon: CheckCircle2, variant: "success", primary: true },
        { key: "failRetest", label: "Retest failed: reopen", icon: XCircle, variant: "outline", needsNote: true },
      ];
    if (status === "VERIFIED_FIXED" || status === "RISK_ACCEPTED") return [{ key: "reopen", label: "Reopen finding", icon: RotateCcw, variant: "outline", needsNote: true }];
    return [];
  }
  if (status === "OPEN")
    return [
      { key: "requestRetest", label: "Request Retest", icon: RotateCcw, variant: "default", primary: true },
      { key: "startRemediation", label: "Start remediation", icon: Wrench, variant: "outline" },
      { key: "acceptRisk", label: "Accept risk", icon: ShieldOff, variant: "outline", needsNote: true },
    ];
  if (status === "IN_REMEDIATION")
    return [
      { key: "requestRetest", label: "Request Retest", icon: RotateCcw, variant: "default", primary: true },
      { key: "acceptRisk", label: "Accept risk", icon: ShieldOff, variant: "outline", needsNote: true },
    ];
  if (status === "VERIFIED_FIXED" || status === "RISK_ACCEPTED") return [{ key: "reopen", label: "Reopen finding", icon: RotateCcw, variant: "outline", needsNote: true }];
  return [];
}

const WAITING: Record<string, Record<string, string>> = {
  PENTESTER: {
    OPEN: "Waiting for the client to remediate.",
    IN_REMEDIATION: "Client engineering is working on a fix.",
  },
  CLIENT: {
    TRIAGE: "The red team is validating this scanner result.",
    READY_FOR_RETEST: "Retest requested. The red team will verify the fix.",
  },
};

const FLOW: FindingStatus[] = ["TRIAGE", "OPEN", "IN_REMEDIATION", "READY_FOR_RETEST", "VERIFIED_FIXED"];

export function WorkflowPanel({ findingId, status, ticketRef }: { findingId: string; status: string; ticketRef: string | null }) {
  const { role } = useRole();
  const router = useRouter();
  const [note, setNote] = React.useState("");
  const [pending, start] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const [flash, setFlash] = React.useState<string | null>(null);
  const btns = actionsFor(role, status);
  const idx = FLOW.indexOf(status as FindingStatus);

  const run = (b: Btn) =>
    start(async () => {
      setError(null);
      if (b.needsNote && !note.trim()) {
        setError("Please add a note explaining this decision.");
        return;
      }
      const res = await transitionFinding(findingId, b.key, note.trim());
      if (!res.ok) setError(res.error ?? "Action failed");
      else {
        setNote("");
        setFlash(`${b.label} ✓`);
        setTimeout(() => setFlash(null), 2500);
        router.refresh();
      }
    });

  const push = (sys: "JIRA" | "GITHUB") =>
    start(async () => {
      const r = await pushTicket(findingId, sys);
      setFlash(r.ok ? `Created ${r.ticketRef}` : r.error);
      setTimeout(() => setFlash(null), 2500);
      router.refresh();
    });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1">
        {FLOW.map((s, i) => (
          <div key={s} className="flex flex-1 flex-col items-center gap-1">
            <div
              className={cn(
                "h-1.5 w-full rounded-full",
                status === "RISK_ACCEPTED" ? "bg-zinc-500/40" : i <= idx ? (status === "VERIFIED_FIXED" ? "bg-emerald-500" : "bg-primary") : "bg-muted"
              )}
            />
            <span className={cn("hidden text-center text-[9.5px] leading-tight text-muted-foreground sm:block", i === idx && "font-semibold text-foreground")}>{STATUS_LABEL[s]}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Current status</span>
        <StatusBadge status={status} />
      </div>

      {btns.length > 0 ? (
        <>
          <Textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={role === "CLIENT" ? "Fix summary, release version or justification…" : "Retest evidence or validation note…"}
            className="text-sm"
          />
          <div className="flex flex-col gap-2">
            {btns.map((b) => (
              <Button key={b.key} variant={b.variant} size={b.primary ? "lg" : "default"} className={cn(b.primary && "h-11 text-[15px] font-semibold shadow-lg")} disabled={pending} onClick={() => run(b)}>
                {pending ? <Loader2 className="animate-spin" /> : <b.icon />} {b.label}
              </Button>
            ))}
          </div>
        </>
      ) : (
        <p className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">{WAITING[role]?.[status] ?? "No actions available for your role at this stage."}</p>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
      {flash && <p className="text-xs font-medium text-emerald-500">{flash}</p>}

      <div className="flex items-center justify-between border-t pt-3">
        <span className="text-xs text-muted-foreground">Ticket</span>
        {ticketRef ? (
          <span className="font-mono text-xs text-primary">{ticketRef}</span>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" disabled={pending}>
                <Send /> Push to Jira / GitHub
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => push("JIRA")}>
                <ClipboardCheck /> Create Jira issue (RPAY project)
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => push("GITHUB")}>
                <GitPullRequest /> Create GitHub issue
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}

export function CvssPanel({ findingId, vector }: { findingId: string; vector: string }) {
  const { role } = useRole();
  const router = useRouter();
  const [v, setV] = React.useState(vector);
  const [pending, start] = React.useTransition();
  React.useEffect(() => setV(vector), [vector]);
  const dirty = v !== vector;
  return (
    <div className="space-y-3">
      <CvssCalculator vector={v} onChange={setV} readOnly={role !== "PENTESTER"} />
      {role === "PENTESTER" ? (
        <Button
          variant="outline"
          className="w-full"
          disabled={!dirty || pending}
          onClick={() =>
            start(async () => {
              await updateCvss(findingId, v);
              router.refresh();
            })
          }
        >
          {pending ? <Loader2 className="animate-spin" /> : <Save />} {dirty ? "Save new score" : "Score saved"}
        </Button>
      ) : (
        <p className="text-center text-[11px] text-muted-foreground">Scoring is owned by the red team. Switch to Pentester view to adjust.</p>
      )}
    </div>
  );
}

export function DevNotesEditor({ findingId, initial }: { findingId: string; initial: string }) {
  const { role } = useRole();
  const router = useRouter();
  const [v, setV] = React.useState(initial);
  const [pending, start] = React.useTransition();
  React.useEffect(() => setV(initial), [initial]);
  if (role !== "CLIENT")
    return initial ? <p className="whitespace-pre-wrap text-sm leading-relaxed">{initial}</p> : <p className="text-sm text-muted-foreground">No developer notes yet. The client team adds fix details here.</p>;
  return (
    <div className="space-y-2">
      <Textarea rows={4} value={v} onChange={(e) => setV(e.target.value)} placeholder="What changed, which release, how it was tested…" />
      <div className="flex justify-end">
        <Button
          size="sm"
          variant="outline"
          disabled={pending || v === initial}
          onClick={() =>
            start(async () => {
              await saveDevNotes(findingId, v);
              router.refresh();
            })
          }
        >
          {pending ? <Loader2 className="animate-spin" /> : <GitBranch />} Save fix notes
        </Button>
      </div>
    </div>
  );
}

export function CommentBox({ findingId }: { findingId: string }) {
  const router = useRouter();
  const { role } = useRole();
  const [v, setV] = React.useState("");
  const [pending, start] = React.useTransition();
  return (
    <div className="flex gap-2">
      <Textarea rows={2} value={v} onChange={(e) => setV(e.target.value)} placeholder={role === "CLIENT" ? "Ask the red team a question…" : "Reply to the client's engineers…"} />
      <Button
        className="self-end"
        disabled={pending || !v.trim()}
        onClick={() =>
          start(async () => {
            await addComment(findingId, v);
            setV("");
            router.refresh();
          })
        }
      >
        {pending ? <Loader2 className="animate-spin" /> : <Send />}
      </Button>
    </div>
  );
}
