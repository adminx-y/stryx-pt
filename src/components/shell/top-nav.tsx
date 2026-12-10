"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import * as React from "react";
import { Building2, Check, ChevronsUpDown, Crosshair, Moon, ShieldCheck, Sun, Swords } from "lucide-react";
import { cn } from "@/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useRole } from "@/components/providers";
import { DEMO_USERS, type Role } from "@/lib/domain";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/assets", label: "Assets" },
  { href: "/engagements", label: "Engagements" },
  { href: "/findings", label: "Findings" },
  { href: "/import", label: "Copilot & Import" },
];

type Org = { id: string; name: string; slug: string; industry: string };

export function TopNav({ orgs, currentOrg }: { orgs: Org[]; currentOrg: Org }) {
  const pathname = usePathname();
  const router = useRouter();
  const { role, setRole } = useRole();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const switchOrg = (slug: string) => {
    document.cookie = `stryx_org=${slug}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };
  const switchRole = (r: Role) => {
    setRole(r);
    router.refresh();
  };
  const user = DEMO_USERS[role];
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="no-print sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-3 px-4 lg:px-6">
        <Link href="/" className="flex items-center gap-2 pr-2">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-[0_0_20px_-4px] shadow-violet-500/60">
            <Crosshair className="h-4 w-4" />
          </span>
          <span className="hidden whitespace-nowrap text-[15px] font-semibold tracking-tight sm:inline">
            Stryx <span className="text-muted-foreground">PT</span>
          </span>
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger className="flex h-8 max-w-[170px] items-center sm:max-w-[220px] gap-2 rounded-md border bg-card px-2.5 text-sm hover:bg-accent focus:outline-none">
            <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="truncate font-medium">{currentOrg.name}</span>
            <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel>Client workspaces</DropdownMenuLabel>
            {orgs.map((o) => (
              <DropdownMenuItem key={o.id} onSelect={() => switchOrg(o.slug)}>
                <span className="grid h-6 w-6 place-items-center rounded bg-secondary text-[10px] font-semibold">{o.name.slice(0, 2).toUpperCase()}</span>
                <span className="flex-1">
                  <span className="block text-sm">{o.name}</span>
                  <span className="block text-[11px] text-muted-foreground">{o.industry}</span>
                </span>
                {o.id === currentOrg.id && <Check className="text-primary" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled>+ Add workspace (Enterprise)</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <nav className="ml-2 hidden items-center gap-0.5 lg:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                isActive(n.href) && "bg-accent text-foreground"
              )}
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden items-center rounded-lg border bg-card p-0.5 md:flex" role="radiogroup" aria-label="Demo role">
            {(["PENTESTER", "CLIENT"] as Role[]).map((r) => (
              <button
                key={r}
                role="radio"
                aria-checked={role === r}
                onClick={() => switchRole(r)}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground transition-all",
                  role === r && (r === "PENTESTER" ? "bg-rose-500/15 text-rose-500 dark:text-rose-300" : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300")
                )}
              >
                {r === "PENTESTER" ? <Swords className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                {r === "PENTESTER" ? "Pentester / Red Team" : "Client / CISO"}
              </button>
            ))}
          </div>
          <button
            aria-label="Toggle theme"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            className="grid h-8 w-8 place-items-center rounded-md border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            {mounted && resolvedTheme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 rounded-full focus:outline-none">
              <span
                className={cn(
                  "grid h-8 w-8 place-items-center rounded-full text-[11px] font-semibold text-white",
                  role === "PENTESTER" ? "bg-gradient-to-br from-rose-500 to-orange-500" : "bg-gradient-to-br from-emerald-500 to-teal-600"
                )}
              >
                {user.initials}
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel className="normal-case tracking-normal">
                <span className="block text-sm font-medium text-foreground">{user.name}</span>
                <span className="block text-xs font-normal">{user.title}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="md:hidden" onSelect={() => switchRole(role === "PENTESTER" ? "CLIENT" : "PENTESTER")}>
                Switch to {role === "PENTESTER" ? "Client / CISO" : "Pentester"} view
              </DropdownMenuItem>
              <DropdownMenuItem disabled>Demo mode: authentication disabled</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t px-3 py-1.5 lg:hidden">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={cn("whitespace-nowrap rounded-md px-3 py-1 text-sm text-muted-foreground", isActive(n.href) && "bg-accent text-foreground")}
          >
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
