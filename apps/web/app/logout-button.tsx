"use client";

import { useState } from "react";
import { apiUrl } from "../lib/api-url";

export function LogoutButton() {
  const [state, setState] = useState<"idle" | "pending" | "failed">("idle");

  async function logout() {
    setState("pending");
    try {
      const csrf = await fetch(`${apiUrl}/auth/csrf`, { credentials: "include" });
      if (csrf.ok) {
        const { csrfToken } = (await csrf.json()) as { csrfToken: string };
        const response = await fetch(`${apiUrl}/auth/logout`, {
          method: "POST",
          credentials: "include",
          headers: { "x-csrf-token": csrfToken }
        });
        if (!response.ok) throw new Error("Logout failed");
      } else if (csrf.status !== 401) {
        throw new Error("Logout failed");
      }
      // Full navigation, so no page rendered for the previous session stays in the router cache.
      window.location.replace("/login");
    } catch {
      setState("failed");
    }
  }

  return (
    <button className="link-button" type="button" disabled={state === "pending"} onClick={logout}>
      {state === "pending" ? "Saindo…" : state === "failed" ? "Falha ao sair. Tentar de novo" : "Sair"}
    </button>
  );
}
