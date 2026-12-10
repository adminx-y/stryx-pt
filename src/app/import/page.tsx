import { prisma } from "@/lib/db";
import { getCurrentOrg } from "@/lib/session";
import { PageHeader } from "@/components/page-header";
import { ImportHub } from "@/components/import/import-hub";

export default async function ImportPage() {
  const org = await getCurrentOrg();
  const [engagements, assets, queue] = await Promise.all([
    prisma.engagement.findMany({ where: { organizationId: org.id }, include: { assets: { select: { assetId: true } } }, orderBy: { startDate: "desc" } }),
    prisma.asset.findMany({ where: { organizationId: org.id }, select: { id: true, name: true } }),
    prisma.finding.findMany({ where: { organizationId: org.id, status: "TRIAGE" }, include: { asset: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
  ]);
  return (
    <>
      <PageHeader eyebrow="AI copilot & scanner hub" title="Copilot & Import" description="Bring in automated scanner output, draft findings with AI, and validate everything before it reaches the client." />
      <ImportHub
        engagements={engagements.map((e) => ({ id: e.id, name: e.name, assetIds: e.assets.map((a) => a.assetId) }))}
        assets={assets}
        queue={queue.map((q) => ({ id: q.id, ref: q.ref, title: q.title, severity: q.severity, cvssScore: q.cvssScore, source: q.source, asset: q.asset.name, createdAt: q.createdAt.toISOString() }))}
      />
    </>
  );
}
