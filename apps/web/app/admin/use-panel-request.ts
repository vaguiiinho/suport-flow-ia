"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useRef } from "react";
import { apiUrl } from "../../lib/api-url";
import { loginPath } from "../../lib/login-path";

export type PanelRequest = (path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) => Promise<Response>;

/** Sends changes to the API with the CSRF token, which is requested on first use. */
export function usePanelRequest(): PanelRequest {
  const csrf = useRef<string>(undefined);

  return useCallback(async (path, method, body) => {
    // The browser sets the content type of a form, because it includes the multipart boundary.
    const isForm = body instanceof FormData;
    const send = (token: string) =>
      fetch(`${apiUrl}${path}`, {
        method,
        credentials: "include",
        headers: { ...(!isForm && body !== undefined && { "content-type": "application/json" }), "x-csrf-token": token },
        body: isForm ? body : JSON.stringify(body)
      });

    if (csrf.current) {
      const response = await send(csrf.current);
      // Opening the panel in another tab, or signing in again, replaces the token: get the current one and retry once.
      if (response.status !== 403) return response;
    }
    const refreshed = await fetch(`${apiUrl}/auth/csrf`, { credentials: "include" });
    if (!refreshed.ok) return refreshed;
    csrf.current = ((await refreshed.json()) as { csrfToken: string }).csrfToken;
    return send(csrf.current);
  }, []);
}

/** Sends the visitor to the login page and back to the current one. */
export function useLoginRedirect(): () => void {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(() => router.replace(loginPath(pathname)), [router, pathname]);
}
