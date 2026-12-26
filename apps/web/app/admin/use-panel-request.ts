"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useRef } from "react";
import { apiUrl } from "../../lib/api-url";
import { loginPath } from "../../lib/login-path";

export type PanelRequest = (path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) => Promise<Response>;

type Token = { value: string } | { failure: Response };

async function fetchToken(): Promise<Token> {
  const response = await fetch(`${apiUrl}/auth/csrf`, { credentials: "include" });
  if (!response.ok) return { failure: response };
  return { value: ((await response.json()) as { csrfToken: string }).csrfToken };
}

/** Sends changes to the API with the CSRF token, which is requested on first use. */
export function usePanelRequest(): PanelRequest {
  // Each request for a token invalidates the previous one, so simultaneous changes share the same promise.
  const current = useRef<Promise<Token>>(undefined);

  return useCallback(async (path, method, body) => {
    // The browser sets the content type of a form, because it includes the multipart boundary.
    const isForm = body instanceof FormData;

    async function attempt(token: Promise<Token>): Promise<Response> {
      const result = await token.catch((error: unknown) => {
        if (current.current === token) current.current = undefined;
        throw error;
      });
      if ("failure" in result) {
        if (current.current === token) current.current = undefined;
        return result.failure;
      }
      return fetch(`${apiUrl}${path}`, {
        method,
        credentials: "include",
        headers: { ...(!isForm && body !== undefined && { "content-type": "application/json" }), "x-csrf-token": result.value },
        body: isForm ? body : JSON.stringify(body)
      });
    }

    const token = (current.current ??= fetchToken());
    const response = await attempt(token);
    if (response.status !== 403) return response;
    // Opening the panel in another tab, or signing in again, replaces the token: get the current one and retry once.
    if (current.current === token) current.current = undefined;
    return attempt((current.current ??= fetchToken()));
  }, []);
}

/** Sends the visitor to the login page and back to the current one. */
export function useLoginRedirect(): () => void {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(() => router.replace(loginPath(pathname)), [router, pathname]);
}
