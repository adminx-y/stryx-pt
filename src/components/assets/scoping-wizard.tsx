"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Crosshair, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, Label, Textarea } from "@/components/ui/input";
import { APPROACHES, ASSET_TYPE_LABEL, COMPLIANCE, METHODOLOGIES, type AssetType } from "@/lib/domain";
import { EnvBadge, SeverityBadge } from "@/components/badges";
import { cn } from "@/lib/utils";
import { createEngagement } from "@/app/actions";

type Asset = { id: string; name: string; type: string; identifier: string; environment: string; criticality: string };

const STEPS = ["Targets", "Methodology", "Compliance", "Rules & window", "Review"];

const DEFAULT_ROE = `- No denial-of-service, volumetric or destructive testing.
- Production testing limited to the agreed window; staging available 24/7.
- Social engineering and physical testing are out of scope.
- Critical findings are reported to the client contact within 4 hours of validation.
- Test data only. No real customer data may be exfiltrated beyond proof of access.`;

function addDays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export function ScopingWizard({ assets, open, onOpenChange, preselected = [] }: { assets: Asset[]; open: boolean; onOpenChange: (o: boolean) => void; preselected?: string[] }) {
  const router = useRouter();
  const [step, setStep] = React.useState(0);
  const [pending, startTransition] = React.useTransition();
  const [done, setDone] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({
    name: "",
    assetIds: preselected,
    testingApproach: "GREY_BOX",
    methodologies: ["OWASP_ASVS", "OWASP_API"] as string[],
    complianceTargets: ["NCA_ECC", "SAMA_CSF"] as string[],
    rulesOfEngagement: DEFAULT_ROE,
    startDate: addDays(7),
    endDate: addDays(21),
    windowHours: "22:00–06:00 AST (Sun–Thu)",
    contactName: "SOC on-call · +966 11 000 0000",
  });

  React.useEffect(() => {
    if (open) {
      setStep(0);
      setDone(null);
      setForm((f) => ({ ...f, assetIds: preselected.length ? preselected : f.assetIds }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toggle = (key: "assetIds" | "methodologies" | "complianceTargets", id: string) =>
    setForm((f) => ({ ...f, [key]: f[key].includes(id) ? f[key].filter((x) => x !== id) : [...f[key], id] }));

  const canNext = [form.assetIds.length > 0, form.methodologies.length > 0, form.complianceTargets.length > 0, !!form.startDate && !!form.endDate && form.endDate >= form.startDate, form.name.trim().length > 2][step];

  const submit = () =>
    startTransition(async () => {
      const res = await createEngagement({
        name: form.name,
        assetIds: form.assetIds,
        testingApproach: form.testingApproach,
        methodologies: form.methodologies,
        complianceTargets: form.complianceTargets,
        rulesOfEngagement: `Testing window: ${form.windowHours}\n${form.rulesOfEngagement}`,
        startDate: form.startDate,
        endDate: form.endDate,
        contactName: form.contactName,
      });
      if (!res.ok) {
        window.console.error(res.error);
        return;
      }
      setDone(res.code);
      router.refresh();
    });

  const selectedAssets = assets.filter((a) => form.assetIds.includes(a.id));
  const testDays = Math.max(1, Math.round((new Date(form.endDate).getTime() - new Date(form.startDate).getTime()) / 86400000));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl gap-0 p-0">
        <DialogHeader className="border-b p-6 pb-4">
          <DialogTitle className="flex items-center gap-2">
            <Crosshair className="h-5 w-5 text-primary" /> New engagement scoping
          </DialogTitle>
          <DialogDescription>Define targets, methodology, compliance objectives and rules of engagement.</DialogDescription>
          <ol className="mt-4 flex items-center gap-1">
            {STEPS.map((s, i) => (
              <li key={s} className="flex flex-1 items-center gap-2">
                <span
                  className={cn(
                    "grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[11px] font-semibold",
                    i < step && "border-primary bg-primary text-primary-foreground",
                    i === step && "border-primary text-primary",
                    i > step && "text-muted-foreground"
                  )}
                >
                  {i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span className={cn("hidden text-xs sm:inline", i === step ? "font-medium" : "text-muted-foreground")}>{s}</span>
                {i < STEPS.length - 1 && <span className={cn("h-px flex-1", i < step ? "bg-primary" : "bg-border")} />}
              </li>
            ))}
          </ol>
        </DialogHeader>

        <div className="min-h-[340px] p-6">
          {done ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 py-10 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-emerald-500/15 text-emerald-500">
                <Check className="h-6 w-6" />
              </span>
              <h3 className="text-lg font-semibold">Engagement {done} created</h3>
              <p className="max-w-md text-sm text-muted-foreground">
                {form.name} is scoped against {form.assetIds.length} assets for {form.complianceTargets.length} compliance frameworks. The red team has been notified to confirm the window.
              </p>
              <div className="mt-2 flex gap-2">
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  Close
                </Button>
                <Button
                  onClick={() => {
                    onOpenChange(false);
                    router.push("/engagements");
                  }}
                >
                  View engagements
                </Button>
              </div>
            </div>
          ) : step === 0 ? (
            <div className="space-y-2">
              <p className="mb-3 text-sm text-muted-foreground">Select the assets in scope. {form.assetIds.length} selected.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {assets.map((a) => {
                  const on = form.assetIds.includes(a.id);
                  return (
                    <label key={a.id} className={cn("flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors", on ? "border-primary/60 bg-primary/5" : "hover:bg-muted/40")}>
                      <Checkbox checked={on} onCheckedChange={() => toggle("assetIds", a.id)} className="mt-0.5" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">{a.name}</span>
                          <EnvBadge env={a.environment} />
                        </span>
                        <span className="block truncate font-mono text-[11px] text-muted-foreground">{a.identifier}</span>
                        <span className="mt-1 flex items-center gap-1.5">
                          <span className="text-[11px] text-muted-foreground">{ASSET_TYPE_LABEL[a.type as AssetType]}</span>
                          <SeverityBadge severity={a.criticality} className="px-1.5 py-0 text-[10px]" />
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : step === 1 ? (
            <div className="space-y-5">
              <div>
                <Label>Testing approach</Label>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {APPROACHES.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, testingApproach: a.id }))}
                      className={cn("rounded-lg border p-3 text-left transition-colors", form.testingApproach === a.id ? "border-primary/60 bg-primary/5" : "hover:bg-muted/40")}
                    >
                      <div className="text-sm font-medium">{a.label}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{a.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label>Test methodology</Label>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {METHODOLOGIES.map((m) => {
                    const on = form.methodologies.includes(m.id);
                    return (
                      <label key={m.id} className={cn("flex cursor-pointer items-start gap-3 rounded-lg border p-3", on ? "border-primary/60 bg-primary/5" : "hover:bg-muted/40")}>
                        <Checkbox checked={on} onCheckedChange={() => toggle("methodologies", m.id)} className="mt-0.5" />
                        <span>
                          <span className="block text-sm font-medium">{m.label}</span>
                          <span className="block text-xs text-muted-foreground">{m.desc}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : step === 2 ? (
            <div>
              <p className="mb-3 text-sm text-muted-foreground">Findings will be mapped to these control frameworks and the report formatted for audit submission.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {COMPLIANCE.map((c) => {
                  const on = form.complianceTargets.includes(c.id);
                  return (
                    <label key={c.id} className={cn("flex cursor-pointer items-start gap-3 rounded-lg border p-4", on ? "border-primary/60 bg-primary/5" : "hover:bg-muted/40")}>
                      <Checkbox checked={on} onCheckedChange={() => toggle("complianceTargets", c.id)} className="mt-0.5" />
                      <span>
                        <span className="block text-sm font-semibold">{c.label}</span>
                        <span className="block text-xs text-muted-foreground">{c.desc}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : step === 3 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sd">Start date</Label>
                <Input id="sd" type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ed">End date</Label>
                <Input id="ed" type="date" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wh">Daily testing window</Label>
                <Input id="wh" value={form.windowHours} onChange={(e) => setForm((f) => ({ ...f, windowHours: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ec">Emergency contact</Label>
                <Input id="ec" value={form.contactName} onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="roe">Rules of engagement</Label>
                <Textarea id="roe" rows={6} className="font-mono text-xs" value={form.rulesOfEngagement} onChange={(e) => setForm((f) => ({ ...f, rulesOfEngagement: e.target.value }))} />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="nm">Engagement name</Label>
                <Input id="nm" autoFocus placeholder="e.g. Q1 2027 External Perimeter Test" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              </div>
              <dl className="grid gap-3 rounded-lg border bg-muted/30 p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Targets</dt>
                  <dd>{selectedAssets.map((a) => a.name).join(", ")}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Approach</dt>
                  <dd>{APPROACHES.find((a) => a.id === form.testingApproach)?.label}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Methodology</dt>
                  <dd>{form.methodologies.map((m) => METHODOLOGIES.find((x) => x.id === m)?.label).join(", ")}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Compliance</dt>
                  <dd>{form.complianceTargets.map((m) => COMPLIANCE.find((x) => x.id === m)?.label).join(", ")}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Window</dt>
                  <dd>
                    {form.startDate} → {form.endDate} ({testDays} days) · {form.windowHours}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Estimated effort</dt>
                  <dd>
                    {Math.max(3, selectedAssets.length * (form.testingApproach === "WHITE_BOX" ? 5 : 4))} tester-days ·{" "}
                    {selectedAssets.some((a) => a.environment === "PRODUCTION") ? "includes production" : "staging only"}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>

        {!done && (
          <div className="flex items-center justify-between border-t p-4">
            <Button variant="ghost" onClick={() => (step === 0 ? onOpenChange(false) : setStep(step - 1))}>
              <ChevronLeft /> {step === 0 ? "Cancel" : "Back"}
            </Button>
            {step < STEPS.length - 1 ? (
              <Button onClick={() => setStep(step + 1)} disabled={!canNext}>
                Continue <ChevronRight />
              </Button>
            ) : (
              <Button onClick={submit} disabled={!canNext || pending}>
                {pending ? <Loader2 className="animate-spin" /> : <Check />} Create engagement
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
