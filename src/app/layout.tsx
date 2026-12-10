import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { Providers } from "@/components/providers";
import { TopNav } from "@/components/shell/top-nav";
import { getOptionalContext } from "@/lib/session";

export const metadata: Metadata = {
  title: "Stryx PT · Offensive Security Management",
  description: "Penetration Testing as a Service for SMEs and security teams.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getOptionalContext();
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen">
        <Providers role={ctx?.role ?? "CLIENT"} user={ctx ? { name: ctx.user.name, title: ctx.user.title, initials: ctx.user.initials, email: ctx.user.email } : null}>
          {ctx ? (
            <>
              <TopNav workspaces={ctx.workspaces} currentOrg={{ id: ctx.org.id, name: ctx.org.name, slug: ctx.org.slug, industry: ctx.org.industry }} />
              <main className="mx-auto max-w-[1440px] px-4 py-6 lg:px-6">{children}</main>
            </>
          ) : (
            <main>{children}</main>
          )}
        </Providers>
      </body>
    </html>
  );
}
