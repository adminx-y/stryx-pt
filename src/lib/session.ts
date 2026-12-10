import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "./db";
import type { Role } from "./domain";

/** Remembers which of the user's workspaces is active. Only a preference: it is always re-checked against memberships. */
export const ORG_COOKIE = "stryx_org";

export class AuthzError extends Error {
  constructor(message = "You do not have access to this.") {
    super(message);
    this.name = "AuthzError";
  }
}

export type SessionContext = {
  user: { id: string; email: string; name: string; title: string; initials: string };
  org: { id: string; name: string; slug: string; industry: string; region: string; tier: string };
  role: Role;
  workspaces: { id: string; name: string; slug: string; industry: string; role: Role }[];
};

export function initialsOf(name: string) {
  const parts = name.replace(/^(Al-|El-)/, "").split(/\s+/).filter(Boolean);
  const last = parts.at(-1)?.replace(/^(Al-|El-)/, "") ?? "";
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? last[0] ?? "" : "")).toUpperCase();
}

/**
 * The signed-in user, their active workspace and their role in it, or null when signed out
 * or when the account has no workspace. Cached per request.
 */
export const getOptionalContext = cache(async (): Promise<SessionContext | null> => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { memberships: { include: { organization: true }, orderBy: { organization: { createdAt: "asc" } } } },
  });
  if (!user || user.memberships.length === 0) return null;
  const preferred = (await cookies()).get(ORG_COOKIE)?.value;
  const active = user.memberships.find((m) => m.organization.slug === preferred) ?? user.memberships[0];
  const o = active.organization;
  return {
    user: { id: user.id, email: user.email, name: user.name, title: user.title, initials: initialsOf(user.name) },
    org: { id: o.id, name: o.name, slug: o.slug, industry: o.industry, region: o.region, tier: o.tier },
    role: active.role,
    workspaces: user.memberships.map((m) => ({ id: m.organization.id, name: m.organization.name, slug: m.organization.slug, industry: m.organization.industry, role: m.role })),
  };
});

/** Like getOptionalContext, but sends signed-out visitors to /login. Use in pages and server actions. */
export async function getContext(): Promise<SessionContext> {
  const ctx = await getOptionalContext();
  if (!ctx) redirect("/login");
  return ctx;
}

/** Throws AuthzError unless the user holds `role` in the active workspace. */
export async function requireRole(role: Role): Promise<SessionContext> {
  const ctx = await getContext();
  if (ctx.role !== role) throw new AuthzError(`Only the ${role === "CLIENT" ? "client" : "pentester"} can do this.`);
  return ctx;
}

export async function getRole(): Promise<Role> {
  return (await getContext()).role;
}

export async function getCurrentOrg() {
  return (await getContext()).org;
}
