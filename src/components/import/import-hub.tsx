"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileJson, Inbox, Loader2, ShieldCheck, Sparkles, Trash2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label, Textarea } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SeverityBadge } from "@/components/badges";
import { parseScannerOutput, type Scanner } from "@/lib/scanners";
import { toTriageItem, type TriagePreview } from "@/lib/triage";
import { SAMPLES } from "@/lib/samples";
import { discardTriage, importToTriage, transitionFinding } from "@/app/actions";
import { cn, timeAgo } from "@/lib/utils";
import { useRole } from "@/components/providers";
import { NewFindingDialog } from "@/components/findings/new-finding-dialog";

type Opt = { id: string; name: string };
type TriageRow = { id: string; ref: string; title: string; severity: string; cvssScore: number; source: string; asset: string; createdAt: string };

export function ImportHub({ engagements, assets, queue }: { engagements: (Opt & { assetIds: string[] })[]; assets: Opt[]; queue: TriageRow[] }) {
  const router = useRouter();
  const { role } = useRole();
  const [raw, setRaw] = React.useState("");
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [drag, setDrag] = React.useState(false);
  const [scanner, setScanner] = React.useState<Scanner | null>(null);
  const [items, setItems] = React.useState<TriagePreview[]>([]);
  const [picked, setPicked] = React.useState<number[]>([]);
  const [engagementId, setEngagementId] = React.useState(engagements[0]?.id ?? "");
  const [assetId, setAssetId] = React.useState(engagements[0]?.assetIds[0] ?? "");
  const [pending, start] = React.useTransition();
  const [result, setResult] = React.useState<string | null>(null);
  const [drafterOpen, setDrafterOpen] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const parse = (text: string, name?: string) => {
    setRaw(text);
    setFileName(name ?? null);
    setResult(null);
    const { scanner, issues } = parseScannerOutput(text);
    setScanner(scanner);
    const mapped = issues.map(toTriageItem);
    setItems(mapped);
    setPicked(mapped.map((_, i) => i).filter((i) => mapped[i].scannerSeverity !== "INFO"));
  };

  const onFile = async (f: File) => parse(await f.text(), f.name);

  const engAssets = assets.filter((a) => engagements.find((e) => e.id === engagementId)?.assetIds.includes(a.id));

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UploadCloud className="h-4 w-4 text-primary" /> Scanner import
          </CardTitle>
          <CardDescription>Drop Burp Suite XML, Nuclei JSON/JSONL, Nmap XML or OWASP ZAP JSON/XML. Results are parsed in your browser and land in the Triage Queue for validation.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              const f = e.dataTransfer.files?.[0];
              if (f) onFile(f);
            }}
            onClick={() => inputRef.current?.click()}
            className={cn(
              "grid-bg flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
              drag ? "border-primary bg-primary/5" : "hover:border-primary/50"
            )}
          >
            <span className="grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary">
              <FileJson className="h-5 w-5" />
            </span>
            <p className="text-sm font-medium">{fileName ? fileName : "Drag & drop a scan file, or click to browse"}</p>
            <p className="text-xs text-muted-foreground">.xml · .json · .jsonl · up to 10 MB</p>
            <input ref={inputRef} type="file" accept=".xml,.json,.jsonl,.txt" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Or load a sample:</span>
            {(
              [
                ["burp", "Burp Suite XML", "burp-portal.xml"],
                ["nuclei", "Nuclei JSONL", "nuclei-cloud.jsonl"],
                ["nmap", "Nmap XML", "nmap-perimeter.xml"],
                ["zap", "OWASP ZAP JSON", "zap-portal.json"],
              ] as const
            ).map(([k, l, n]) => (
              <Button key={k} variant="outline" size="sm" onClick={() => parse(SAMPLES[k], n)}>
                {l}
              </Button>
            ))}
          </div>
          <details className="group">
            <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">Paste raw output instead</summary>
            <Textarea rows={6} className="mt-2 font-mono text-[11px]" value={raw} onChange={(e) => parse(e.target.value)} placeholder="Paste scanner output…" />
          </details>

          {scanner && (
            <div className="space-y-3 rounded-lg border">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-3 py-2">
                <span className="text-sm">
                  Detected <b>{scanner}</b> · {items.length} issues parsed · {picked.length} selected
                </span>
                {scanner === "Unknown" && <span className="text-xs text-destructive">Format not recognised.</span>}
              </div>
              {items.length > 0 && (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-8">
                          <Checkbox checked={picked.length === items.length} onCheckedChange={(v) => setPicked(v ? items.map((_, i) => i) : [])} />
                        </TableHead>
                        <TableHead>Draft vulnerability</TableHead>
                        <TableHead className="w-28">Scanner</TableHead>
                        <TableHead className="w-32">Stryx CVSS</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((it, i) => (
                        <TableRow key={i}>
                          <TableCell>
                            <Checkbox checked={picked.includes(i)} onCheckedChange={(v) => setPicked((p) => (v ? [...p, i] : p.filter((x) => x !== i)))} />
                          </TableCell>
                          <TableCell>
                            <div className="text-sm font-medium">{it.title}</div>
                            <div className="truncate font-mono text-[11px] text-muted-foreground">{it.location}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {it.cwe} · {it.owasp}
                            </div>
                          </TableCell>
                          <TableCell>
                            <SeverityBadge severity={it.scannerSeverity} />
                          </TableCell>
                          <TableCell>
                            <SeverityBadge severity={it.severity} score={it.cvssScore} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <div className="grid gap-2 border-t p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                    <div className="space-y-1">
                      <Label>Engagement</Label>
                      <Select
                        value={engagementId}
                        onValueChange={(v) => {
                          setEngagementId(v);
                          setAssetId(engagements.find((e) => e.id === v)?.assetIds[0] ?? "");
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {engagements.map((e) => (
                            <SelectItem key={e.id} value={e.id}>
                              {e.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Target asset</Label>
                      <Select value={assetId} onValueChange={setAssetId}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select asset" />
                        </SelectTrigger>
                        <SelectContent>
                          {engAssets.map((a) => (
                            <SelectItem key={a.id} value={a.id}>
                              {a.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button
                      disabled={pending || !picked.length || !assetId}
                      onClick={() =>
                        start(async () => {
                          const r = await importToTriage(
                            engagementId,
                            assetId,
                            scanner,
                            picked.map((i) => items[i])
                          );
                          if (!r.ok) {
                            setResult(r.error);
                            return;
                          }
                          setResult(`${r.created.length} draft findings sent to the Triage Queue (${r.created.join(", ")}).`);
                          setItems([]);
                          setPicked([]);
                          setScanner(null);
                          setFileName(null);
                          router.refresh();
                        })
                      }
                    >
                      {pending ? <Loader2 className="animate-spin" /> : <Inbox />} Send {picked.length} to triage
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
          {result && (
            <p className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-sm text-emerald-600 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> {result}
            </p>
          )}
        </CardContent>
      </Card>

      <div className="min-w-0 space-y-5">
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-br from-violet-600/20 via-indigo-600/10 to-transparent p-5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-primary" /> AI Pentest Copilot
            </div>
            <p className="mt-1 text-sm text-muted-foreground">Turn rough notes or a single scanner hit into a zero-fluff finding with CVSS, impact, PoC steps and a code-level fix.</p>
            <Button className="mt-3" onClick={() => setDrafterOpen(true)}>
              <Sparkles /> Open Finding Drafter
            </Button>
          </div>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Inbox className="h-4 w-4 text-violet-400" /> Triage queue
              <span className="rounded-full bg-violet-500/15 px-2 text-xs text-violet-500 dark:text-violet-300">{queue.length}</span>
            </CardTitle>
            <CardDescription>Automated results awaiting human validation. Only validated findings reach the client.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {queue.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Queue is empty.</p>}
            {queue.map((q) => (
              <div key={q.id} className="flex items-center gap-3 rounded-md border p-2.5">
                <SeverityBadge severity={q.severity} score={q.cvssScore} className="w-[92px] justify-start" />
                <Link href={`/findings/${q.id}`} className="min-w-0 flex-1 hover:text-primary">
                  <div className="truncate text-sm font-medium">{q.title}</div>
                  <div className="truncate text-[11px] text-muted-foreground">
                    <span className="font-mono">{q.ref}</span> · {q.source} · {q.asset} · {timeAgo(q.createdAt)}
                  </div>
                </Link>
                {role === "PENTESTER" ? (
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      title="Validate"
                      disabled={pending}
                      onClick={() =>
                        start(async () => {
                          await transitionFinding(q.id, "validate", "Validated from triage queue.");
                          router.refresh();
                        })
                      }
                    >
                      <ShieldCheck /> Validate
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      title="Discard as false positive"
                      disabled={pending}
                      onClick={() =>
                        start(async () => {
                          await discardTriage(q.id);
                          router.refresh();
                        })
                      }
                    >
                      <Trash2 />
                    </Button>
                  </div>
                ) : (
                  <span className="text-[11px] text-muted-foreground">Pending</span>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <NewFindingDialog open={drafterOpen} onOpenChange={setDrafterOpen} engagements={engagements} assets={assets} />
    </div>
  );
}
