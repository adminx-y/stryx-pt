// Scanner output parsers (Burp Suite XML, Nuclei JSON/JSONL, Nmap XML, OWASP ZAP JSON/XML).
// Regex-based so they run identically in the browser preview and on the server.
import type { Severity } from "./domain";

export type Scanner = "Burp Suite" | "Nuclei" | "Nmap" | "OWASP ZAP" | "Unknown";

export type ParsedIssue = {
  title: string;
  severity: Severity;
  location: string;
  description: string;
  evidence: string;
  remediation: string;
  cwe?: string;
  confidence?: string;
};

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
const tag = (xml: string, name: string) => {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? decode(m[1]) : "";
};
const attr = (xml: string, name: string) => xml.match(new RegExp(`${name}="([^"]*)"`, "i"))?.[1] ?? "";
const strip = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

function normSeverity(s: string | number | undefined): Severity {
  const v = String(s ?? "").toLowerCase();
  if (v === "critical" || v === "4") return "CRITICAL";
  if (v === "high" || v === "3") return "HIGH";
  if (v === "medium" || v === "2") return "MEDIUM";
  if (v === "low" || v === "1") return "LOW";
  return "INFO";
}

export function detectScanner(raw: string): Scanner {
  const t = raw.trimStart();
  if (/<issues\b[^>]*burpVersion|<issue>\s*<serialNumber>/i.test(t)) return "Burp Suite";
  if (/<nmaprun\b/i.test(t)) return "Nmap";
  if (/"@programName"\s*:\s*"ZAP"|<OWASPZAPReport|"alerts"\s*:\s*\[/i.test(t)) return "OWASP ZAP";
  if (/"template-id"|"templateID"/i.test(t)) return "Nuclei";
  return "Unknown";
}

function parseBurp(raw: string): ParsedIssue[] {
  return [...raw.matchAll(/<issue>([\s\S]*?)<\/issue>/gi)].map(([, x]) => {
    const req = tag(x, "request");
    const reqDecoded = /base64="true"/i.test(x) && typeof atob !== "undefined" ? safeB64(req) : req;
    return {
      title: tag(x, "name"),
      severity: normSeverity(tag(x, "severity")),
      location: `${tag(x, "host")}${tag(x, "path")}`,
      description: strip(tag(x, "issueDetail") || tag(x, "issueBackground")),
      evidence: reqDecoded || tag(x, "location"),
      remediation: strip(tag(x, "remediationBackground") || tag(x, "remediationDetail")),
      cwe: (tag(x, "vulnerabilityClassifications").match(/CWE-\d+/) ?? [])[0],
      confidence: tag(x, "confidence"),
    };
  });
}

function safeB64(s: string) {
  try {
    return atob(s);
  } catch {
    return s;
  }
}

function parseNuclei(raw: string): ParsedIssue[] {
  let items: Record<string, unknown>[] = [];
  const t = raw.trim();
  try {
    const j = JSON.parse(t);
    items = Array.isArray(j) ? j : [j];
  } catch {
    items = t
      .split(/\n+/)
      .filter(Boolean)
      .map((l) => {
        try {
          return JSON.parse(l);
        } catch {
          return null;
        }
      })
      .filter(Boolean) as Record<string, unknown>[];
  }
  return items.map((it) => {
    const info = (it.info ?? {}) as Record<string, unknown>;
    const cls = (info.classification ?? {}) as Record<string, unknown>;
    const cwe = Array.isArray(cls["cwe-id"]) ? String((cls["cwe-id"] as string[])[0]).toUpperCase() : undefined;
    return {
      title: String(info.name ?? it["template-id"] ?? "Nuclei finding"),
      severity: normSeverity(info.severity as string),
      location: String(it["matched-at"] ?? it.host ?? ""),
      description: String(info.description ?? `Matched template ${it["template-id"]}.`),
      evidence: String(it.request ?? it["curl-command"] ?? `template: ${it["template-id"]}\nmatched-at: ${it["matched-at"]}\nextracted: ${JSON.stringify(it["extracted-results"] ?? [])}`),
      remediation: String(info.remediation ?? ""),
      cwe,
    };
  });
}

function parseNmap(raw: string): ParsedIssue[] {
  const out: ParsedIssue[] = [];
  for (const [, host] of raw.matchAll(/<host\b[\s\S]*?>([\s\S]*?)<\/host>/gi)) {
    const addr = attr(host.match(/<address\b[^>]*>/i)?.[0] ?? "", "addr");
    for (const [portXml] of host.matchAll(/<port\b[\s\S]*?<\/port>/gi)) {
      if (!/state="open"/i.test(portXml)) continue;
      const portid = attr(portXml, "portid");
      const proto = attr(portXml, "protocol");
      const svc = portXml.match(/<service\b[^>]*>/i)?.[0] ?? "";
      const name = attr(svc, "name");
      const product = [attr(svc, "product"), attr(svc, "version")].filter(Boolean).join(" ");
      const scripts = [...portXml.matchAll(/<script\b[^>]*id="([^"]+)"[^>]*output="([^"]*)"/gi)].map((m) => `${m[1]}:\n${decode(m[2])}`);
      const risky = /^(redis|mongodb|mysql|postgresql|ms-sql|elasticsearch|memcached|ms-wbt-server|microsoft-ds|telnet|ftp|vnc)$/i.test(name);
      const weakTls = scripts.some((s) => /TLSv1\.[01]/.test(s));
      out.push({
        title: weakTls ? `Deprecated TLS protocols on ${addr}:${portid}` : risky ? `Exposed ${name} service on ${addr}:${portid}` : `Open port ${portid}/${proto} (${name || "unknown"})`,
        severity: weakTls ? "LOW" : risky ? "HIGH" : "INFO",
        location: `${addr}:${portid}/${proto}`,
        description: `${name || "Unknown service"}${product ? ` (${product})` : ""} is reachable on ${addr}:${portid}/${proto}.`,
        evidence: `$ nmap -sV -p ${portid} ${addr}\nPORT     STATE SERVICE VERSION\n${portid}/${proto} open  ${name} ${product}${scripts.length ? "\n| " + scripts.join("\n| ") : ""}`,
        remediation: risky ? "Restrict the service to internal networks or VPN and require authentication." : weakTls ? "Disable TLS 1.0/1.1." : "Confirm the service is required and hardened.",
      });
    }
  }
  return out;
}

function parseZap(raw: string): ParsedIssue[] {
  const t = raw.trim();
  if (t.startsWith("{")) {
    try {
      const j = JSON.parse(t);
      const sites = Array.isArray(j.site) ? j.site : [j.site ?? j];
      return sites.flatMap((site: Record<string, unknown>) =>
        ((site.alerts as Record<string, unknown>[]) ?? []).map((a) => {
          const inst = ((a.instances as Record<string, string>[]) ?? [])[0] ?? {};
          return {
            title: String(a.alert ?? a.name),
            severity: normSeverity(Number(a.riskcode)),
            location: `${inst.method ?? "GET"} ${inst.uri ?? site["@name"] ?? ""}`,
            description: strip(String(a.desc ?? "")),
            evidence: `${inst.method ?? "GET"} ${inst.uri ?? ""}\n${inst.param ? `param: ${inst.param}\n` : ""}${inst.attack ? `attack: ${inst.attack}\n` : ""}${inst.evidence ? `evidence: ${inst.evidence}` : ""}`.trim(),
            remediation: strip(String(a.solution ?? "")),
            cwe: a.cweid ? `CWE-${a.cweid}` : undefined,
            confidence: String(a.confidence ?? ""),
          };
        })
      );
    } catch {
      return [];
    }
  }
  return [...t.matchAll(/<alertitem>([\s\S]*?)<\/alertitem>/gi)].map(([, x]) => ({
    title: tag(x, "alert"),
    severity: normSeverity(Number(tag(x, "riskcode"))),
    location: tag(x, "uri"),
    description: strip(tag(x, "desc")),
    evidence: tag(x, "evidence") || tag(x, "attack"),
    remediation: strip(tag(x, "solution")),
    cwe: tag(x, "cweid") ? `CWE-${tag(x, "cweid")}` : undefined,
  }));
}

export function parseScannerOutput(raw: string): { scanner: Scanner; issues: ParsedIssue[] } {
  const scanner = detectScanner(raw);
  const issues =
    scanner === "Burp Suite" ? parseBurp(raw) : scanner === "Nuclei" ? parseNuclei(raw) : scanner === "Nmap" ? parseNmap(raw) : scanner === "OWASP ZAP" ? parseZap(raw) : [];
  return { scanner, issues: issues.filter((i) => i.title) };
}
