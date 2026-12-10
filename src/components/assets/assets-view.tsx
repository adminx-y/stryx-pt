"use client";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bot, Cloud, Crosshair, Globe, Plus, Search, Server, Smartphone, Webhook } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EnvBadge, SeverityBadge } from "@/components/badges";
import { ASSET_TYPES, ASSET_TYPE_LABEL, CRITICALITIES, type AssetType } from "@/lib/domain";
import { ScopingWizard } from "./scoping-wizard";
import { createAsset } from "@/app/actions";
import { splitList } from "@/lib/utils";

export type AssetRow = {
  id: string;
  name: string;
  type: string;
  identifier: string;
  environment: string;
  criticality: string;
  owner: string;
  tags: string;
  openFindings: number;
  engagements: number;
};

export const ASSET_ICONS: Record<string, typeof Globe> = { WEB_APP: Globe, API: Webhook, EXTERNAL_IP: Server, CLOUD_ACCOUNT: Cloud, MOBILE_APP: Smartphone, AI_LLM: Bot };

export function AssetsView({ assets }: { assets: AssetRow[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [type, setType] = React.useState("ALL");
  const [env, setEnv] = React.useState("ALL");
  const [selected, setSelected] = React.useState<string[]>([]);
  const [wizard, setWizard] = React.useState(params.get("scope") === "new");
  const [addOpen, setAddOpen] = React.useState(false);

  const rows = assets.filter(
    (a) => (type === "ALL" || a.type === type) && (env === "ALL" || a.environment === env) && (q === "" || (a.name + a.identifier + a.tags).toLowerCase().includes(q.toLowerCase()))
  );

  return (
    <>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search name, host, tag…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" />
        </div>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All asset types</SelectItem>
            {ASSET_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {ASSET_TYPE_LABEL[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={env} onValueChange={setEnv}>
          <SelectTrigger className="sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All environments</SelectItem>
            <SelectItem value="PRODUCTION">Production</SelectItem>
            <SelectItem value="STAGING">Staging</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex gap-2 sm:ml-auto">
          <Button variant="outline" onClick={() => setAddOpen(true)}>
            <Plus /> Add asset
          </Button>
          <Button onClick={() => setWizard(true)}>
            <Crosshair /> {selected.length ? `Scope ${selected.length} selected` : "New engagement"}
          </Button>
        </div>
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-8">
                <Checkbox checked={selected.length > 0 && selected.length === rows.length} onCheckedChange={(v) => setSelected(v ? rows.map((r) => r.id) : [])} aria-label="Select all" />
              </TableHead>
              <TableHead>Asset</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Environment</TableHead>
              <TableHead>Criticality</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead className="text-right">Open findings</TableHead>
              <TableHead className="text-right">Engagements</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((a) => {
              const Icon = ASSET_ICONS[a.type] ?? Globe;
              return (
                <TableRow key={a.id} data-state={selected.includes(a.id) ? "selected" : undefined}>
                  <TableCell>
                    <Checkbox checked={selected.includes(a.id)} onCheckedChange={(v) => setSelected((s) => (v ? [...s, a.id] : s.filter((x) => x !== a.id)))} aria-label={`Select ${a.name}`} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border bg-muted/40">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                      </span>
                      <div className="min-w-0">
                        <div className="font-medium">{a.name}</div>
                        <div className="truncate font-mono text-[11px] text-muted-foreground">{a.identifier}</div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {splitList(a.tags).map((t) => (
                            <span key={t} className="rounded bg-secondary px-1.5 text-[10px] text-muted-foreground">
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{ASSET_TYPE_LABEL[a.type as AssetType]}</TableCell>
                  <TableCell>
                    <EnvBadge env={a.environment} />
                  </TableCell>
                  <TableCell>
                    <SeverityBadge severity={a.criticality} />
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{a.owner}</TableCell>
                  <TableCell className="text-right">
                    <button className="font-mono tabular-nums hover:text-primary" onClick={() => router.push(`/findings?asset=${a.id}`)}>
                      {a.openFindings}
                    </button>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{a.engagements}</TableCell>
                </TableRow>
              );
            })}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                  No assets match these filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <ScopingWizard
        assets={assets}
        open={wizard}
        preselected={selected}
        onOpenChange={(o) => {
          setWizard(o);
          if (!o && params.get("scope")) router.replace("/assets");
        }}
      />
      <AddAssetDialog open={addOpen} onOpenChange={setAddOpen} />
    </>
  );
}

function AddAssetDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [f, setF] = React.useState({ name: "", type: "WEB_APP", identifier: "", environment: "PRODUCTION", criticality: "HIGH", owner: "", tags: "" });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add asset</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Name</Label>
            <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Merchant Dashboard" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>URL / IP / identifier</Label>
            <Input className="font-mono" value={f.identifier} onChange={(e) => setF({ ...f, identifier: e.target.value })} placeholder="https://merchants.example.sa" />
          </div>
          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select value={f.type} onValueChange={(v) => setF({ ...f, type: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ASSET_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {ASSET_TYPE_LABEL[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Environment</Label>
            <Select value={f.environment} onValueChange={(v) => setF({ ...f, environment: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PRODUCTION">Production</SelectItem>
                <SelectItem value="STAGING">Staging</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Criticality</Label>
            <Select value={f.criticality} onValueChange={(v) => setF({ ...f, criticality: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CRITICALITIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c[0] + c.slice(1).toLowerCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Owner team</Label>
            <Input value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Tags (comma separated)</Label>
            <Input value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} placeholder="pci-scope, customer-data" />
          </div>
        </div>
        <DialogFooter>
          <Button
            disabled={pending || !f.name || !f.identifier}
            onClick={() =>
              start(async () => {
                await createAsset({ ...f, tags: f.tags.replace(/\s/g, "") });
                onOpenChange(false);
                setF({ ...f, name: "", identifier: "", tags: "" });
                router.refresh();
              })
            }
          >
            Add asset
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
