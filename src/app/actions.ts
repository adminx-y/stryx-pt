"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { cookies } from "next/headers";
import { signOut } from "@/auth";
import { AuthzError, getContext, ORG_COOKIE, type SessionContext } from "@/lib/session";
import type { FindingStatus, Role } from "@/lib/domain";
import { scoreVector } from "@/lib/cvss";

// Every action below resolves the caller from the Auth.js session (never from client input),
// scopes every read and write to the caller's active workspace, and checks the caller's role
// in that workspace. Ids sent by the browser are only trusted after an organizationId match.

type Fail = { ok: false; error: string };
const deny = (error = "You do not have access to this."): Fail => ({ ok: false, error });

/** Runs an action body, turning authorization failures into a normal error result. */
async function guarded<T>(fn: () => Promise<T>): Promise<T | Fail> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AuthzError) return deny(e.message);
    throw e;
  }
}

function needRole(ctx: SessionContext, role: Role) {
  if (ctx.role !== role) throw new AuthzError(`Only the ${role === "CLIENT" ? "client" : "pentester"} can do this.`);
}

/** Loads a finding only if it belongs to the caller's active workspace. */
async function ownFinding(ctx: SessionContext, findingId: string) {
  if (typeof findingId !== "string") throw new AuthzError("Finding not found.");
  const f = await prisma.finding.findFirst({ where: { id: findingId, organizationId: ctx.org.id } });
  if (!f) throw new AuthzError("Finding not found.");
  return f;
}

/** Confirms the engagement and asset belong to the caller's workspace and the asset is in the engagement's scope. */
async function ownEngagementAsset(ctx: SessionContext, engagementId: string, assetId: string) {
  const link = await prisma.engagementAsset.findFirst({
    where: { engagementId, assetId, engagement: { organizationId: ctx.org.id }, asset: { organizationId: ctx.org.id } },
  });
  if (!link) throw new AuthzError("That engagement or asset is not in this workspace's scope.");
}

const str = (v: unknown, max = 20000) => String(v ?? "").slice(0, max);

const actorOf = (ctx: SessionContext) => ({ actor: ctx.user.name, actorId: ctx.user.id, actorRole: ctx.role });

export async function switchWorkspace(orgId: string) {
  const ctx = await getContext();
  const target = ctx.workspaces.find((w) => w.id === orgId);
  if (!target) return deny();
  (await cookies()).set(ORG_COOKIE, target.slug, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
  return { ok: true as const };
}

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}

type Transition = { from: FindingStatus[]; to: FindingStatus; role: "PENTESTER" | "CLIENT" | "ANY"; action: string };

/** The closed-loop workflow. Server-side enforcement of who may move a finding where. */
const TRANSITIONS: Record<string, Transition> = {
  validate: { from: ["TRIAGE"], to: "OPEN", role: "PENTESTER", action: "VALIDATED" },
  startRemediation: { from: ["OPEN"], to: "IN_REMEDIATION", role: "CLIENT", action: "STATUS_CHANGE" },
  requestRetest: { from: ["OPEN", "IN_REMEDIATION"], to: "READY_FOR_RETEST", role: "CLIENT", action: "RETEST_REQUESTED" },
  verifyFix: { from: ["READY_FOR_RETEST"], to: "VERIFIED_FIXED", role: "PENTESTER", action: "RETEST_PASSED" },
  failRetest: { from: ["READY_FOR_RETEST"], to: "IN_REMEDIATION", role: "PENTESTER", action: "RETEST_FAILED" },
  acceptRisk: { from: ["OPEN", "IN_REMEDIATION"], to: "RISK_ACCEPTED", role: "CLIENT", action: "RISK_ACCEPTED" },
  reopen: { from: ["VERIFIED_FIXED", "RISK_ACCEPTED"], to: "OPEN", role: "ANY", action: "STATUS_CHANGE" },
};
export type TransitionKey = keyof typeof TRANSITIONS;

function refresh(id?: string) {
  revalidatePath("/", "layout");
  if (id) revalidatePath(`/findings/${id}`);
}

export async function transitionFinding(findingId: string, key: TransitionKey, note: string) {
  return guarded(async () => {
    const t = Object.hasOwn(TRANSITIONS, key) ? TRANSITIONS[key] : undefined;
    if (!t) return deny("Unknown action.");
    const ctx = await getContext();
    if (t.role !== "ANY") needRole(ctx, t.role);
    const f = await ownFinding(ctx, findingId);
    if (!t.from.includes(f.status as FindingStatus)) return deny(`Not allowed from status ${f.status}.`);
    // Conditional update so two concurrent transitions cannot both apply.
    const moved = await prisma.$transaction(async (tx) => {
      const r = await tx.finding.updateMany({
        where: { id: f.id, organizationId: ctx.org.id, status: f.status },
        data: { status: t.to, fixedAt: t.to === "VERIFIED_FIXED" ? new Date() : t.to === "OPEN" ? null : undefined },
      });
      if (r.count !== 1) return false;
      await tx.retestLog.create({ data: { findingId: f.id, action: t.action, fromStatus: f.status, toStatus: t.to, ...actorOf(ctx), note: String(note ?? "").slice(0, 5000) } });
      return true;
    });
    if (!moved) return deny("This finding changed in the meantime. Refresh and try again.");
    refresh(f.id);
    return { ok: true as const };
  });
}

