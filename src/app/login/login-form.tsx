"use client";
import * as React from "react";
import { Loader2, ShieldCheck, Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { login, type LoginState } from "./actions";

type DemoRow = { email: string; name: string; title: string; roles: string; pentester: boolean };

export function LoginForm({ next, demo }: { next: string; demo: { password: string; accounts: DemoRow[] } | null }) {
  const [state, action, pending] = React.useActionState<LoginState, FormData>(login, {});
  const emailRef = React.useRef<HTMLInputElement>(null);
  const passwordRef = React.useRef<HTMLInputElement>(null);
  const formRef = React.useRef<HTMLFormElement>(null);

  const pickAccount = (email: string) => {
    if (!demo || !emailRef.current || !passwordRef.current) return;
    emailRef.current.value = email;
    passwordRef.current.value = demo.password;
    formRef.current?.requestSubmit();
  };

  return (
    <div className="space-y-6">
      <form ref={formRef} action={action} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <div className="space-y-1.5">
          <Label htmlFor="email">Work email</Label>
          <Input ref={emailRef} id="email" name="email" type="email" autoComplete="username" required autoFocus />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input ref={passwordRef} id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        {state.error && (
          <p role="alert" className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-300">
            {state.error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} Sign in
        </Button>
      </form>

      {demo && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Demo accounts · password <span className="font-mono normal-case">{demo.password}</span>
          </p>
          <div className="divide-y rounded-lg border">
            {demo.accounts.map((a) => (
              <button
                key={a.email}
                type="button"
                disabled={pending}
                onClick={() => pickAccount(a.email)}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent"
              >
                {a.pentester ? <Swords className="h-4 w-4 shrink-0 text-rose-500" /> : <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{a.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{a.title}</span>
                </span>
                <span className="shrink-0 text-right text-[11px] text-muted-foreground">{a.roles}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
