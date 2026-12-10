"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Bot, Loader2, Sparkles, Wand2, FileCode2, Check } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CvssCalculator } from "./cvss-calculator";
import { createFinding } from "@/app/actions";
import { SAMPLES } from "@/lib/samples";
import type { FindingDraft } from "@/lib/ai/local-drafter";
import { cn } from "@/lib/utils";
import { useRole } from "@/components/providers";

type Opt = { id: string; name: string };

const EMPTY = {
  title: "",
  cvssVector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N",
  cwe: "",
  owasp: "",
  complianceControls: "",
  executiveSummary: "",
  description: "",
  businessImpact: "",
  poc: "",
  remediation: "",
};

export function NewFindingDialog({
  open,
  onOpenChange,
  engagements,
  assets,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  engagements: (Opt & { assetIds: string[] })[];
  assets: Opt[];
}) {
  const router = useRouter();
  const { role } = useRole();
  const [raw, setRaw] = React.useState("");
  const [drafting, setDrafting] = React.useState(false);
  const [engine, setEngine] = React.useState<string | null>(null);
  const [warning, setWarning] = React.useState<string | null>(null);
  const [source, setSource] = React.useState("MANUAL");
  const [form, setForm] = React.useState(EMPTY);
  const [engagementId, setEngagementId] = React.useState(engagements[0]?.id ?? "");
  const [assetId, setAssetId] = React.useState(engagements[0]?.assetIds[0] ?? assets[0]?.id ?? "");
  const [saving, startSave] = React.useTransition();
  const [highlight, setHighlight] = React.useState(false);

  const engAssets = assets.filter((a) => engagements.find((e) => e.id === engagementId)?.assetIds.includes(a.id));

  const draft = async () => {
    setDrafting(true);
    setWarning(null);
    try {
      const res = await fetch("/api/ai/draft-finding", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ input: raw }) });
      const data = (await res.json()) as { draft?: FindingDraft; engine?: string; warning?: string; error?: string };
      if (!data.draft) throw new Error(data.error ?? "Draft failed");
      const d = data.draft;
      setForm({
        title: d.title,
        cvssVector: d.cvssVector,
        cwe: d.cwe,
        owasp: d.owasp,
        complianceControls: d.complianceControls.join(", "),
        executiveSummary: d.executiveSummary,
        description: d.description,
        businessImpact: d.businessImpact,
        poc: d.poc,
        remediation: d.remediation,
      });
      setSource("AI_DRAFT");
      setEngine(data.engine ?? null);
      setWarning(data.warning ?? null);
      setHighlight(true);
      setTimeout(() => setHighlight(false), 1500);
    } catch (e) {
      setWarning((e as Error).message);
    } finally {
      setDrafting(false);
    }
  };

  const save = () =>
    startSave(async () => {
      const res = await createFinding({
        engagementId,
        assetId,
        ...form,
        complianceControls: form.complianceControls
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .join(","),
        source,
      });
      if (!res.ok) {
        setWarning(res.error);
        return;
      }
      onOpenChange(false);
      setForm(EMPTY);
      setRaw("");
      setEngine(null);
      router.push(`/findings/${res.id}`);
    });

  const field = (k: keyof typeof EMPTY) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value })),
  });
  const glow = highlight ? "ring-2 ring-primary/40 transition-shadow" : "transition-shadow";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl gap-0 p-0">
        <DialogHeader className="border-b p-5">
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" /> New finding
          </DialogTitle>
          <DialogDescription>Paste rough notes or raw scanner output and let the Copilot draft a structured, report-ready finding. Review everything before saving.</DialogDescription>
        </DialogHeader>
        <div className="grid lg:grid-cols-[380px_1fr]">
          {/* Copilot panel */}
          <div className="space-y-3 border-b bg-muted/20 p-5 lg:border-b-0 lg:border-r">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <Bot className="h-4 w-4 text-primary" /> AI Finding Drafter
              </span>
              {engine && (
                <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", engine === "claude" ? "bg-primary/15 text-primary" : "bg-secondary text-muted-foreground")}>
                  {engine === "claude" ? "Claude API" : "Local engine"}
                </span>
              )}
            </div>
            <Textarea
              rows={14}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder={"Paste pentester notes, an HTTP request/response, or Burp / Nuclei / Nmap / ZAP output…"}
              className="font-mono text-[11.5px] leading-relaxed"
            />
            <div className="flex flex-wrap gap-1.5">
              <span className="text-[11px] text-muted-foreground">Try a sample:</span>
              {(
                [
                  ["notes", "Notes"],
                  ["burp", "Burp XML"],
                  ["nuclei", "Nuclei JSONL"],
                  ["nmap", "Nmap XML"],
                  ["zap", "ZAP JSON"],
                ] as const
              ).map(([k, l]) => (
                <button key={k} type="button" onClick={() => setRaw(SAMPLES[k])} className="rounded border px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground">
                  {l}
                </button>
              ))}
            </div>
            <Button className="w-full" onClick={draft} disabled={drafting || raw.trim().length < 8}>
              {drafting ? <Loader2 className="animate-spin" /> : <Wand2 />} Generate structured finding
            </Button>
            {warning && <p className="rounded-md border border-amber-500/30 bg-amber-500/10 p-2 text-xs text-amber-600 dark:text-amber-300">{warning}</p>}
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Uses Claude when <code className="font-mono">ANTHROPIC_API_KEY</code> is set on the server; otherwise a deterministic local engine classifies the issue, suggests a CVSS vector, maps CWE / OWASP / NCA / SAMA controls and writes a code-level fix. Output is a draft: a human pentester must validate it.
            </p>
          </div>

          {/* Form */}
          <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Title</Label>
                <Input {...field("title")} className={glow} placeholder="e.g. IDOR in Card Limits API" />
              </div>
              <div className="space-y-1.5">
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
              <div className="space-y-1.5">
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
            </div>

            <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>CWE</Label>
                    <Input {...field("cwe")} className={cn("font-mono", glow)} placeholder="CWE-639" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>OWASP category</Label>
                    <Input {...field("owasp")} className={glow} placeholder="API1:2023 BOLA" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Compliance controls (comma separated)</Label>
                  <Input {...field("complianceControls")} className={cn("font-mono text-xs", glow)} placeholder="NCA ECC 2-2-3, SAMA CSF 3.3.5" />
                </div>
                <div className="space-y-1.5">
                  <Label>Executive summary</Label>
                  <Textarea rows={2} {...field("executiveSummary")} className={glow} />
                </div>
                <div className="space-y-1.5">
                  <Label>Technical description</Label>
                  <Textarea rows={3} {...field("description")} className={glow} />
                </div>
                <div className="space-y-1.5">
                  <Label>Business impact</Label>
                  <Textarea rows={2} {...field("businessImpact")} className={glow} />
                </div>
              </div>
              <div>
                <Label className="mb-2 block">CVSS v3.1</Label>
                <CvssCalculator vector={form.cvssVector} onChange={(v) => setForm((f) => ({ ...f, cvssVector: v }))} />
              </div>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1">
                  <FileCode2 className="h-3 w-3" /> Proof of concept
                </Label>
                <Textarea rows={9} {...field("poc")} className={cn("font-mono text-[11.5px]", glow)} />
              </div>
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1">
                  <FileCode2 className="h-3 w-3" /> Code-level fix
                </Label>
                <Textarea rows={9} {...field("remediation")} className={cn("font-mono text-[11.5px]", glow)} />
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 border-t p-4">
          <span className="text-xs text-muted-foreground">
            Will be created as <b>{role === "PENTESTER" ? "Open (validated)" : "Triage (pending pentester validation)"}</b>
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving || !form.title || !assetId || !form.description}>
              {saving ? <Loader2 className="animate-spin" /> : <Check />} Save finding
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