export async function pushTicket(findingId: string, system: "JIRA" | "GITHUB") {
  return guarded(async () => {
    const ctx = await getContext();
    const f = await ownFinding(ctx, findingId);
    const n = 2300 + Math.floor(Math.random() * 600);
    const ticketRef = system === "JIRA" ? `RPAY-${n}` : `riyadhpay/payments-api#${n - 1800}`;
    await prisma.$transaction([
      prisma.finding.update({ where: { id: f.id }, data: { ticketRef } }),
      prisma.retestLog.create({
        data: { findingId: f.id, action: "TICKET_PUSHED", ...actorOf(ctx), note: `Pushed ${f.ref} to ${system === "JIRA" ? "Jira" : "GitHub Issues"} as ${ticketRef} (mock integration).` },
      }),
    ]);
    refresh(f.id);
    return { ok: true as const, ticketRef };
  });
}

export async function addComment(findingId: string, body: string) {
  return guarded(async () => {
    const text = String(body ?? "").trim();
    if (!text) return deny("Write a comment first.");
    const ctx = await getContext();
    const f = await ownFinding(ctx, findingId);
    await prisma.comment.create({ data: { findingId: f.id, author: ctx.user.name, authorId: ctx.user.id, role: ctx.role, body: text.slice(0, 10000) } });
    refresh(f.id);
    return { ok: true as const };
  });
}

export async function saveDevNotes(findingId: string, devNotes: string) {
  return guarded(async () => {
    const ctx = await getContext();
    const f = await ownFinding(ctx, findingId);
    await prisma.finding.update({ where: { id: f.id }, data: { devNotes: String(devNotes ?? "").slice(0, 20000) } });
    refresh(f.id);
    return { ok: true as const };
  });
}

export async function updateCvss(findingId: string, vector: string) {
  return guarded(async () => {
    const ctx = await getContext();
    needRole(ctx, "PENTESTER");
    const f = await ownFinding(ctx, findingId);
    const { score, severity } = scoreVector(vector);
    await prisma.$transaction([
      prisma.finding.update({ where: { id: f.id }, data: { cvssVector: str(vector, 200), cvssScore: score, severity } }),
      prisma.retestLog.create({
        data: { findingId: f.id, action: "CVSS_UPDATED", ...actorOf(ctx), note: `${f.cvssScore.toFixed(1)} → ${score.toFixed(1)} (${vector})` },
      }),
    ]);
    refresh(f.id);
    return { ok: true as const };
  });
}

async function nextRef(orgId: string, prefix: string) {
  const count = await prisma.finding.count({ where: { organizationId: orgId } });
  let n = count + 1;
  while (await prisma.finding.findUnique({ where: { ref: `${prefix}-${String(n).padStart(3, "0")}` } })) n++;
  return `${prefix}-${String(n).padStart(3, "0")}`;
}

function orgPrefix(slug: string) {
  return slug === "riyadhpay" ? "RPF" : slug.slice(0, 2).toUpperCase() + "F";
}

export type NewFindingInput = {
  engagementId: string;
  assetId: string;
  title: string;
  cvssVector: string;
  cwe: string;
  owasp: string;
  complianceControls: string;
  executiveSummary: string;
  description: string;
  businessImpact: string;
  poc: string;
  remediation: string;
  source: string;
  status?: "TRIAGE" | "OPEN";
};



export async function createFinding(input: NewFindingInput) {
  return guarded(async () => {
    const ctx = await getContext();
    await ownEngagementAsset(ctx, input.engagementId, input.assetId);
    const { score, severity } = scoreVector(input.cvssVector);
    const ref = await nextRef(ctx.org.id, orgPrefix(ctx.org.slug));
    // Only pentesters may publish straight to OPEN; anything a client files waits in triage.
    const status = ctx.role === "PENTESTER" ? (input.status === "TRIAGE" ? "TRIAGE" : "OPEN") : "TRIAGE";
    const source = ["MANUAL", "AI_DRAFT"].includes(input.source) ? input.source : "MANUAL";
    const f = await prisma.finding.create({
      data: {
        organizationId: ctx.org.id,
        engagementId: input.engagementId,
        assetId: input.assetId,
        title: str(input.title, 300),
        cvssVector: str(input.cvssVector, 200),
        cwe: str(input.cwe, 100),
        owasp: str(input.owasp, 200),
        complianceControls: str(input.complianceControls, 2000),
        executiveSummary: str(input.executiveSummary),
        description: str(input.description),
        businessImpact: str(input.businessImpact),
        poc: str(input.poc, 60000),
        remediation: str(input.remediation),
        source,
        status,
        ref,
        severity,
        cvssScore: score,
        reportedBy: ctx.user.name,
        retestLogs: {
          create: [{ action: "CREATED", toStatus: status, ...actorOf(ctx), note: source === "AI_DRAFT" ? "Drafted with AI Copilot and reviewed by pentester." : "" }],
        },
      },
    });
    refresh(f.id);
    return { ok: true as const, id: f.id, ref };
  });
}

