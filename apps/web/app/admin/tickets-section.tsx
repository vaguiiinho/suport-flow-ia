"use client";

import { useState } from "react";
import type { Ticket } from "../../lib/ticket";
import { useLoginRedirect, usePanelRequest } from "./use-panel-request";

export function TicketsSection({ initialTickets }: { initialTickets: Ticket[] }) {
  const request = usePanelRequest();
  const redirectToLogin = useLoginRedirect();
  const [tickets, setTickets] = useState(initialTickets);
  const [error, setError] = useState<string>();

  async function update(ticket: Ticket, status: Ticket["status"]) {
    setError(undefined);
    const response = await request(`/tickets/${ticket.id}`, "PATCH", { status }).catch(() => undefined);
    if (response?.status === 401) return redirectToLogin();
    if (!response?.ok) return setError("Não foi possível atualizar o ticket.");
    const updated = (await response.json()) as Ticket;
    setTickets((current) => current.map((item) => (item.id === updated.id ? updated : item)));
  }

  return (
    <>
      <div className="section-heading"><h2>Tickets</h2></div>
      {error && <p className="error" role="alert">{error}</p>}
      {tickets.length === 0 && <p className="empty">Nenhum ticket para esta organização.</p>}
      <div className="admin-list">
        {tickets.map((ticket) => (
          <article className="admin-card" key={ticket.id}>
            <strong>{ticket.number}</strong>
            <p>{ticket.summary}</p>
            <label>
              Estado{" "}
              <select value={ticket.status} onChange={(event) => void update(ticket, event.target.value as Ticket["status"])}>
                <option value="OPEN">Aberto</option>
                <option value="IN_PROGRESS">Em andamento</option>
                <option value="RESOLVED">Resolvido</option>
                <option value="CLOSED">Fechado</option>
              </select>
            </label>
            <small>{ticket.priority}{ticket.category ? ` · ${ticket.category}` : ""}</small>
          </article>
        ))}
      </div>
    </>
  );
}
