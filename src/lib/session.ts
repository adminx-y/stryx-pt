import "server-only";
import { cookies } from "next/headers";
import { prisma } from "./db";
import type { Role } from "./domain";

export const ROLE_COOKIE = "stryx_role";
export const ORG_COOKIE = "stryx_org";

export async function getRole(): Promise<Role> {
  const c = await cookies();
  return c.get(ROLE_COOKIE)?.value === "CLIENT" ? "CLIENT" : "PENTESTER";
}

export async function getCurrentOrg() {
  const c = await cookies();
  const slug = c.get(ORG_COOKIE)?.value;
  const org = slug ? await prisma.organization.findUnique({ where: { slug } }) : null;
  return org ?? (await prisma.organization.findFirstOrThrow({ orderBy: { createdAt: "asc" } }));
}
