"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentOrg, getRole } from "@/lib/session";
import { DEMO_USERS, type FindingStatus } from "@/lib/domain";
import { scoreVector } from "@/lib/cvss";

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

async function actor() {
  const role = await getRole();
  return { role, name: DEMO_USERS[role].name };
}

function refresh(id?: string) {
  revalidatePath("/", "layout");
  if (id) revalidatePath(`/findings/${id}`);
}

export async function transitionFinding(findingId: string, key: TransitionKey, note: string) {
  const t = TRANSITIONS[key];
  const me = await actor();
  if (t.role !== "ANY" && t.role !== me.role) return { ok: false, error: `Only the ${t.role === "CLIENT" ? "client" : "pentester"} can do this.` };
  const f = await prisma.finding.findUniqueOrThrow({ where: { id: findingId } });
  if (!t.from.includes(f.status as FindingStatus)) return { ok: false, error: `Not allowed from status ${f.status}.` };
  await prisma.$transaction([
    prisma.finding.update({
      where: { id: findingId },
      data: { status: t.to, fixedAt: t.to === "VERIFIED_FIXED" ? new Date() : t.to === "OPEN" ? null : undefined },
    }),
    prisma.retestLog.create({
      data: { findingId, action: t.action, fromStatus: f.status, toStatus: t.to, actor: me.name, actorRole: me.role, note },
    }),
  ]);
  refresh(findingId);
  return { ok: true };
}

export async function pushTicket(findingId: string, system: "JIRA" | "GITHUB") {
  const me = await actor();
  const f = await prisma.finding.findUniqueOrThrow({ where: { id: findingId } });
  const n = 2300 + Math.floor(Math.random() * 600);
  const ticketRef = system === "JIRA" ? `RPAY-${n}` : `riyadhpay/payments-api#${n - 1800}`;
  await prisma.$transaction([
    prisma.finding.update({ where: { id: findingId }, data: { ticketRef } }),
    prisma.retestLog.create({
      data: { findingId, action: "TICKET_PUSHED", actor: me.name, actorRole: me.role, note: `Pushed ${f.ref} to ${system === "JIRA" ? "Jira" : "GitHub Issues"} as ${ticketRef} (mock integration).` },
    }),
  ]);
  refresh(findingId);
  return { ok: true, ticketRef };
}

export async function addComment(findingId: string, body: string) {
  if (!body.trim()) return { ok: false };
  const me = await actor();
  await prisma.comment.create({ data: { findingId, author: me.name, role: me.role, body: body.trim() } });
  refresh(findingId);
  return { ok: true };
}

export async function saveDevNotes(findingId: string, devNotes: string) {
  await prisma.finding.update({ where: { id: findingId }, data: { devNotes } });
  refresh(findingId);
  return { ok: true };
}

export async function updateCvss(findingId: string, vector: string) {
  const me = await actor();
  if (me.role !== "PENTESTER") return { ok: false, error: "Only pentesters can re-score findings." };
  const f = await prisma.finding.findUniqueOrThrow({ where: { id: findingId } });
  const { score, severity } = scoreVector(vector);
  await prisma.$transaction([
    prisma.finding.update({ where: { id: findingId }, data: { cvssVector: vector, cvssScore: score, severity } }),
    prisma.retestLog.create({
      data: { findingId, action: "CVSS_UPDATED", actor: me.name, actorRole: me.role, note: `${f.cvssScore.toFixed(1)} → ${score.toFixed(1)} (${vector})` },
    }),
  ]);
  refresh(findingId);
  return { ok: true };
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
  const org = await getCurrentOrg();
  const me = await actor();
  const { score, severity } = scoreVector(input.cvssVector);
  const ref = await nextRef(org.id, orgPrefix(org.slug));
  const status = input.status ?? (me.role === "PENTESTER" ? "OPEN" : "TRIAGE");
  const f = await prisma.finding.create({
    data: {
      ...input,
      status,
      organizationId: org.id,
      ref,
      severity,
      cvssScore: score,
      reportedBy: me.name,
      retestLogs: {
        create: [{ action: "CREATED", toStatus: status, actor: me.name, actorRole: me.role, note: input.source === "AI_DRAFT" ? "Drafted with AI Copilot and reviewed by pentester." : "" }],
      },
    },
  });
  refresh(f.id);
  return { ok: true, id: f.id, ref };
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
  const org = await getCurrentOrg();
  const created: string[] = [];
  for (const it of items) {
    const { score } = scoreVector(it.cvssVector);
    const ref = await nextRef(org.id, orgPrefix(org.slug));
    const actorName = `${scanner} Import`;
    await prisma.finding.create({
      data: {
        organizationId: org.id,
        engagementId,
        assetId,
        ref,
        title: it.title,
        severity: it.severity,
        status: "TRIAGE",
        cvssVector: it.cvssVector,
        cvssScore: score,
        cwe: it.cwe,
        owasp: it.owasp,
        complianceControls: "",
        executiveSummary: `Automated ${scanner} result pending pentester validation.`,
        description: it.description,
        businessImpact: "To be assessed during validation.",
        poc: it.poc,
        remediation: it.remediation,
        source: scanner.toUpperCase().replace(/[^A-Z]/g, "") || "SCANNER",
        reportedBy: actorName,
        retestLogs: { create: [{ action: "CREATED", toStatus: "TRIAGE", actor: actorName, actorRole: "SYSTEM", note: `Imported from ${scanner} (${it.location}).` }] },
      },
    });
    created.push(ref);
  }
  refresh();
  return { ok: true, created };
}

export async function discardTriage(findingId: string) {
  const f = await prisma.finding.findUniqueOrThrow({ where: { id: findingId } });
  if (f.status !== "TRIAGE") return { ok: false };
  await prisma.finding.delete({ where: { id: findingId } });
  refresh();
  return { ok: true };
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
  const org = await getCurrentOrg();
  const me = await actor();
  const count = await prisma.engagement.count();
  const e = await prisma.engagement.create({
    data: {
      organizationId: org.id,
      code: `ENG-2026-${String(30 + count).padStart(3, "0")}`,
      name: input.name,
      status: me.role === "CLIENT" ? "SCOPING" : "SCHEDULED",
      testingApproach: input.testingApproach,
      methodologies: input.methodologies.join(","),
      complianceTargets: input.complianceTargets.join(","),
      rulesOfEngagement: input.rulesOfEngagement + (input.contactName ? `\nEmergency contact: ${input.contactName}` : ""),
      startDate: new Date(input.startDate),
      endDate: new Date(input.endDate),
      leadTester: me.role === "PENTESTER" ? me.name : "Unassigned",
      assets: { create: input.assetIds.map((assetId) => ({ assetId })) },
    },
  });
  refresh();
  return { ok: true, id: e.id, code: e.code };
}

export async function createAsset(input: { name: string; type: string; identifier: string; environment: string; criticality: string; owner: string; tags: string }) {
  const org = await getCurrentOrg();
  await prisma.asset.create({ data: { ...input, organizationId: org.id } });
  refresh();
  return { ok: true };
}
