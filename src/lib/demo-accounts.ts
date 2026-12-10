// Demo accounts created by prisma/seed.ts. Shared with the sign-in page so the demo flow
// stays one click away. All of them get the password in SEED_DEMO_PASSWORD.
import type { Role } from "./domain";

export type DemoAccount = {
  email: string;
  name: string;
  title: string;
  memberships: { org: "riyadhpay" | "tabuk-logistics"; role: Role }[];
};

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    email: "faisal@stryx.example",
    name: "Faisal Al-Harbi",
    title: "Lead Offensive Security Engineer, Stryx",
    memberships: [
      { org: "riyadhpay", role: "PENTESTER" },
      { org: "tabuk-logistics", role: "PENTESTER" },
    ],
  },
  { email: "noura@riyadhpay.example", name: "Noura Al-Qahtani", title: "CISO, RiyadhPay", memberships: [{ org: "riyadhpay", role: "CLIENT" }] },
  { email: "lina@stryx.example", name: "Lina Al-Mutairi", title: "Offensive Security Engineer, Stryx", memberships: [{ org: "tabuk-logistics", role: "PENTESTER" }] },
  { email: "omar@riyadhpay.example", name: "Omar Al-Shehri", title: "Payments Platform Lead, RiyadhPay", memberships: [{ org: "riyadhpay", role: "CLIENT" }] },
  { email: "khalid@tabuklogistics.example", name: "Khalid Al-Anazi", title: "IT Security Manager, Tabuk Logistics", memberships: [{ org: "tabuk-logistics", role: "CLIENT" }] },
];

export const DEFAULT_DEMO_PASSWORD = "stryx-demo-2026";
