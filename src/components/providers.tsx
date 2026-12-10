"use client";
import * as React from "react";
import { ThemeProvider } from "next-themes";
import * as Tooltip from "@radix-ui/react-tooltip";
import type { Role } from "@/lib/domain";

export type CurrentUser = { name: string; title: string; initials: string; email: string };
type SessionCtx = { role: Role; user: CurrentUser | null };
const SessionContext = React.createContext<SessionCtx>({ role: "CLIENT", user: null });

/**
 * The signed-in user's role in the active workspace, for showing and hiding controls.
 * It is display-only: the server re-checks the role on every action.
 */
export const useRole = () => React.useContext(SessionContext);

export function Providers({ children, role, user }: { children: React.ReactNode; role: Role; user: CurrentUser | null }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
      <Tooltip.Provider delayDuration={200}>
        <SessionContext.Provider value={{ role, user }}>{children}</SessionContext.Provider>
      </Tooltip.Provider>
    </ThemeProvider>
  );
}
