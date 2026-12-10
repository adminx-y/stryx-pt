// Vulnerability knowledge base used by the local (offline) AI drafter and scanner import.
// Each class carries a default CVSS vector, taxonomy mapping, compliance controls and a code-level fix.

export type VulnClass = {
  id: string;
  match: RegExp;
  title: (ctx: Ctx) => string;
  vector: string;
  cwe: string;
  owasp: string;
  controls: string[];
  summary: (ctx: Ctx) => string;
  impact: string;
  fix: string;
};

export type Ctx = { endpoint?: string; param?: string; host?: string; method?: string };

const at = (c: Ctx, fallback = "the affected endpoint") => (c.endpoint ? `\`${c.method ? c.method + " " : ""}${c.endpoint}\`` : fallback);

export const VULN_CLASSES: VulnClass[] = [
  {
    id: "sqli",
    match: /sql\s*injection|sqli\b|union\s+select|pg_sleep|sleep\(\d|waitfor\s+delay|sqlmap|'\s*or\s*'?1'?\s*=\s*'?1/i,
    title: (c) => `SQL Injection in ${c.param ? `\`${c.param}\` Parameter of ` : ""}${c.endpoint ?? "Application Endpoint"}`,
    vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",
    cwe: "CWE-89",
    owasp: "A03:2021 Injection",
    controls: ["NCA ECC 2-15-3", "SAMA CSF 3.3.6", "ISO 27001 A.8.28", "PCI DSS 6.2.4"],
    summary: (c) => `User input${c.param ? ` in the \`${c.param}\` parameter` : ""} reaches a database query without parameterisation at ${at(c)}, allowing an attacker to read or modify database contents.`,
    impact: "Full read/write access to the backing database, including customer PII and credentials; potential pivot to the host depending on DB privileges. Reportable data breach under PDPL.",
    fix: `// Use bound parameters — never string concatenation
const rows = await db.query(
  "SELECT id, name FROM merchants WHERE name ILIKE $1 LIMIT 25",
  [\`%\${input}%\`]
);
// Run the service under a least-privilege, read-only DB role.`,
  },
  {
    id: "bola",
    match: /\bidor\b|\bbola\b|object[\s-]level\s+auth|insecure\s+direct\s+object|another\s+(user|customer|tenant)|other\s+(users|customers|tenants)|changing\s+the\s+(id|account|user)/i,
    title: (c) => `Broken Object Level Authorization (IDOR) in ${c.endpoint ?? "API Endpoint"}`,
    vector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:N",
    cwe: "CWE-639",
    owasp: "API1:2023 Broken Object Level Authorization",
    controls: ["NCA ECC 2-2-3", "SAMA CSF 3.3.5", "PCI DSS 7.2.1"],
    summary: (c) => `${at(c)} returns or modifies objects belonging to other users because the server does not verify that the caller owns the requested ${c.param ? `\`${c.param}\`` : "identifier"}.`,
    impact: "Horizontal privilege escalation across all customer records; unauthorised disclosure or modification of financial data at scale.",
    fix: `// Enforce ownership on every object-scoped route
const obj = await repo.findFirst({ where: { id: req.params.id, ownerId: req.user.sub } });
if (!obj) return res.status(404).end();
// Prefer opaque UUIDs over sequential IDs and add a two-user authz test to CI.`,
  },
  {
    id: "xss",
    match: /\bxss\b|cross[\s-]site\s+scripting|<script|onerror\s*=|javascript:|alert\(/i,
    title: (c) => `Cross-Site Scripting via ${c.param ? `\`${c.param}\`` : "User Input"} in ${c.endpoint ?? "Web Application"}`,
    vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N",
    cwe: "CWE-79",
    owasp: "A03:2021 Injection",
    controls: ["NCA ECC 2-15-3", "SAMA CSF 3.3.6"],
    summary: (c) => `Attacker-controlled input${c.param ? ` in \`${c.param}\`` : ""} is rendered without output encoding at ${at(c)}, allowing script execution in victims' browsers.`,
    impact: "Session hijacking, credential phishing in a trusted origin and unauthorised actions performed as the victim.",
    fix: `// Render as text; React escapes by default
<span>{value}</span>
// If HTML is required: DOMPurify.sanitize(value, { USE_PROFILES: { html: true } })
// Add a nonce-based Content-Security-Policy and HttpOnly session cookies.`,
  },
  {
    id: "jwt",
    match: /\bjwt\b|hs256|alg["']?\s*:\s*["']?none|token\s+forg|hashcat.*16500|weak\s+(signing\s+)?secret/i,
    title: () => "Weak JWT Signing Configuration Allows Token Forgery",
    vector: "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:N",
    cwe: "CWE-347",
    owasp: "API2:2023 Broken Authentication",
    controls: ["NCA ECC 2-8-3", "SAMA CSF 3.3.9", "PCI DSS 8.3.2"],
    summary: () => "JSON Web Tokens can be forged because the signing key is weak or signature validation is not enforced.",
    impact: "Complete authentication bypass, including impersonation of administrative users.",
    fix: `// Asymmetric signing with managed keys; pin algorithms
const { payload } = await jwtVerify(token, JWKS, { algorithms: ["ES256"], issuer, audience });
// Store keys in KMS/HSM, rotate, and reject "none"/HS* on verifiers.`,
  },
  {
    id: "bucket",
    match: /\bs3\b|bucket|blob\s+container|storage\s+account|no-sign-request|gcs\b|publicly\s+(readable|listable)/i,
    title: (c) => `Publicly Accessible Cloud Storage${c.host ? ` (${c.host})` : ""}`,
    vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N",
    cwe: "CWE-732",
    owasp: "A05:2021 Security Misconfiguration",
    controls: ["NCA ECC 4-2-3", "NCA ECC 2-7-3", "SAMA CSF 3.3.8", "ISO 27001 A.8.12"],
    summary: () => "A cloud storage container allows anonymous listing or reading of objects.",
    impact: "Exposure of stored documents and backups to anyone on the internet; likely regulatory breach notification.",
    fix: `resource "aws_s3_account_public_access_block" "this" {
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
# Enable SSE-KMS, access logging and CloudTrail data events.`,
  },
  {
    id: "ssrf",
    match: /\bssrf\b|server[\s-]side\s+request|169\.254\.169\.254|metadata\s+(service|endpoint)|imds/i,
    title: (c) => `Server-Side Request Forgery in ${c.param ? `\`${c.param}\` of ` : ""}${c.endpoint ?? "URL Fetcher"}`,
    vector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:C/C:H/I:L/A:N",
    cwe: "CWE-918",
    owasp: "API7:2023 Server Side Request Forgery",
    controls: ["NCA ECC 2-15-3", "NCA ECC 4-2-3", "SAMA CSF 3.3.6"],
    summary: (c) => `${at(c)} fetches attacker-supplied URLs from the server, reaching internal services and cloud metadata.`,
    impact: "Theft of cloud IAM credentials via the metadata service and access to internal-only systems.",
    fix: `// Allowlist destinations and block private ranges after DNS resolution
const url = new URL(input);
if (!ALLOWED_HOSTS.has(url.hostname)) throw new Error("blocked");
const ip = await resolve(url.hostname);
if (isPrivate(ip)) throw new Error("blocked");
// Enforce IMDSv2 (HttpTokens=required) on all instances.`,
  },
  {
    id: "ratelimit",
    match: /rate[\s-]?limit|brute[\s-]?forc|\botp\b|lockout|credential\s+stuffing|unlimited\s+attempts/i,
    title: (c) => `Missing Rate Limiting on ${c.endpoint ?? "Authentication Endpoint"}`,
    vector: "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:N/A:N",
    cwe: "CWE-307",
    owasp: "API4:2023 Unrestricted Resource Consumption",
    controls: ["NCA ECC 2-2-3", "SAMA CSF 3.3.5", "PCI DSS 8.3.4"],
    summary: (c) => `${at(c)} accepts unlimited attempts, allowing brute force of credentials or one-time codes.`,
    impact: "Account takeover and MFA bypass; resource exhaustion.",
    fix: `const n = await redis.incr(\`auth:\${key}\`);
if (n === 1) await redis.expire(\`auth:\${key}\`, 600);
if (n > 5) throw new TooManyRequests();`,
  },
  {
    id: "tls",
    match: /tls\s*v?1\.[01]\b|sslv[23]|weak\s+cipher|ssl-enum-ciphers|_cbc_sha\b|sweet32|beast/i,
    title: (c) => `Deprecated TLS Protocols Enabled${c.host ? ` on ${c.host}` : ""}`,
    vector: "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:L/I:N/A:N",
    cwe: "CWE-326",
    owasp: "A02:2021 Cryptographic Failures",
    controls: ["NCA ECC 2-8-3", "SAMA CSF 3.3.9", "PCI DSS 4.2.1"],
    summary: () => "The service negotiates TLS 1.0/1.1 or weak cipher suites.",
    impact: "Weakened transport confidentiality and non-compliance with PCI DSS and NCA cryptography standards.",
    fix: `ssl_protocols TLSv1.2 TLSv1.3;
ssl_ciphers ECDHE+AESGCM:ECDHE+CHACHA20;
ssl_prefer_server_ciphers on;`,
  },
  {
    id: "prompt",
    match: /prompt\s+injection|jailbreak|system\s+prompt|\bllm\b|ignore\s+(all\s+)?previous\s+instructions/i,
    title: (c) => `Prompt Injection in ${c.endpoint ?? "LLM Assistant"}`,
    vector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:L/A:N",
    cwe: "CWE-1427",
    owasp: "LLM01:2025 Prompt Injection",
    controls: ["NCA ECC 2-3-3", "SAMA CSF 3.3.6", "ISO 27001 A.8.26"],
    summary: () => "Crafted instructions override the assistant's guardrails, causing it to disclose data or invoke tools outside the user's authorization.",
    impact: "Data leakage across users and unauthorised tool actions performed by the model.",
    fix: `// Authorize inside tools using the end-user identity, not the prompt
export async function tool(args, ctx: { userId: string }) {
  return repo.findFirst({ where: { id: args.id, ownerId: ctx.userId } });
}
// Treat model output as untrusted; add an injection eval suite to CI.`,
  },
  {
    id: "cors",
    match: /\bcors\b|access-control-allow-origin|access-control-allow-credentials/i,
    title: () => "Permissive CORS Policy Reflects Arbitrary Origins with Credentials",
    vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:H/I:N/A:N",
    cwe: "CWE-942",
    owasp: "A05:2021 Security Misconfiguration",
    controls: ["NCA ECC 2-15-3", "SAMA CSF 3.3.6"],
    summary: () => "The API reflects any Origin header and allows credentials, letting malicious sites read authenticated responses.",
    impact: "Cross-origin theft of customer data from logged-in users.",
    fix: `app.use(cors({ origin: ["https://portal.example.sa"], credentials: true }));`,
  },
  {
    id: "service",
    match: /\bexposed\s+(redis|mongodb|elasticsearch|memcached|ms-wbt-server|microsoft-ds|ftp|telnet|mysql|postgresql|vnc)\b|\bopen\b[\s\S]{0,40}\b(redis|mongodb|elasticsearch|memcached|telnet|mysql|postgresql)\b/i,
    title: (c) => `Sensitive Service Exposed to the Internet${c.host ? ` (${c.host})` : ""}`,
    vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:L/A:L",
    cwe: "CWE-668",
    owasp: "A05:2021 Security Misconfiguration",
    controls: ["NCA ECC 2-5-3", "SAMA CSF 3.3.8"],
    summary: () => "A management or data service is reachable from the internet.",
    impact: "Direct attack surface for credential attacks and data access.",
    fix: `# Restrict to private networks / VPN
aws ec2 revoke-security-group-ingress --group-id sg-xxx --protocol tcp --port 6379 --cidr 0.0.0.0/0`,
  },
  {
    id: "headers",
    match: /security\s+headers?|content-security-policy|\bcsp\b|\bhsts\b|strict-transport|x-frame-options|clickjack/i,
    title: () => "Missing HTTP Security Headers",
    vector: "CVSS:3.1/AV:N/AC:H/PR:N/UI:R/S:U/C:N/I:L/A:N",
    cwe: "CWE-693",
    owasp: "A05:2021 Security Misconfiguration",
    controls: ["NCA ECC 2-15-3"],
    summary: () => "Recommended browser security headers are absent.",
    impact: "Reduced defence-in-depth against XSS, clickjacking and downgrade attacks.",
    fix: `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
Content-Security-Policy: default-src 'self'; object-src 'none'; frame-ancestors 'none'`,
  },
];

export const GENERIC_CLASS: VulnClass = {
  id: "generic",
  match: /.^/,
  title: (c) => `Security Weakness in ${c.endpoint ?? c.host ?? "Target Application"}`,
  vector: "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:L/A:N",
  cwe: "CWE-284",
  owasp: "A01:2021 Broken Access Control",
  controls: ["NCA ECC 2-10-3"],
  summary: () => "The tester observed behaviour that violates the application's expected security controls.",
  impact: "To be refined by the pentester based on data sensitivity and exploitability.",
  fix: "// Describe the code-level fix here.",
};

export function classify(text: string): VulnClass {
  return VULN_CLASSES.find((v) => v.match.test(text)) ?? GENERIC_CLASS;
}

export function extractContext(text: string): Ctx {
  const req = text.match(/\b(GET|POST|PUT|PATCH|DELETE)\s+(\/[^\s?"']*)/);
  const url = text.match(/https?:\/\/([^\s/"'<>]+)(\/[^\s?"'<>]*)?/);
  const STOP = new Set(["the", "a", "an", "this", "that", "same", "query", "body", "url", "json", "following", "vulnerable"]);
  const named = [...text.matchAll(/\b([A-Za-z_]\w*)\s+parameter\b/gi)].map((m) => m[1]).find((w) => !STOP.has(w.toLowerCase()));
  const kv = text.match(/\bparam(?:eter)?\s*[:=]\s*[`'"]?([A-Za-z_][\w.-]*)/i)?.[1];
  const qs = text.match(/[?&]([A-Za-z_]\w*)=/)?.[1];
  const param = { 1: named ?? kv ?? qs };
  const ip = text.match(/\b(\d{1,3}(?:\.\d{1,3}){3})\b/);
  const hostHeader = text.match(/^Host:\s*(\S+)/im);
  return {
    method: req?.[1],
    endpoint: req?.[2] ?? (url?.[2] && url[2] !== "/" ? url[2] : undefined),
    param: param?.[1],
    host: hostHeader?.[1] ?? url?.[1] ?? ip?.[1],
  };
}
