import { redirect } from "next/navigation";
import { Crosshair } from "lucide-react";
import { auth } from "@/auth";
import { getOptionalContext } from "@/lib/session";
import { DEFAULT_DEMO_PASSWORD, DEMO_ACCOUNTS } from "@/lib/demo-accounts";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/app/actions";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in · Stryx PT" };

const ORG_NAME: Record<string, string> = { riyadhpay: "RiyadhPay", "tabuk-logistics": "Tabuk" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  if (await getOptionalContext()) redirect("/");
  const session = await auth();
  const { callbackUrl } = await searchParams;
  let next = "/";
  try {
    // Auth.js passes an absolute callbackUrl; keep only its path so it cannot leave the site.
    const u = new URL(callbackUrl ?? "/", "http://local");
    next = u.pathname + u.search;
  } catch {}

  const demo =
    process.env.STRYX_SHOW_DEMO_ACCOUNTS === "true"
      ? {
          password: process.env.SEED_DEMO_PASSWORD || DEFAULT_DEMO_PASSWORD,
          accounts: DEMO_ACCOUNTS.map((a) => ({
            email: a.email,
            name: a.name,
            title: a.title,
            pentester: a.memberships.some((m) => m.role === "PENTESTER"),
            roles: a.memberships.map((m) => `${m.role === "PENTESTER" ? "Pentester" : "Client"} · ${ORG_NAME[m.org]}`).join(", "),
          })),
        }
      : null;

  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-[0_0_20px_-4px] shadow-violet-500/60">
            <Crosshair className="h-4 w-4" />
          </span>
          <span className="text-lg font-semibold tracking-tight">
            Stryx <span className="text-muted-foreground">PT</span>
          </span>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          {session?.user ? (
            <div className="space-y-4">
              <h1 className="text-xl font-semibold tracking-tight">No workspace yet</h1>
              <p className="text-sm text-muted-foreground">
                You are signed in as {session.user.email}, but your account is not a member of any workspace. Ask a Stryx admin to add you.
              </p>
              <form action={signOutAction}>
                <Button type="submit" variant="outline" className="w-full">
                  Sign out
                </Button>
              </form>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
                <p className="text-sm text-muted-foreground">Offensive security management for your workspaces.</p>
              </div>
              <LoginForm next={next} demo={demo} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
