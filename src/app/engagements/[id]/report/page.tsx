import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentOrg } from "@/lib/session";
import { ReportView } from "@/components/report/report-view";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const org = await getCurrentOrg();
  const e = await prisma.engagement.findFirst({
    where: { id, organizationId: org.id },
    include: {
      organization: true,
      assets: { include: { asset: true } },
      findings: {
        include: { asset: { select: { name: true } }, retestLogs: { where: { action: { in: ["RETEST_PASSED", "RETEST_FAILED"] } }, orderBy: { createdAt: "desc" }, take: 1 } },
        orderBy: { cvssScore: "desc" },
      },
    },
  });
  if (!e) notFound();
  return (
    <ReportView
      data={{
        org: { name: e.organization.name, industry: e.organization.industry, region: e.organization.region },
        engagement: {
          id: e.id,
          code: e.code,
          name: e.name,
          status: e.status,
          testingApproach: e.testingApproach,
          methodologies: e.methodologies,
          complianceTargets: e.complianceTargets,
          rulesOfEngagement: e.rulesOfEngagement,
          startDate: e.startDate.toISOString(),
          endDate: e.endDate.toISOString(),
          leadTester: e.leadTester,
        },
        assets: e.assets.map(({ asset: a }) => ({ id: a.id, name: a.name, type: a.type, identifier: a.identifier, environment: a.environment, criticality: a.criticality })),
        findings: e.findings.map((f) => ({
          id: f.id,
          ref: f.ref,
          title: f.title,
          severity: f.severity,
          status: f.status,
          cvssScore: f.cvssScore,
          cvssVector: f.cvssVector,
          cwe: f.cwe,
          owasp: f.owasp,
          complianceControls: f.complianceControls,
          executiveSummary: f.executiveSummary,
          description: f.description,
          businessImpact: f.businessImpact,
          poc: f.poc,
          remediation: f.remediation,
          devNotes: f.devNotes,
          assetName: f.asset.name,
          fixedAt: f.fixedAt?.toISOString() ?? null,
          lastRetest: f.retestLogs[0] ? { actor: f.retestLogs[0].actor, at: f.retestLogs[0].createdAt.toISOString(), note: f.retestLogs[0].note } : null,
        })),
        generatedAt: new Date().toISOString(),
      }}
    />
  );
}
