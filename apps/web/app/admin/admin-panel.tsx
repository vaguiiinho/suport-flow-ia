"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiUrl } from "../../lib/api-url";
import type { Source } from "../../lib/article";
import { loginPath } from "../../lib/login-path";
import { KnowledgeSection } from "./knowledge-section";

type Ticket = { id: string; number: string; summary: string; status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED"; priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT"; category: string | null; updatedAt: string };

export function AdminPanel({ canManageKnowledge }: { canManageKnowledge: boolean }) {
  const router = useRouter();
  const [csrf, setCsrf] = useState<string>();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    const responses = await Promise.all(
      ["/auth/csrf", "/tickets", "/knowledge/sources"].map((path) => fetch(`${apiUrl}${path}`, { credentials: "include" }))
    );
    if (responses.some((response) => response.status === 401)) return router.replace(loginPath("/admin"));
    if (responses.some((response) => !response.ok)) throw new Error("Request failed");
    const [token, ticketList, sourceList] = await Promise.all(responses.map((response) => response.json()));
    setTickets(ticketList as Ticket[]);
    setSources(sourceList as Source[]);
    setCsrf((token as { csrfToken: string }).csrfToken);
  }, [router]);

  useEffect(() => {
    load().catch(() => setError("Não foi possível carregar os dados do painel."));
  }, [load]);

  async function mutate(path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown): Promise<Response> {
    // The browser sets the content type of a form, because it includes the multipart boundary.
    const isForm = body instanceof FormData;
    const send = (token: string) =>
      fetch(`${apiUrl}${path}`, { method, credentials: "include", headers: { ...(!isForm && body !== undefined && { "content-type": "application/json" }), "x-csrf-token": token }, body: isForm ? body : JSON.stringify(body) });
    const response = await send(csrf ?? "");
    if (response.status !== 403) return response;
    // Opening the panel in another tab, or signing in again, replaces the CSRF token. Get the current one and retry once.
    const refreshed = await fetch(`${apiUrl}/auth/csrf`, { credentials: "include" });
    if (!refreshed.ok) return refreshed;
    const { csrfToken } = (await refreshed.json()) as { csrfToken: string };
    setCsrf(csrfToken);
    return send(csrfToken);
  }

  async function update(ticket: Ticket, status: Ticket["status"]) {
    const response = await mutate(`/tickets/${ticket.id}`, "PATCH", { status });
    if (response.status === 401) return router.replace(loginPath("/admin"));
    if (!response.ok) { setError("Não foi possível atualizar o ticket."); return; }
    const updated = await response.json() as Ticket;
    setTickets((current) => current.map((item) => item.id === updated.id ? updated : item));
  }

  return <section className="chat admin" aria-labelledby="admin-title"><p className="section-label">Área protegida</p><h1 id="admin-title">Operação de suporte</h1>{error && <p className="error" role="alert">{error}</p>}{!csrf && !error && <p className="empty" role="status">Carregando…</p>}{csrf && <><h2>Tickets</h2><div className="admin-list">{tickets.length ? tickets.map((ticket) => <article className="admin-card" key={ticket.id}><strong>{ticket.number}</strong><p>{ticket.summary}</p><label>Estado <select value={ticket.status} onChange={(event) => void update(ticket, event.target.value as Ticket["status"])}><option value="OPEN">Aberto</option><option value="IN_PROGRESS">Em andamento</option><option value="RESOLVED">Resolvido</option><option value="CLOSED">Fechado</option></select></label><small>{ticket.priority}{ticket.category ? ` · ${ticket.category}` : ""}</small></article>) : <p className="empty">Nenhum ticket para esta organização.</p>}</div><KnowledgeSection canManage={canManageKnowledge} initialSources={sources} mutate={mutate} /></>}</section>;
}
