import type { Metadata } from "next";
import { apiGet, requirePanel } from "../../lib/session";
import type { Ticket } from "../../lib/ticket";
import { PanelShell } from "./panel-shell";
import { TicketsSection } from "./tickets-section";

export const metadata: Metadata = { title: "Tickets" };

export default async function TicketsPage() {
  const user = await requirePanel("/admin", "TICKETS_MANAGE");
  const tickets = await apiGet<Ticket[]>("/tickets", "/admin");
  return (
    <PanelShell user={user} current="/admin">
      <TicketsSection initialTickets={tickets} />
    </PanelShell>
  );
}
