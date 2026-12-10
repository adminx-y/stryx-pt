import "server-only";
import { prisma } from "./db";
import type { FeedItem } from "@/components/activity-feed";

export async function getActivity(orgId: string, take = 12, findingId?: string): Promise<FeedItem[]> {
  const where = findingId ? { findingId } : { finding: { organizationId: orgId } };
  const sel = { finding: { select: { id: true, ref: true, title: true, severity: true } } };
  const [logs, comments] = await Promise.all([
    prisma.retestLog.findMany({ where, include: sel, orderBy: { createdAt: "desc" }, take }),
    prisma.comment.findMany({ where, include: sel, orderBy: { createdAt: "desc" }, take }),
  ]);
  const items: FeedItem[] = [
    ...logs.map((l) => ({ id: l.id, kind: "log" as const, action: l.action, actor: l.actor, role: l.actorRole, note: l.note, toStatus: l.toStatus, createdAt: l.createdAt, finding: l.finding })),
    ...comments.map((c) => ({ id: c.id, kind: "comment" as const, actor: c.author, role: c.role, note: c.body, createdAt: c.createdAt, finding: c.finding })),
  ];
  return items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, take);
}
