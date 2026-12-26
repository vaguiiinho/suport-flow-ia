"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiUrl } from "../../lib/api-url";
import { loginPath } from "../../lib/login-path";

type Ticket = { id: string; number: string; summary: string; status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED"; priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT"; category: string | null; updatedAt: string };
type Source = { id: string; title: string; type: "ARTICLE" | "PDF"; visibility: "PUBLIC" | "INTERNAL"; indexingStatus: string; active: boolean };

export function AdminPanel() {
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

  async function update(ticket: Ticket, status: Ticket["status"]) {
    if (!csrf) return;
    const response = await fetch(`${apiUrl}/tickets/${ticket.id}`, { method: "PATCH", credentials: "include", headers: { "content-type": "application/json", "x-csrf-token": csrf }, body: JSON.stringify({ status }) });
    if (response.status === 401) return router.replace(loginPath("/admin"));
    if (!response.ok) { setError("Não foi possível atualizar o ticket."); return; }
    const updated = await response.json() as Ticket;
    setTickets((current) => current.map((item) => item.id === updated.id ? updated : item));
  }

  return <section className="chat admin" aria-labelledby="admin-title"><p className="section-label">Área protegida</p><h1 id="admin-title">Operação de suporte</h1>{error && <p className="error" role="alert">{error}</p>}{!csrf && !error && <p className="empty" role="status">Carregando…</p>}{csrf && <><h2>Tickets</h2><div className="admin-list">{tickets.length ? tickets.map((ticket) => <article className="admin-card" key={ticket.id}><strong>{ticket.number}</strong><p>{ticket.summary}</p><label>Estado <select value={ticket.status} onChange={(event) => void update(ticket, event.target.value as Ticket["status"])}><option value="OPEN">Aberto</option><option value="IN_PROGRESS">Em andamento</option><option value="RESOLVED">Resolvido</option><option value="CLOSED">Fechado</option></select></label><small>{ticket.priority}{ticket.category ? ` · ${ticket.category}` : ""}</small></article>) : <p className="empty">Nenhum ticket para esta organização.</p>}</div><h2>Base de conhecimento</h2><div className="admin-list">{sources.length ? sources.map((source) => <article className="admin-card" key={source.id}><strong>{source.title}</strong><p>{source.type} · {source.visibility}</p><small>{source.indexingStatus}{source.active ? " · ativa" : ""}</small></article>) : <p className="empty">Nenhum documento cadastrado.</p>}</div></>}</section>;
}
