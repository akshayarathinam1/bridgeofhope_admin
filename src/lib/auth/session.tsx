"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { refreshAccess, tokens } from "@/lib/api/client";
import { setMockRole } from "@/lib/api/mocks/backend";
import { fetchMe, logout as apiLogout } from "@/lib/api/endpoints/auth";
import { can, type Capability } from "@/lib/permissions";
import type { Role, UserProfile } from "@/types/api";

type Status = "loading" | "authenticated" | "anonymous";

interface Session {
  status: Status;
  user: UserProfile | null;
  role: Role | null;
  can: (capability: Capability) => boolean;
  /** Sign in, or replace the profile after the user edits it. */
  signIn: (user: UserProfile) => void;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<Status>("loading");

  // Restore the session from the stored refresh token on first load.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const access = await refreshAccess();
      const me = access ? await fetchMe().catch(() => null) : null;
      if (cancelled) return;
      setUser(me);
      setStatus(me ? "authenticated" : "anonymous");
    })();
    tokens.onExpired(() => {
      setUser(null);
      setStatus("anonymous");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback((next: UserProfile) => {
    setUser(next);
    setStatus("authenticated");
  }, []);

  const signOut = useCallback(async () => {
    await apiLogout().catch(() => undefined);
    queryClient.clear();
    setUser(null);
    setStatus("anonymous");
  }, [queryClient]);

  const value = useMemo<Session>(() => {
    const role = user && user.role !== "user" ? user.role : null;
    setMockRole(role);
    return { status, user, role, can: (capability) => can(role, capability), signIn, signOut };
  }, [status, user, signIn, signOut]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside SessionProvider");
  return ctx;
}
