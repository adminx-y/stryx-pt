"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Award, Crosshair, FileText, Printer, ShieldCheck } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { SeverityDistributionChart, SeverityDonut } from "@/components/dashboard/charts";
import { CodeBlock } from "@/components/code-block";

import {
  APPROACH_LABEL,
  ASSET_TYPE_LABEL,
  COMPLIANCE_LABEL,
  ENV_LABEL,
  METHODOLOGY_LABEL,
  SEVERITIES,
  SEVERITY_HEX,
  SEVERITY_LABEL,
  STATUS_LABEL,
  type AssetType,
  type FindingStatus,
  type Severity,
} from "@/lib/domain";
import { formatDate, splitList } from "@/lib/utils";

export type ReportData = {
  org: { name: string; industry: string; region: string };
  engagement: {
    id: string;
    code: string;
    name: string;
    status: string;
    testingApproach: string;
    methodologies: string;
    complianceTargets: string;
    rulesOfEngagement: string;
    startDate: string;
    endDate: string;
    leadTester: string;
  };
  assets: { id: string; name: string; type: string; identifier: string; environment: string; criticality: string }[];
  findings: {
    id: string;
    ref: string;
    title: string;
    severity: string;
    status: string;
    cvssScore: number;
    cvssVector: string;
    cwe: string;
    owasp: string;
    complianceControls: string;
    executiveSummary: string;
    description: string;
    businessImpact: string;
    poc: string;
    remediation: string;
    devNotes: string;
    assetName: string;
    fixedAt: string | null;
    lastRetest: { actor: string; at: string; note: string } | null;
  }[];
  generatedAt: string;
};

const FRAMEWORK_PREFIX: Record<string, string> = { NCA_ECC: "NCA ECC", SAMA_CSF: "SAMA CSF", ISO_27001: "ISO 27001", PCI_DSS: "PCI DSS" };
const isClosed = (s: string) => s === "VERIFIED_FIXED" || s === "RISK_ACCEPTED";
const isOpen = (s: string) => ["OPEN", "IN_REMEDIATION", "READY_FOR_RETEST"].includes(s);

function overallRisk(findings: ReportData["findings"]): { label: string; color: string } {
  const open = findings.filter((f) => isOpen(f.status));
  if (open.some((f) => f.severity === "CRITICAL")) return { label: "Critical", color: SEVERITY_HEX.CRITICAL };
  if (open.some((f) => f.severity === "HIGH")) return { label: "High", color: SEVERITY_HEX.HIGH };
  if (open.some((f) => f.severity === "MEDIUM")) return { label: "Medium", color: SEVERITY_HEX.MEDIUM };
  return { label: "Low", color: SEVERITY_HEX.LOW };
}

function hashId(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).toUpperCase().padStart(8, "0");
}

function H2({ n, children }: { n: string; children: React.ReactNode }) {
  return (
    <h2 className="mb-3 mt-10 flex items-baseline gap-3 border-b border-zinc-200 pb-2 text-xl font-semibold tracking-tight text-zinc-900">
      <span className="font-mono text-sm text-violet-600">{n}</span>
      {children}
    </h2>
  );
}

