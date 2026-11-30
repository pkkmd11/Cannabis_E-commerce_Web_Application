import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AdminSessionResponse } from "@shared/adminSecurity";
import { ADMIN_SESSION_KEY, AUTH_EXPIRED_EVENT } from "@/lib/queryClient";

export function useAdminSession() {
  const client = useQueryClient();
  useEffect(() => {
    const expired = () => {
      client.removeQueries({ queryKey: ["/api/categories", "all"] });
      client.setQueryData(ADMIN_SESSION_KEY, null);
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, expired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, expired);
  }, [client]);
  return useQuery<AdminSessionResponse | null>({
    queryKey: ADMIN_SESSION_KEY,
    queryFn: async () => {
      const response = await fetch("/api/admin/session", { credentials: "include" });
      if (response.status === 401) return null;
      if (!response.ok) throw new Error("Unable to verify your session. Please retry.");
      return response.json();
    },
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
    retry: false,
  });
}
