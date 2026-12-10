import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { Providers } from "@/components/providers";
import { TopNav } from "@/components/shell/top-nav";
import { prisma } from "@/lib/db";
import { getCurrentOrg, getRole } from "@/lib/session";

export const metadata: Metadata = {
  title: "Stryx PT · Offensive Security Management",
  description: "Penetration Testing as a Service for SMEs and security teams.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [role, org, orgs] = await Promise.all([
    getRole(),
    getCurrentOrg(),
    prisma.organization.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true, slug: true, industry: true } }),
  ]);
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen">
        <Providers initialRole={role}>
          <TopNav orgs={orgs} currentOrg={{ id: org.id, name: org.name, slug: org.slug, industry: org.industry }} />
          <main className="mx-auto max-w-[1440px] px-4 py-6 lg:px-6">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
