"use client";

import Link from "next/link";
import { useState } from "react";
import { PRIORITY_LABEL, STATUS_LABEL, type Ticket, type TicketStatus } from "../../lib/ticket";
import { useLoginRedirect, usePanelRequest } from "./use-panel-request";

export function TicketsSection({ initialTickets }: { initialTickets: Ticket[] }) {
  const request = usePanelRequest();
  const redirectToLogin = useLoginRedirect();
  const [tickets, setTickets] = useState(initialTickets);
  const [error, setError] = useState<string>();

  async function update(ticket: Ticket, status: TicketStatus) {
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
            {ticket.awaitingReply && <span className="badges"><span className="badge waiting">Aguardando resposta</span></span>}
            <p>{ticket.summary}</p>
            <label>
              Estado{" "}
              <select value={ticket.status} onChange={(event) => void update(ticket, event.target.value as TicketStatus)}>
                {Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <small>Prioridade: {PRIORITY_LABEL[ticket.priority]}{ticket.category ? ` · ${ticket.category}` : ""}</small>
            <Link className="card-link" href={`/admin/tickets/${ticket.id}`} aria-label={`Abrir ticket ${ticket.number}`}>Abrir ticket</Link>
          </article>
        ))}
      </div>
    </>
  );
}
