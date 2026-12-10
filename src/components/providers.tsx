"use client";
import * as React from "react";
import { ThemeProvider } from "next-themes";
import * as Tooltip from "@radix-ui/react-tooltip";
import type { Role } from "@/lib/domain";

type RoleCtx = { role: Role; setRole: (r: Role) => void };
const RoleContext = React.createContext<RoleCtx>({ role: "PENTESTER", setRole: () => {} });
export const useRole = () => React.useContext(RoleContext);

export function Providers({ children, initialRole }: { children: React.ReactNode; initialRole: Role }) {
  const [role, setRoleState] = React.useState<Role>(initialRole);
  const setRole = React.useCallback((r: Role) => {
    document.cookie = `stryx_role=${r}; path=/; max-age=31536000; samesite=lax`;
    setRoleState(r);
  }, []);
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
      <Tooltip.Provider delayDuration={200}>
        <RoleContext.Provider value={{ role, setRole }}>{children}</RoleContext.Provider>
      </Tooltip.Provider>
    </ThemeProvider>
  );
}
