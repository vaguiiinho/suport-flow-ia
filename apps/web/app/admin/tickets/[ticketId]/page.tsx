import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApiError, apiGet, requirePanel } from "../../../../lib/session";
import type { TicketDetail } from "../../../../lib/ticket";
import { PanelShell } from "../../panel-shell";
import { TicketDetailSection } from "./ticket-detail";

export const metadata: Metadata = { title: "Ticket" };

export default async function TicketPage({ params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = await params;
  const path = `/admin/tickets/${encodeURIComponent(ticketId)}`;
  const user = await requirePanel(path, "TICKETS_MANAGE");
  const ticket = await apiGet<TicketDetail>(`/tickets/${encodeURIComponent(ticketId)}`, path).catch((error: unknown) => {
    // An invalid id (400) is as absent to the attendant as an unknown one.
    if (error instanceof ApiError && (error.status === 400 || error.status === 404)) notFound();
    throw error;
  });
  return (
    <PanelShell user={user} current="/admin">
      <TicketDetailSection key={ticket.id} initialTicket={ticket} canManageKnowledge={user.permissions.includes("KNOWLEDGE_MANAGE")} />
    </PanelShell>
  );
}
