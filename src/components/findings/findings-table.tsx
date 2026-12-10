"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FilterX, Search, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SeverityBadge, StatusBadge } from "@/components/badges";
import { SEVERITIES, SEVERITY_LABEL, STATUSES, STATUS_LABEL } from "@/lib/domain";
import { cn, formatDate, splitList } from "@/lib/utils";
import { NewFindingDialog } from "./new-finding-dialog";
import { useRole } from "@/components/providers";

export type FindingRow = {
  id: string;
  ref: string;
  title: string;
  severity: string;
  status: string;
  cvssScore: number;
  cwe: string;
  owasp: string;
  complianceControls: string;
  source: string;
  ticketRef: string | null;
  updatedAt: string;
  asset: { id: string; name: string };
  engagement: { id: string; name: string; code: string };
};

type Opt = { id: string; name: string };

export function FindingsTable({
  findings,
  assets,
  engagements,
}: {
  findings: FindingRow[];
  assets: Opt[];
  engagements: (Opt & { assetIds: string[] })[];
}) {
  const params = useSearchParams();
  const router = useRouter();
  const { role } = useRole();
  const [q, setQ] = React.useState("");
  const [sev, setSev] = React.useState<string[]>(splitList(params.get("severity")));
  const [status, setStatus] = React.useState(params.get("status") ?? "ALL");
  const [asset, setAsset] = React.useState(params.get("asset") ?? "ALL");
  const [eng, setEng] = React.useState(params.get("engagement") ?? "ALL");
  const [control, setControl] = React.useState(params.get("control") ?? "ALL");
  const [newOpen, setNewOpen] = React.useState(params.get("new") === "1");

  const controls = React.useMemo(() => [...new Set(findings.flatMap((f) => splitList(f.complianceControls)))].sort(), [findings]);
  const frameworks = ["NCA ECC", "SAMA CSF", "ISO 27001", "PCI DSS"];

  const rows = findings.filter((f) => {
    if (sev.length && !sev.includes(f.severity)) return false;
    if (status === "OPEN_ANY" ? !["OPEN", "IN_REMEDIATION", "READY_FOR_RETEST"].includes(f.status) : status !== "ALL" && f.status !== status) return false;
    if (asset !== "ALL" && f.asset.id !== asset) return false;
    if (eng !== "ALL" && f.engagement.id !== eng) return false;
    if (control !== "ALL") {
      const c = splitList(f.complianceControls);
      if (control.startsWith("FW:") ? !c.some((x) => x.startsWith(control.slice(3))) : !c.includes(control)) return false;
    }
    if (q && !(f.title + f.ref + f.cwe + f.owasp).toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  const statusCounts = Object.fromEntries(STATUSES.map((s) => [s, findings.filter((f) => f.status === s).length]));
  const reset = () => {
    setSev([]);
    setStatus("ALL");
    setAsset("ALL");
    setEng("ALL");
    setControl("ALL");
    setQ("");
  };
  const filtered = sev.length || status !== "ALL" || asset !== "ALL" || eng !== "ALL" || control !== "ALL" || q;

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {(["ALL", ...STATUSES] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs transition-colors",
              status === s ? "border-primary/60 bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            )}
          >
            {s === "ALL" ? "All" : STATUS_LABEL[s]}
            <span className="ml-1.5 font-mono opacity-70">{s === "ALL" ? findings.length : statusCounts[s]}</span>
          </button>
        ))}
      </div>

      <div className="mb-3 flex flex-col flex-wrap gap-2 lg:flex-row lg:items-center">
        <div className="relative lg:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search title, ref, CWE…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" />
        </div>
        <div className="flex items-center gap-1 rounded-md border bg-card p-0.5">
          {SEVERITIES.map((s) => (
            <button
              key={s}
              onClick={() => setSev((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]))}
              className={cn("rounded px-2 py-1 text-xs font-medium text-muted-foreground transition-colors", sev.includes(s) && "bg-muted text-foreground")}
            >
              <span
                className={cn(
                  "mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle",
                  { CRITICAL: "bg-sev-critical", HIGH: "bg-sev-high", MEDIUM: "bg-sev-medium", LOW: "bg-sev-low", INFO: "bg-sev-info" }[s]
                )}
              />
              {SEVERITY_LABEL[s]}
            </button>
          ))}
        </div>
        <Select value={asset} onValueChange={setAsset}>
          <SelectTrigger className="lg:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All target assets</SelectItem>
            {assets.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={eng} onValueChange={setEng}>
          <SelectTrigger className="lg:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All engagements</SelectItem>
            {engagements.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={control} onValueChange={setControl}>
          <SelectTrigger className="lg:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All compliance controls</SelectItem>
            {frameworks.map((fw) => (
              <SelectItem key={fw} value={`FW:${fw}`}>
                Any {fw} control
              </SelectItem>
            ))}
            {controls.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {filtered && (
          <Button variant="ghost" size="sm" onClick={reset}>
            <FilterX /> Clear
          </Button>
        )}
        <div className="lg:ml-auto">
          <Button onClick={() => setNewOpen(true)}>
            <Sparkles /> New finding
          </Button>
        </div>
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-24">Ref</TableHead>
              <TableHead>Finding</TableHead>
              <TableHead className="w-32">Severity</TableHead>
              <TableHead className="w-36">Status</TableHead>
              <TableHead>Target asset</TableHead>
              <TableHead className="hidden xl:table-cell">Compliance</TableHead>
              <TableHead className="hidden w-28 lg:table-cell">Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((f) => (
              <TableRow key={f.id} className="cursor-pointer" onClick={() => router.push(`/findings/${f.id}`)}>
                <TableCell className="font-mono text-xs text-muted-foreground">{f.ref}</TableCell>
                <TableCell>
                  <Link href={`/findings/${f.id}`} className="font-medium hover:text-primary" onClick={(e) => e.stopPropagation()}>
                    {f.title}
                  </Link>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {f.cwe} · {f.engagement.name}
                    {f.source !== "MANUAL" && <span className="ml-1.5 rounded bg-secondary px-1 font-mono text-[10px]">{f.source}</span>}
                    {f.ticketRef && <span className="ml-1.5 font-mono text-[10px] text-primary">{f.ticketRef}</span>}
                  </div>
                </TableCell>
                <TableCell>
                  <SeverityBadge severity={f.severity} score={f.cvssScore} />
                </TableCell>
                <TableCell>
                  <StatusBadge status={f.status} />
                </TableCell>
                <TableCell className="text-sm">{f.asset.name}</TableCell>
                <TableCell className="hidden xl:table-cell">
                  <div className="flex max-w-[240px] flex-wrap gap-1">
                    {splitList(f.complianceControls)
                      .slice(0, 3)
                      .map((c) => (
                        <span key={c} className="rounded border px-1.5 text-[10px] text-muted-foreground">
                          {c}
                        </span>
                      ))}
                  </div>
                </TableCell>
                <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">{formatDate(f.updatedAt, { day: "2-digit", month: "short" })}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-12 text-center text-sm text-muted-foreground">
                  No findings match these filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Showing {rows.length} of {findings.length} findings · {role === "PENTESTER" ? "Pentester" : "Client"} view
      </p>

      <NewFindingDialog open={newOpen} onOpenChange={setNewOpen} engagements={engagements} assets={assets} />
    </>
  );
}
