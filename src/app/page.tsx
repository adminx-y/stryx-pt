import Link from "next/link";
import { Activity, AlertOctagon, ArrowRight, ClipboardCheck, RotateCcw, Timer, Crosshair } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentOrg, getRole } from "@/lib/session";
import { computeMetrics } from "@/lib/metrics";
import { getActivity } from "@/lib/queries";
import { PageHeader } from "@/components/page-header";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SeverityDistributionChart, TopCategoriesChart } from "@/components/dashboard/charts";
import { ActivityFeed } from "@/components/activity-feed";
import { SeverityBadge, StatusBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { COMPLIANCE_LABEL, DEMO_USERS, ENGAGEMENT_STATUS_LABEL, OPEN_STATUSES } from "@/lib/domain";
import { formatDate, splitList } from "@/lib/utils";

export default async function DashboardPage() {
  const [org, role] = await Promise.all([getCurrentOrg(), getRole()]);
  const [findings, engagements, activity] = await Promise.all([
    prisma.finding.findMany({ where: { organizationId: org.id }, include: { asset: { select: { name: true } } }, orderBy: { cvssScore: "desc" } }),
    prisma.engagement.findMany({ where: { organizationId: org.id }, include: { findings: { select: { status: true, severity: true } }, _count: { select: { assets: true } } }, orderBy: { startDate: "desc" } }),
    getActivity(org.id, 10),
  ]);
  const m = computeMetrics(findings);
  const active = engagements.filter((e) => ["SCHEDULED", "IN_PROGRESS", "REPORTING"].includes(e.status));
  const priority = findings.filter((f) => (OPEN_STATUSES as string[]).includes(f.status) && ["CRITICAL", "HIGH"].includes(f.severity)).slice(0, 5);
  const firstName = DEMO_USERS[role].name.split(" ")[0];
  const hour = (new Date().getUTCHours() + 3) % 24; // Asia/Riyadh
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={role === "PENTESTER" ? "Operations dashboard" : "Executive dashboard"}
        title={`${greeting}, ${firstName}`}
        description={
          role === "PENTESTER"
            ? `${m.triage} scanner result${m.triage === 1 ? "" : "s"} awaiting validation and ${m.retestQueue} fix${m.retestQueue === 1 ? " is" : "es are"} waiting for your retest across ${org.name}.`
            : `${org.name} has ${m.openCritHigh} open critical/high findings. ${m.retestQueue} fixes are with the red team for verification.`
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/findings">View findings</Link>
            </Button>
            <Button asChild>
              <Link href="/assets?scope=new">
                <Crosshair /> New engagement
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <KpiCard label="Active engagements" value={active.length} icon={Activity} hint={`${engagements.length} total this year`} />
        <KpiCard label="Open critical / high" value={m.openCritHigh} icon={AlertOctagon} tone="danger" hint={<span>{m.openCritical} critical · {m.openCritHigh - m.openCritical} high</span>} />
        <KpiCard label="Mean time to remediate" value={m.mttrDays || "–"} unit={m.mttrDays ? "days" : undefined} icon={Timer} tone="info" hint="SLA: Critical 7d · High 14d" />
        <KpiCard label="Retest queue" value={m.retestQueue} icon={RotateCcw} tone="warn" hint="Ready for retest" />
        <KpiCard label="Compliance readiness" value={m.readiness} unit="%" icon={ClipboardCheck} tone="ok" hint={`${m.passingControls}/${m.totalControls} mapped controls clear`}>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400" style={{ width: `${m.readiness}%` }} />
          </div>
        </KpiCard>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle>Vulnerability severity distribution</CardTitle>
            <CardDescription>
              {m.totalValidated} validated findings · {m.openTotal} open · {m.closedTotal} fixed or accepted
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SeverityDistributionChart data={m.severityDist} height={250} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Top OWASP / CWE categories</CardTitle>
            <CardDescription>Most frequent weakness classes across all engagements</CardDescription>
          </CardHeader>
          <CardContent>
            <TopCategoriesChart data={m.topCategories} height={250} />
          </CardContent>
        </Card>
        </div>
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Live activity
            </CardTitle>
            <CardDescription>Validated findings, developer comments and retests</CardDescription>
          </CardHeader>
          <CardContent className="max-h-[640px] flex-1 overflow-y-auto">
            <ActivityFeed items={activity} compact />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Priority findings</CardTitle>
              <CardDescription>Open critical and high issues, sorted by CVSS</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/findings?severity=CRITICAL,HIGH">
                All <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-1">
            {priority.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No open critical or high findings. 🎉</p>}
            {priority.map((f) => (
              <Link key={f.id} href={`/findings/${f.id}`} className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-muted/50">
                <SeverityBadge severity={f.severity} score={f.cvssScore} className="w-[92px] justify-start" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{f.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    <span className="font-mono">{f.ref}</span> · {f.asset.name}
                  </span>
                </span>
                <StatusBadge status={f.status} />
              </Link>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Engagements</CardTitle>
              <CardDescription>Progress toward closure</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/engagements">
                All <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {engagements.map((e) => {
              const valid = e.findings.filter((f) => f.status !== "TRIAGE");
              const closed = valid.filter((f) => ["VERIFIED_FIXED", "RISK_ACCEPTED"].includes(f.status)).length;
              const pct = valid.length ? Math.round((closed / valid.length) * 100) : 0;
              return (
                <Link key={e.id} href={`/engagements/${e.id}/report`} className="block rounded-md border p-3 hover:bg-muted/40">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{e.name}</div>
                      <div className="text-xs text-muted-foreground">
                        <span className="font-mono">{e.code}</span> · {formatDate(e.startDate)} – {formatDate(e.endDate)} · {e._count.assets} assets
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium">{ENGAGEMENT_STATUS_LABEL[e.status]}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-24 text-right text-[11px] text-muted-foreground tabular-nums">
                      {closed}/{valid.length} closed
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {splitList(e.complianceTargets).map((c) => (
                      <span key={c} className="rounded border px-1.5 text-[10px] text-muted-foreground">
                        {COMPLIANCE_LABEL[c]}
                      </span>
                    ))}
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
