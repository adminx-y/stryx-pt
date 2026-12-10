import Link from "next/link";
import { CalendarRange, Crosshair, FileText, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentOrg } from "@/lib/session";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SeverityBadge } from "@/components/badges";
import { APPROACH_LABEL, COMPLIANCE_LABEL, ENGAGEMENT_STATUS_LABEL, METHODOLOGY_LABEL, SEVERITIES } from "@/lib/domain";
import { formatDate, splitList } from "@/lib/utils";

const statusTone: Record<string, string> = {
  SCOPING: "bg-violet-500/15 text-violet-500 dark:text-violet-300",
  SCHEDULED: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
  IN_PROGRESS: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  REPORTING: "bg-indigo-500/15 text-indigo-500 dark:text-indigo-300",
  COMPLETED: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
};

export default async function EngagementsPage() {
  const org = await getCurrentOrg();
  const engagements = await prisma.engagement.findMany({
    where: { organizationId: org.id },
    include: { findings: { select: { severity: true, status: true } }, assets: { include: { asset: { select: { name: true } } } } },
    orderBy: { startDate: "desc" },
  });
  return (
    <>
      <PageHeader
        eyebrow="Engagements"
        title="Penetration test engagements"
        description="Scope, progress and audit-ready reporting for every test."
        actions={
          <Button asChild>
            <Link href="/assets?scope=new">
              <Crosshair /> New engagement
            </Link>
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-2">
        {engagements.map((e) => {
          const valid = e.findings.filter((f) => f.status !== "TRIAGE");
          const closed = valid.filter((f) => ["VERIFIED_FIXED", "RISK_ACCEPTED"].includes(f.status)).length;
          return (
            <Card key={e.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-xs text-muted-foreground">{e.code}</div>
                  <h2 className="mt-0.5 text-lg font-semibold">{e.name}</h2>
                </div>
                <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${statusTone[e.status]}`}>{ENGAGEMENT_STATUS_LABEL[e.status]}</span>
              </div>
              <div className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                <span className="flex items-center gap-2">
                  <CalendarRange className="h-4 w-4" /> {formatDate(e.startDate)} – {formatDate(e.endDate)}
                </span>
                <span className="flex items-center gap-2">
                  <Users className="h-4 w-4" /> Lead: {e.leadTester}
                </span>
              </div>
              <div className="mt-3 text-sm">
                <span className="text-muted-foreground">Approach:</span> {APPROACH_LABEL[e.testingApproach]} ·{" "}
                {splitList(e.methodologies)
                  .map((m) => METHODOLOGY_LABEL[m])
                  .join(", ")}
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {e.assets.map((a) => (
                  <span key={a.assetId} className="rounded bg-secondary px-1.5 py-0.5 text-[11px]">
                    {a.asset.name}
                  </span>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {splitList(e.complianceTargets).map((c) => (
                  <span key={c} className="rounded border border-primary/30 px-1.5 py-0.5 text-[11px] text-primary">
                    {COMPLIANCE_LABEL[c]}
                  </span>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {SEVERITIES.map((s) => {
                  const n = valid.filter((f) => f.severity === s).length;
                  return n ? (
                    <span key={s} className="flex items-center gap-1">
                      <SeverityBadge severity={s} />
                      <span className="font-mono text-xs text-muted-foreground">×{n}</span>
                    </span>
                  ) : null;
                })}
              </div>
              <div className="mt-4 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${valid.length ? (closed / valid.length) * 100 : 0}%` }} />
                </div>
                <span className="text-xs text-muted-foreground">
                  {closed}/{valid.length} closed
                </span>
              </div>
              <div className="mt-4 flex gap-2 border-t pt-4">
                <Button asChild size="sm">
                  <Link href={`/engagements/${e.id}/report`}>
                    <FileText /> Report &amp; attestation
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href={`/findings?engagement=${e.id}`}>View findings</Link>
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
