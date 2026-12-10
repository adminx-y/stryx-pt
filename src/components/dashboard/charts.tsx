"use client";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SEVERITY_HEX, SEVERITY_LABEL, type Severity } from "@/lib/domain";

type SevRow = { severity: string; open: number; closed: number };

const tooltipStyle = {
  contentStyle: { background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12, color: "hsl(var(--popover-foreground))" },
  labelStyle: { color: "hsl(var(--muted-foreground))" },
  cursor: { fill: "hsl(var(--muted) / 0.6)" },
};

export function SeverityDistributionChart({ data, height = 240, print = false }: { data: SevRow[]; height?: number; print?: boolean }) {
  const rows = data.map((d) => ({ ...d, label: SEVERITY_LABEL[d.severity as Severity], color: SEVERITY_HEX[d.severity as Severity] }));
  const axis = print ? "#444" : "hsl(var(--muted-foreground))";
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} margin={{ top: 8, right: 8, left: -20, bottom: 0 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke={print ? "#e5e7eb" : "hsl(var(--border))"} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: axis }} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: axis }} />
        {!print && <Tooltip {...tooltipStyle} />}
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="open" name="Open" stackId="a" radius={[0, 0, 0, 0]} isAnimationActive={!print}>
          {rows.map((r) => (
            <Cell key={r.severity} fill={r.color} />
          ))}
        </Bar>
        <Bar dataKey="closed" name="Fixed / Accepted" stackId="a" radius={[4, 4, 0, 0]} isAnimationActive={!print}>
          {rows.map((r) => (
            <Cell key={r.severity} fill={r.color} fillOpacity={0.35} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SeverityDonut({ data, height = 200 }: { data: SevRow[]; height?: number }) {
  const rows = data
    .map((d) => ({ name: SEVERITY_LABEL[d.severity as Severity], value: d.open + d.closed, color: SEVERITY_HEX[d.severity as Severity] }))
    .filter((r) => r.value > 0);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={rows} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2} isAnimationActive={false} stroke="none">
          {rows.map((r) => (
            <Cell key={r.name} fill={r.color} />
          ))}
        </Pie>
        <Legend iconType="circle" iconSize={8} layout="vertical" align="right" verticalAlign="middle" wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function TopCategoriesChart({ data, height = 240 }: { data: { name: string; cwe: string; count: number }[]; height?: number }) {
  const rows = data.map((d) => ({ ...d, label: d.name.length > 34 ? d.name.slice(0, 33) + "…" : d.name }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid horizontal={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
        <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
        <YAxis type="category" dataKey="label" width={230} tickLine={false} axisLine={false} tick={{ fontSize: 11.5, fill: "hsl(var(--foreground))" }} />
        <Tooltip {...tooltipStyle} formatter={(v: number, _n, p) => [`${v} finding${v === 1 ? "" : "s"} · ${p.payload.cwe}`, "Count"]} />
        <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