export type TriageImportItem = {
  title: string;
  severity: string;
  cvssVector: string;
  cwe: string;
  owasp: string;
  description: string;
  poc: string;
  remediation: string;
  location: string;
};

export async function importToTriage(engagementId: string, assetId: string, scanner: string, items: TriageImportItem[]) {
  return guarded(async () => {
    const ctx = await getContext();
    needRole(ctx, "PENTESTER");
    await ownEngagementAsset(ctx, engagementId, assetId);
    if (!Array.isArray(items) || items.length > 500) return deny("Import between 1 and 500 items at a time.");
    const scannerName = str(scanner, 40);
    const created: string[] = [];
    for (const it of items) {
      const { score } = scoreVector(it.cvssVector);
      const ref = await nextRef(ctx.org.id, orgPrefix(ctx.org.slug));
      const actorName = `${scannerName} Import`;
      await prisma.finding.create({
        data: {
          organizationId: ctx.org.id,
          engagementId,
          assetId,
          ref,
          title: str(it.title, 300),
          severity: ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"].includes(it.severity) ? it.severity : "INFO",
          status: "TRIAGE",
          cvssVector: str(it.cvssVector, 200),
          cvssScore: score,
          cwe: str(it.cwe, 100),
          owasp: str(it.owasp, 200),
          complianceControls: "",
          executiveSummary: `Automated ${scannerName} result pending pentester validation.`,
          description: str(it.description),
          businessImpact: "To be assessed during validation.",
          poc: str(it.poc, 60000),
          remediation: str(it.remediation),
          source: scannerName.toUpperCase().replace(/[^A-Z]/g, "") || "SCANNER",
          reportedBy: actorName,
          retestLogs: {
            create: [
              { action: "CREATED", toStatus: "TRIAGE", actor: actorName, actorRole: "SYSTEM", note: `Imported from ${scannerName} (${str(it.location, 500)}) by ${ctx.user.name}.` },
            ],
          },
        },
      });
      created.push(ref);
    }
    refresh();
    return { ok: true as const, created };
  });
}

export async function discardTriage(findingId: string) {
  return guarded(async () => {
    const ctx = await getContext();
    needRole(ctx, "PENTESTER");
    const f = await ownFinding(ctx, findingId);
    if (f.status !== "TRIAGE") return deny("Only findings still in triage can be discarded.");
    await prisma.finding.deleteMany({ where: { id: f.id, organizationId: ctx.org.id, status: "TRIAGE" } });
    refresh();
    return { ok: true as const };
  });
}

export type NewEngagementInput = {
  name: string;
  assetIds: string[];
  testingApproach: string;
  methodologies: string[];
  complianceTargets: string[];
  rulesOfEngagement: string;
  startDate: string;
  endDate: string;
  contactName: string;
};

export async function createEngagement(input: NewEngagementInput) {
  return guarded(async () => {
    const ctx = await getContext();
    const assetIds = Array.isArray(input.assetIds) ? input.assetIds : [];
    const owned = await prisma.asset.count({ where: { id: { in: assetIds }, organizationId: ctx.org.id } });
    if (assetIds.length === 0 || owned !== new Set(assetIds).size) return deny("Pick targets from this workspace's asset inventory.");
    const count = await prisma.engagement.count();
    let n = 30 + count;
    while (await prisma.engagement.findUnique({ where: { code: `ENG-2026-${String(n).padStart(3, "0")}` } })) n++;
    const e = await prisma.engagement.create({
      data: {
        organizationId: ctx.org.id,
        code: `ENG-2026-${String(n).padStart(3, "0")}`,
        name: str(input.name, 200),
        status: ctx.role === "CLIENT" ? "SCOPING" : "SCHEDULED",
        testingApproach: str(input.testingApproach, 40),
        methodologies: input.methodologies.map((m) => str(m, 40)).join(","),
        complianceTargets: input.complianceTargets.map((m) => str(m, 40)).join(","),
        rulesOfEngagement: str(input.rulesOfEngagement) + (input.contactName ? `\nEmergency contact: ${str(input.contactName, 200)}` : ""),
        startDate: new Date(input.startDate),
        endDate: new Date(input.endDate),
        leadTester: ctx.role === "PENTESTER" ? ctx.user.name : "Unassigned",
        assets: { create: [...new Set(assetIds)].map((assetId) => ({ assetId })) },
      },
    });
    refresh();
    return { ok: true as const, id: e.id, code: e.code };
  });
}

export async function createAsset(input: { name: string; type: string; identifier: string; environment: string; criticality: string; owner: string; tags: string }) {
  return guarded(async () => {
    const ctx = await getContext();
    await prisma.asset.create({
      data: {
        organizationId: ctx.org.id,
        name: str(input.name, 200),
        type: str(input.type, 40),
        identifier: str(input.identifier, 500),
        environment: str(input.environment, 40),
        criticality: str(input.criticality, 40),
        owner: str(input.owner, 200),
        tags: str(input.tags, 500),
      },
    });
    refresh();
    return { ok: true as const };
  });
}