export function ReportView({ data }: { data: ReportData }) {
  const { org, engagement: e, assets } = data;
  const findings = data.findings.filter((f) => f.status !== "TRIAGE");
  const dist = SEVERITIES.map((s) => ({
    severity: s,
    open: findings.filter((f) => f.severity === s && isOpen(f.status)).length,
    closed: findings.filter((f) => f.severity === s && isClosed(f.status)).length,
  }));
  const risk = overallRisk(findings);
  const critHigh = findings.filter((f) => f.severity === "CRITICAL" || f.severity === "HIGH");
  const critHighOpen = critHigh.filter((f) => !isClosed(f.status));
  const frameworks = splitList(e.complianceTargets);
  const attestationId = `STX-ATT-${e.code.replace(/\D/g, "")}-${hashId(e.id + findings.map((f) => f.status).join())}`;
  const today = formatDate(data.generatedAt, { day: "numeric", month: "long", year: "numeric" });

  return (
    <Tabs defaultValue="report">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href="/engagements">
              <ArrowLeft /> Engagements
            </Link>
          </Button>
          <TabsList>
            <TabsTrigger value="report">
              <FileText /> Full pentest report
            </TabsTrigger>
            <TabsTrigger value="attestation">
              <Award /> Letter of attestation
            </TabsTrigger>
          </TabsList>
        </div>
        <Button onClick={() => window.print()}>
          <Printer /> Print / Save as PDF
        </Button>
      </div>

      {/* ---------------- FULL REPORT ---------------- */}
      <TabsContent value="report" className="mt-0">
        <article className="report-root mx-auto max-w-[900px] rounded-xl border bg-white px-12 py-12 text-[13.5px] leading-relaxed text-zinc-800 shadow-2xl [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
          {/* Cover */}
          <section className="print-page flex min-h-[1000px] flex-col">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-md bg-gradient-to-br from-violet-500 to-indigo-600 text-white">
                  <Crosshair className="h-5 w-5" />
                </span>
                <span className="text-lg font-semibold tracking-tight text-zinc-900">Stryx PT</span>
              </div>
              <span className="rounded border border-rose-300 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-rose-700">Confidential</span>
            </div>
            <div className="mt-auto">
              <div className="font-mono text-xs uppercase tracking-[0.25em] text-violet-600">Penetration Test Report</div>
              <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight text-zinc-900">{e.name}</h1>
              <p className="mt-2 text-xl text-zinc-500">{org.name}</p>
              <div className="mt-10 grid max-w-xl grid-cols-2 gap-x-8 gap-y-3 text-sm">
                <div>
                  <div className="text-xs text-zinc-500">Engagement ID</div>
                  <div className="font-mono">{e.code}</div>
                </div>
                <div>
                  <div className="text-xs text-zinc-500">Testing window</div>
                  <div>
                    {formatDate(e.startDate)} – {formatDate(e.endDate)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-zinc-500">Approach</div>
                  <div>{APPROACH_LABEL[e.testingApproach]}</div>
                </div>
                <div>
                  <div className="text-xs text-zinc-500">Lead tester</div>
                  <div>{e.leadTester}</div>
                </div>
                <div>
                  <div className="text-xs text-zinc-500">Prepared for audit against</div>
                  <div>{frameworks.map((f) => COMPLIANCE_LABEL[f]).join(" · ")}</div>
                </div>
                <div>
                  <div className="text-xs text-zinc-500">Report version / date</div>
                  <div>v1.{findings.filter((f) => f.lastRetest).length} · {today}</div>
                </div>
              </div>
            </div>
            <div className="mt-auto border-t border-zinc-200 pt-4 text-[11px] text-zinc-500">
              This document contains sensitive security information about {org.name}. Distribution is restricted to named recipients and regulators under NDA.
            </div>
          </section>

          {/* 1. Executive summary */}
          <section className="print-avoid">
            <H2 n="01">Executive summary</H2>
            <div className="grid gap-6 md:grid-cols-[1fr_220px]">
              <div className="space-y-3">
                <p>
                  Stryx PT performed a {APPROACH_LABEL[e.testingApproach].toLowerCase()} penetration test of {assets.length} {org.name} assets between {formatDate(e.startDate)} and{" "}
                  {formatDate(e.endDate)}. Testers identified <b>{findings.length} validated findings</b>, of which <b>{critHigh.length}</b> were rated Critical or High.
                </p>
                <p>
                  As of {today}, <b>{findings.filter((f) => isClosed(f.status)).length}</b> findings are closed (verified fixed or formally risk-accepted) and{" "}
                  <b>{findings.filter((f) => isOpen(f.status)).length}</b> remain open.{" "}
                  {critHighOpen.length === 0
                    ? "All critical and high-severity issues have been remediated and verified by retest."
                    : `${critHighOpen.length} critical/high issue${critHighOpen.length > 1 ? "s require" : " requires"} remediation before the residual risk can be considered acceptable.`}
                </p>
                {critHighOpen.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5">
                    {critHighOpen.map((f) => (
                      <li key={f.id}>
                        <span className="font-mono text-xs text-zinc-500">{f.ref}</span> {f.title} ({SEVERITY_LABEL[f.severity as Severity]}, {STATUS_LABEL[f.status as FindingStatus]})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-lg border border-zinc-200 p-4 text-center">
                <div className="text-xs uppercase tracking-wider text-zinc-500">Residual risk</div>
                <div className="mt-1 text-3xl font-bold" style={{ color: risk.color }}>
                  {risk.label}
                </div>
                <div className="mt-3 grid grid-cols-5 gap-1">
                  {dist.map((d) => (
                    <div key={d.severity}>
                      <div className="text-lg font-semibold tabular-nums" style={{ color: SEVERITY_HEX[d.severity as Severity] }}>
                        {d.open + d.closed}
                      </div>
                      <div className="text-[9px] uppercase text-zinc-500">{SEVERITY_LABEL[d.severity as Severity]}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-zinc-200 p-3">
                <div className="mb-1 text-xs font-semibold text-zinc-600">Findings by severity and remediation status</div>
                <SeverityDistributionChart data={dist} height={210} print />
              </div>
              <div className="rounded-lg border border-zinc-200 p-3">
                <div className="mb-1 text-xs font-semibold text-zinc-600">Severity share</div>
                <SeverityDonut data={dist} height={210} />
              </div>
            </div>
          </section>

          {/* 2. Scope */}
          <section className="print-avoid">
            <H2 n="02">Scope &amp; rules of engagement</H2>
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b-2 border-zinc-300 text-[11px] uppercase tracking-wider text-zinc-500">
                  <th className="py-2 pr-3">Asset</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Identifier</th>
                  <th className="py-2 pr-3">Env.</th>
                  <th className="py-2">Criticality</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((a) => (
                  <tr key={a.id} className="border-b border-zinc-200">
                    <td className="py-2 pr-3 font-medium">{a.name}</td>
                    <td className="py-2 pr-3">{ASSET_TYPE_LABEL[a.type as AssetType]}</td>
                    <td className="py-2 pr-3 font-mono text-[11px]">{a.identifier}</td>
                    <td className="py-2 pr-3">{ENV_LABEL[a.environment]}</td>
                    <td className="py-2">{SEVERITY_LABEL[a.criticality as Severity]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3 className="mb-1 mt-5 font-semibold text-zinc-900">Rules of engagement</h3>
            <p className="whitespace-pre-wrap rounded-md bg-zinc-50 p-3 text-[12.5px]">{e.rulesOfEngagement}</p>
          </section>

          {/* 3. Methodology */}
          <section className="print-avoid">
            <H2 n="03">Methodology</H2>
            <p>
              Testing followed {splitList(e.methodologies)
                .map((m) => METHODOLOGY_LABEL[m])
                .join(", ")}{" "}
              and the PTES execution standard. Automated discovery (Burp Suite Pro, Nuclei, Nmap, OWASP ZAP) was used only to support manual testing; every finding in this report was manually validated and
              reproduced by a certified tester.
            </p>
            <ol className="mt-3 grid gap-2 md:grid-cols-3">
              {[
                ["Reconnaissance", "Asset discovery, technology fingerprinting, attack-surface mapping."],
                ["Threat modelling", "Abuse cases for payment flows, roles and trust boundaries."],
                ["Vulnerability analysis", "Manual testing of authN/authZ, input handling, business logic, configuration."],
                ["Exploitation", "Safe, controlled proof of impact within the rules of engagement."],
                ["Reporting", "CVSS v3.1 scoring, business-impact analysis, control mapping."],
                ["Remediation & retest", "Closed-loop verification of every fix before closure."],
              ].map(([t, d], i) => (
                <li key={t} className="rounded-md border border-zinc-200 p-3">
                  <div className="font-mono text-[11px] text-violet-600">Phase {i + 1}</div>
                  <div className="font-semibold text-zinc-900">{t}</div>
                  <div className="text-[12px] text-zinc-600">{d}</div>
                </li>
              ))}
            </ol>
            <h3 className="mb-1 mt-5 font-semibold text-zinc-900">Severity rating (CVSS v3.1)</h3>
            <div className="grid grid-cols-5 overflow-hidden rounded-md border border-zinc-200 text-center text-[12px]">
              {[
                ["Critical", "9.0 – 10.0"],
                ["High", "7.0 – 8.9"],
                ["Medium", "4.0 – 6.9"],
                ["Low", "0.1 – 3.9"],
                ["Info", "0.0"],
              ].map(([l, r], i) => (
                <div key={l} className="border-r border-zinc-200 p-2 last:border-r-0">
                  <div className="font-semibold" style={{ color: SEVERITY_HEX[SEVERITIES[i]] }}>
                    {l}
                  </div>
                  <div className="font-mono text-zinc-600">{r}</div>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Compliance mapping */}
          <section className="print-avoid">
            <H2 n="04">Regulatory control mapping</H2>
            <p className="mb-3">Findings are mapped to the control frameworks targeted by this engagement to support audit evidence submission.</p>
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b-2 border-zinc-300 text-[11px] uppercase tracking-wider text-zinc-500">
                  <th className="py-2 pr-3">Framework</th>
                  <th className="py-2 pr-3">Control</th>
                  <th className="py-2 pr-3">Related findings</th>
                  <th className="py-2">Control status</th>
                </tr>
              </thead>
              <tbody>
                {frameworks.flatMap((fw) => {
                  const prefix = FRAMEWORK_PREFIX[fw];
                  const controls = [...new Set(findings.flatMap((f) => splitList(f.complianceControls)).filter((c) => c.startsWith(prefix)))].sort();
                  if (!controls.length)
                    return [
                      <tr key={fw} className="border-b border-zinc-200">
                        <td className="py-2 pr-3 font-medium">{COMPLIANCE_LABEL[fw]}</td>
                        <td className="py-2 pr-3 text-zinc-500" colSpan={2}>
                          No findings mapped
                        </td>
                        <td className="py-2 font-medium text-emerald-700">Effective</td>
                      </tr>,
                    ];
                  return controls.map((c, i) => {
                    const rel = findings.filter((f) => splitList(f.complianceControls).includes(c));
                    const gap = rel.some((f) => isOpen(f.status) && ["CRITICAL", "HIGH", "MEDIUM"].includes(f.severity));
                    return (
                      <tr key={fw + c} className="border-b border-zinc-200">
                        <td className="py-2 pr-3 font-medium">{i === 0 ? COMPLIANCE_LABEL[fw] : ""}</td>
                        <td className="py-2 pr-3 font-mono text-[11.5px]">{c.replace(prefix, "").trim()}</td>
                        <td className="py-2 pr-3 font-mono text-[11px]">{rel.map((f) => f.ref).join(", ")}</td>
                        <td className={`py-2 font-medium ${gap ? "text-rose-700" : "text-emerald-700"}`}>{gap ? "Gap – remediation open" : "Effective (remediated)"}</td>
                      </tr>
                    );
                  });
                })}
              </tbody>
            </table>
          </section>

          {/* 5. Findings table */}
          <section>
            <H2 n="05">Findings summary</H2>
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b-2 border-zinc-300 text-[11px] uppercase tracking-wider text-zinc-500">
                  <th className="py-2 pr-2">Ref</th>
                  <th className="py-2 pr-2">Finding</th>
                  <th className="py-2 pr-2">Severity</th>
                  <th className="py-2 pr-2">CVSS</th>
                  <th className="py-2 pr-2">Status</th>
                  <th className="py-2">Controls</th>
                </tr>
              </thead>
              <tbody>
                {findings.map((f) => (
                  <tr key={f.id} className="print-avoid border-b border-zinc-200 align-top">
                    <td className="py-2 pr-2 font-mono text-[11px]">{f.ref}</td>
                    <td className="py-2 pr-2">
                      <div className="font-medium text-zinc-900">{f.title}</div>
                      <div className="text-[11px] text-zinc-500">
                        {f.assetName} · {f.cwe}
                      </div>
                    </td>
                    <td className="py-2 pr-2 font-semibold" style={{ color: SEVERITY_HEX[f.severity as Severity] }}>
                      {SEVERITY_LABEL[f.severity as Severity]}
                    </td>
                    <td className="py-2 pr-2 font-mono">{f.cvssScore.toFixed(1)}</td>
                    <td className="py-2 pr-2">{STATUS_LABEL[f.status as FindingStatus]}</td>
                    <td className="py-2 font-mono text-[10px] text-zinc-600">{splitList(f.complianceControls).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* 6. Detailed findings */}
          <section>
            <H2 n="06">Detailed findings</H2>
            <div className="space-y-8">
              {findings.map((f) => (
                <div key={f.id} className="print-avoid rounded-lg border border-zinc-200">
                  <div className="flex items-start justify-between gap-3 border-b border-zinc-200 p-4" style={{ borderLeft: `4px solid ${SEVERITY_HEX[f.severity as Severity]}` }}>
                    <div>
                      <div className="font-mono text-[11px] text-zinc-500">{f.ref}</div>
                      <div className="text-base font-semibold text-zinc-900">{f.title}</div>
                      <div className="mt-1 font-mono text-[10.5px] text-zinc-500">{f.cvssVector}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-2xl font-bold" style={{ color: SEVERITY_HEX[f.severity as Severity] }}>
                        {f.cvssScore.toFixed(1)}
                      </div>
                      <div className="text-[11px] text-zinc-600">{STATUS_LABEL[f.status as FindingStatus]}</div>
                    </div>
                  </div>
                  <div className="space-y-3 p-4">
                    <div className="grid grid-cols-3 gap-3 text-[12px]">
                      <div>
                        <span className="text-zinc-500">Asset: </span>
                        {f.assetName}
                      </div>
                      <div>
                        <span className="text-zinc-500">CWE: </span>
                        {f.cwe}
                      </div>
                      <div>
                        <span className="text-zinc-500">OWASP: </span>
                        {f.owasp}
                      </div>
                    </div>
                    <p>
                      <b className="text-zinc-900">Summary. </b>
                      {f.executiveSummary}
                    </p>
                    <p className="whitespace-pre-wrap">
                      <b className="text-zinc-900">Technical detail. </b>
                      {f.description}
                    </p>
                    <p>
                      <b className="text-zinc-900">Business impact. </b>
                      {f.businessImpact}
                    </p>
                    <div>
                      <b className="text-zinc-900">Proof of concept</b>
                      <CodeBlock code={f.poc} className="mt-1" />
                    </div>
                    <div>
                      <b className="text-zinc-900">Remediation</b>
                      <CodeBlock code={f.remediation} className="mt-1" />
                    </div>
                    {(f.devNotes || f.lastRetest) && (
                      <div className="rounded-md bg-zinc-50 p-3 text-[12.5px]">
                        {f.devNotes && (
                          <p>
                            <b>Client remediation notes: </b>
                            {f.devNotes}
                          </p>
                        )}
                        {f.lastRetest && (
                          <p className="mt-1">
                            <b>Retest: </b>
                            {f.lastRetest.note || "Retest performed."} ({f.lastRetest.actor}, {formatDate(f.lastRetest.at)})
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
          <footer className="mt-10 border-t border-zinc-200 pt-3 text-[11px] text-zinc-500">
            Generated by Stryx PT on {today}. CVSS scores computed per FIRST CVSS v3.1 specification. Control mappings support but do not replace auditor judgement.
          </footer>
        </article>
      </TabsContent>

      {/* ---------------- ATTESTATION ---------------- */}
      <TabsContent value="attestation" className="mt-0">
        <article className="report-root mx-auto flex min-h-[1120px] max-w-[820px] flex-col rounded-xl border bg-white px-14 py-12 text-[14px] leading-relaxed text-zinc-800 shadow-2xl [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
          <header className="flex items-center justify-between border-b-2 border-zinc-900 pb-4">
            <div className="flex items-center gap-2">
              <span className="grid h-10 w-10 place-items-center rounded-md bg-gradient-to-br from-violet-500 to-indigo-600 text-white">
                <Crosshair className="h-5 w-5" />
              </span>
              <div>
                <div className="text-lg font-semibold leading-tight text-zinc-900">Stryx PT</div>
                <div className="text-[11px] text-zinc-500">Offensive Security Services · Riyadh, Kingdom of Saudi Arabia</div>
              </div>
            </div>
            <div className="text-right text-[11px] text-zinc-500">
              <div>{today}</div>
              <div className="font-mono">{attestationId}</div>
            </div>
          </header>

          <div className="mt-10 text-center">
            <div className="font-mono text-xs uppercase tracking-[0.3em] text-violet-600">Letter of Attestation</div>
            <h1 className="mt-2 text-2xl font-semibold text-zinc-900">Independent Penetration Test</h1>
          </div>

          <p className="mt-8">To whom it may concern,</p>
          <p className="mt-3">
            This letter confirms that <b>Stryx PT</b> conducted an independent {APPROACH_LABEL[e.testingApproach].toLowerCase()} penetration test of <b>{org.name}</b> ({org.industry}, {org.region}) under engagement{" "}
            <span className="font-mono">{e.code}</span>, &ldquo;{e.name}&rdquo;, between <b>{formatDate(e.startDate)}</b> and <b>{formatDate(e.endDate)}</b>.
          </p>
          <p className="mt-3">
            The assessment covered {assets.length} in-scope assets ({assets.map((a) => a.name).join(", ")}) using{" "}
            {splitList(e.methodologies)
              .map((m) => METHODOLOGY_LABEL[m])
              .join(", ")}{" "}
            methodologies, and was designed to support the requirements of {frameworks.map((f) => COMPLIANCE_LABEL[f]).join(", ")}.
          </p>

          <div className="mt-6 grid grid-cols-4 overflow-hidden rounded-lg border border-zinc-200 text-center">
            {[
              ["Findings identified", findings.length],
              ["Critical / High", critHigh.length],
              ["Critical / High remediated", critHigh.length - critHighOpen.length],
              ["Verified by retest", findings.filter((f) => f.status === "VERIFIED_FIXED").length],
            ].map(([l, v]) => (
              <div key={l as string} className="border-r border-zinc-200 p-3 last:border-r-0">
                <div className="text-2xl font-bold text-zinc-900">{v}</div>
                <div className="text-[11px] text-zinc-500">{l}</div>
              </div>
            ))}
          </div>

          {critHighOpen.length === 0 ? (
            <div className="mt-6 flex items-start gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-emerald-900">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
              <p>
                <b>Attestation status: Issued.</b> All Critical and High severity findings identified during this engagement have been remediated by {org.name} and the fixes were independently verified
                by Stryx PT through retesting. Remaining lower-severity items are tracked under the client&apos;s vulnerability management programme.
              </p>
            </div>
          ) : (
            <div className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
              <p>
                <b>Attestation status: Conditional — remediation in progress.</b> Testing is complete; {critHighOpen.length} Critical/High finding{critHighOpen.length > 1 ? "s remain" : " remains"} open
                at the date of this letter. A final attestation will be issued once fixes are verified by retest:
              </p>
              <ul className="mt-2 space-y-0.5 text-[13px]">
                {critHighOpen.map((f) => (
                  <li key={f.id}>
                    <span className="font-mono text-[11px]">{f.ref}</span> · {SEVERITY_LABEL[f.severity as Severity]} · {STATUS_LABEL[f.status as FindingStatus]}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-6 text-[12.5px] text-zinc-600">
            This letter summarises the results of a point-in-time assessment and does not disclose vulnerability details. The full technical report is available to authorised parties under NDA. Verification
            of this letter can be requested from attest@stryx.example quoting reference <span className="font-mono">{attestationId}</span>.
          </p>

          <div className="mt-auto grid grid-cols-2 gap-10 pt-16">
            <div>
              <div className="h-12 font-[cursive] text-2xl italic text-zinc-700">{e.leadTester}</div>
              <div className="border-t border-zinc-400 pt-1 text-[12px]">
                <div className="font-semibold">{e.leadTester}</div>
                <div className="text-zinc-500">Lead Penetration Tester · OSCP, OSWE</div>
              </div>
            </div>
            <div>
              <div className="h-12 font-[cursive] text-2xl italic text-zinc-700">Huda Al-Rashid</div>
              <div className="border-t border-zinc-400 pt-1 text-[12px]">
                <div className="font-semibold">Huda Al-Rashid</div>
                <div className="text-zinc-500">Head of Offensive Security, Stryx PT</div>
              </div>
            </div>
          </div>
          <footer className="mt-8 flex items-center justify-between border-t border-zinc-200 pt-3 text-[10.5px] text-zinc-500">
            <span>Stryx PT · CR 1010XXXXXX · NCA-registered cybersecurity service provider (demo)</span>
            <span className="font-mono">{attestationId}</span>
          </footer>
        </article>
      </TabsContent>
    </Tabs>
  );
}

