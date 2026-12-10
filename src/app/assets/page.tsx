import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { getCurrentOrg } from "@/lib/session";
import { PageHeader } from "@/components/page-header";
import { AssetsView } from "@/components/assets/assets-view";
import { OPEN_STATUSES, ASSET_TYPE_LABEL, type AssetType } from "@/lib/domain";

export default async function AssetsPage() {
  const org = await getCurrentOrg();
  const assets = await prisma.asset.findMany({
    where: { organizationId: org.id },
    include: { findings: { select: { status: true } }, _count: { select: { engagements: true } } },
    orderBy: [{ criticality: "asc" }, { name: "asc" }],
  });
  const order = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 } as Record<string, number>;
  const rows = assets
    .sort((a, b) => order[a.criticality] - order[b.criticality])
    .map((a) => ({
      id: a.id,
      name: a.name,
      type: a.type,
      identifier: a.identifier,
      environment: a.environment,
      criticality: a.criticality,
      owner: a.owner,
      tags: a.tags,
      openFindings: a.findings.filter((f) => (OPEN_STATUSES as string[]).includes(f.status)).length,
      engagements: a._count.engagements,
    }));
  const types = new Set(assets.map((a) => ASSET_TYPE_LABEL[a.type as AssetType]));
  return (
    <>
      <PageHeader
        eyebrow="Attack surface"
        title="Asset inventory"
        description={`${assets.length} assets across ${types.size} categories. Select assets and launch the scoping wizard to request a new engagement.`}
      />
      <Suspense>
        <AssetsView assets={rows} />
      </Suspense>
    </>
  );
}
