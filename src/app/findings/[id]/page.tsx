import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, ListChecks } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentOrg } from "@/lib/session";
import { getActivity } from "@/lib/queries";
import { SeverityBadge, StatusBadge, EnvBadge } from "@/components/badges";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CodeBlock } from "@/components/code-block";
import { ActivityFeed } from "@/components/activity-feed";
import { CommentBox, CvssPanel, DevNotesEditor, WorkflowPanel } from "@/components/findings/finding-actions";
import { formatDate, formatDateTime, splitList } from "@/lib/utils";
import { ASSET_TYPE_LABEL, type AssetType } from "@/lib/domain";
import { Button } from "@/components/ui/button";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

export default async function FindingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const org = await getCurrentOrg();
  // Scoped to the active workspace: a finding from another tenant is a plain 404.
  const f = await prisma.finding.findFirst({
    where: { id, organizationId: org.id },
    include: { asset: true, engagement: true, comments: { orderBy: { createdAt: "asc" } } },
  });
  if (!f) notFound();
  const timeline = await getActivity(f.organizationId, 50, f.id);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href="/findings">
            <ArrowLeft /> All findings
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href={`/engagements/${f.engagementId}/report`}>
            <FileText /> Engagement report
          </Link>
        </Button>
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs">{f.ref}</span>
          <SeverityBadge severity={f.severity} score={f.cvssScore} />
          <StatusBadge status={f.status} />
          {f.source !== "MANUAL" && <span className="rounded border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">via {f.source}</span>}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{f.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {f.asset.name} · {f.engagement.name} · reported by {f.reportedBy} on {formatDate(f.createdAt)}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-5">
          <Card>
            <CardContent className="space-y-6 p-6">
              <Section title="Executive summary">
                <p className="text-[15px] leading-relaxed">{f.executiveSummary}</p>
              </Section>
              <Section title="Technical description">
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{f.description}</p>
              </Section>
              <Section title="Business impact">
                <p className="rounded-md border-l-2 border-sev-high bg-sev-high/5 px-4 py-3 text-sm leading-relaxed">{f.businessImpact}</p>
              </Section>
              <Section title="Attack path / proof of concept">
                <CodeBlock code={f.poc} label="PoC · HTTP / shell" />
              </Section>
              <Section title="Remediation (code-level fix)">
                <CodeBlock code={f.remediation} label="Recommended fix" />
              </Section>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-primary" /> Remediation &amp; retest loop
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <Section title="Developer fix notes">
                <DevNotesEditor findingId={f.id} initial={f.devNotes} />
              </Section>
              <Section title={`Discussion (${f.comments.length})`}>
                <div className="space-y-3">
                  {f.comments.map((c) => (
                    <div key={c.id} className="flex gap-3">
                      <span
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[10px] font-semibold text-white ${c.role === "PENTESTER" ? "bg-gradient-to-br from-rose-500 to-orange-500" : "bg-gradient-to-br from-emerald-500 to-teal-600"}`}
                      >
                        {c.author
                          .split(" ")
                          .map((p) => p[0])
                          .join("")
                          .slice(0, 2)}
                      </span>
                      <div className="min-w-0 flex-1 rounded-lg border bg-muted/30 px-3 py-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium">
                            {c.author} <span className="font-normal text-muted-foreground">· {c.role === "PENTESTER" ? "Red Team" : "Client"}</span>
                          </span>
                          <span className="text-muted-foreground">{formatDateTime(c.createdAt)}</span>
                        </div>
                        <p className="mt-1 text-sm">{c.body}</p>
                      </div>
                    </div>
                  ))}
                  <CommentBox findingId={f.id} />
                </div>
              </Section>
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="border-primary/30">
            <CardHeader>
              <CardTitle>Workflow</CardTitle>
            </CardHeader>
            <CardContent>
              <WorkflowPanel findingId={f.id} status={f.status} ticketRef={f.ticketRef} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>CVSS v3.1 calculator</CardTitle>
            </CardHeader>
            <CardContent>
              <CvssPanel findingId={f.id} vector={f.cvssVector} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Classification</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Asset</dt>
                  <dd className="text-right">
                    {f.asset.name} <EnvBadge env={f.asset.environment} />
                    <div className="text-[11px] text-muted-foreground">{ASSET_TYPE_LABEL[f.asset.type as AssetType]}</div>
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">CWE</dt>
                  <dd className="font-mono text-xs">{f.cwe}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">OWASP</dt>
                  <dd className="text-right text-xs">{f.owasp}</dd>
                </div>
                <div>
                  <dt className="mb-1.5 text-muted-foreground">Compliance controls</dt>
                  <dd className="flex flex-wrap gap-1">
                    {splitList(f.complianceControls).map((c) => (
                      <Link key={c} href={`/findings?control=${encodeURIComponent(c)}`} className="rounded border px-1.5 py-0.5 font-mono text-[10.5px] hover:border-primary hover:text-primary">
                        {c}
                      </Link>
                    ))}
                    {!f.complianceControls && <span className="text-xs text-muted-foreground">Not mapped yet</span>}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Audit timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityFeed items={timeline} compact />
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
