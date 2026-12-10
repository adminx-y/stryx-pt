import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { getCurrentOrg } from "@/lib/session";
import { PageHeader } from "@/components/page-header";
import { FindingsTable } from "@/components/findings/findings-table";

export default async function FindingsPage() {
  const org = await getCurrentOrg();
  const [findings, assets, engagements] = await Promise.all([
    prisma.finding.findMany({
      where: { organizationId: org.id },
      include: { asset: { select: { id: true, name: true } }, engagement: { select: { id: true, name: true, code: true } } },
      orderBy: [{ cvssScore: "desc" }],
    }),
    prisma.asset.findMany({ where: { organizationId: org.id }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.engagement.findMany({ where: { organizationId: org.id }, include: { assets: { select: { assetId: true } } }, orderBy: { startDate: "desc" } }),
  ]);
  return (
    <>
      <PageHeader eyebrow="Vulnerability management" title="Findings" description="Every validated issue, its remediation state and the controls it affects. Click a finding to score, remediate and retest." />
      <Suspense>
        <FindingsTable
          findings={findings.map((f) => ({
            id: f.id,
            ref: f.ref,
            title: f.title,
            severity: f.severity,
            status: f.status,
            cvssScore: f.cvssScore,
            cwe: f.cwe,
            owasp: f.owasp,
            complianceControls: f.complianceControls,
            source: f.source,
            ticketRef: f.ticketRef,
            updatedAt: f.updatedAt.toISOString(),
            asset: f.asset,
            engagement: f.engagement,
          }))}
          assets={assets}
          engagements={engagements.map((e) => ({ id: e.id, name: e.name, assetIds: e.assets.map((a) => a.assetId) }))}
        />
      </Suspense>
    </>
  );
}
