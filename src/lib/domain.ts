// Shared domain vocabulary. Stored as strings in SQLite; map 1:1 to Postgres enums later.

export const SEVERITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const SEVERITY_LABEL: Record<Severity, string> = {
  CRITICAL: "Critical",
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
  INFO: "Info",
};

/** Hex values used by charts and print (CSS vars are not available in SVG fills for print). */
export const SEVERITY_HEX: Record<Severity, string> = {
  CRITICAL: "#e5484d",
  HIGH: "#f76b15",
  MEDIUM: "#f5b324",
  LOW: "#3e8ef7",
  INFO: "#8b8d98",
};

export const STATUSES = ["TRIAGE", "OPEN", "IN_REMEDIATION", "READY_FOR_RETEST", "VERIFIED_FIXED", "RISK_ACCEPTED"] as const;
export type FindingStatus = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<FindingStatus, string> = {
  TRIAGE: "Triage",
  OPEN: "Open",
  IN_REMEDIATION: "In Remediation",
  READY_FOR_RETEST: "Ready for Retest",
  VERIFIED_FIXED: "Verified Fixed",
  RISK_ACCEPTED: "Risk Accepted",
};

export const OPEN_STATUSES: FindingStatus[] = ["OPEN", "IN_REMEDIATION", "READY_FOR_RETEST"];
export const CLOSED_STATUSES: FindingStatus[] = ["VERIFIED_FIXED", "RISK_ACCEPTED"];

export const ASSET_TYPES = ["WEB_APP", "API", "EXTERNAL_IP", "CLOUD_ACCOUNT", "MOBILE_APP", "AI_LLM"] as const;
export type AssetType = (typeof ASSET_TYPES)[number];
export const ASSET_TYPE_LABEL: Record<AssetType, string> = {
  WEB_APP: "Web App",
  API: "API",
  EXTERNAL_IP: "External IP",
  CLOUD_ACCOUNT: "Cloud Account",
  MOBILE_APP: "Mobile App",
  AI_LLM: "AI / LLM Endpoint",
};

export const ENVIRONMENTS = ["PRODUCTION", "STAGING"] as const;
export const ENV_LABEL: Record<string, string> = { PRODUCTION: "Prod", STAGING: "Staging" };

export const CRITICALITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;

export const APPROACHES = [
  { id: "BLACK_BOX", label: "Black Box", desc: "No prior knowledge. Simulates an external attacker." },
  { id: "GREY_BOX", label: "Grey Box", desc: "Authenticated user roles and API docs supplied." },
  { id: "WHITE_BOX", label: "White Box", desc: "Full source, architecture and credential access." },
] as const;

export const METHODOLOGIES = [
  { id: "OWASP_ASVS", label: "OWASP ASVS 4.0.3", desc: "Web application verification, L2 depth." },
  { id: "OWASP_API", label: "OWASP API Top 10 (2023)", desc: "BOLA, auth, mass assignment, SSRF." },
  { id: "NETWORK", label: "External Network", desc: "Perimeter, exposed services, TLS posture." },
  { id: "CLOUD", label: "Cloud Configuration", desc: "IAM, storage, logging, CIS benchmarks." },
  { id: "MOBILE", label: "OWASP MASVS", desc: "Mobile storage, crypto, platform interaction." },
  { id: "LLM", label: "OWASP LLM Top 10", desc: "Prompt injection, data leakage, excessive agency." },
] as const;
export const METHODOLOGY_LABEL: Record<string, string> = Object.fromEntries(METHODOLOGIES.map((m) => [m.id, m.label]));
export const APPROACH_LABEL: Record<string, string> = Object.fromEntries(APPROACHES.map((m) => [m.id, m.label]));

export const COMPLIANCE = [
  { id: "NCA_ECC", label: "NCA ECC-2:2024", desc: "Saudi National Cybersecurity Authority Essential Cybersecurity Controls." },
  { id: "SAMA_CSF", label: "SAMA CSF", desc: "Saudi Central Bank Cyber Security Framework." },
  { id: "ISO_27001", label: "ISO/IEC 27001:2022", desc: "Annex A 8.8 technical vulnerability management." },
  { id: "PCI_DSS", label: "PCI DSS v4.0.1", desc: "Requirement 11.4 penetration testing." },
] as const;
export const COMPLIANCE_LABEL: Record<string, string> = Object.fromEntries(COMPLIANCE.map((m) => [m.id, m.label]));

export const ENGAGEMENT_STATUS_LABEL: Record<string, string> = {
  SCOPING: "Scoping",
  SCHEDULED: "Scheduled",
  IN_PROGRESS: "In Progress",
  REPORTING: "Reporting",
  COMPLETED: "Completed",
};

export type Role = "PENTESTER" | "CLIENT";
export const ROLE_LABEL: Record<Role, string> = { PENTESTER: "Pentester / Red Team", CLIENT: "Client / CISO" };
export const DEMO_USERS: Record<Role, { name: string; title: string; initials: string }> = {
  PENTESTER: { name: "Faisal Al-Harbi", title: "Lead Offensive Security Engineer", initials: "FH" },
  CLIENT: { name: "Noura Al-Qahtani", title: "CISO, RiyadhPay", initials: "NQ" },
};

export function severityFromScore(score: number): Severity {
  if (score >= 9) return "CRITICAL";
  if (score >= 7) return "HIGH";
  if (score >= 4) return "MEDIUM";
  if (score > 0) return "LOW";
  return "INFO";
}
