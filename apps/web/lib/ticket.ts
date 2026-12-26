import { type ArticleDraft, CONTENT_MAX, TITLE_MAX } from "./article.ts";
import type { ChatMessage } from "./chat.ts";

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type Ticket = {
  id: string;
  number: string;
  summary: string;
  description: string;
  contactEmail: string | null;
  contactPhone: string | null;
  status: TicketStatus;
  priority: TicketPriority;
  category: string | null;
  updatedAt: string;
  awaitingReply: boolean;
};

export type PanelMessage = ChatMessage & { authorLogin: string | null };
export type TicketDetail = Ticket & { chatAvailable: boolean; messages: PanelMessage[] };

export const STATUS_LABEL: Record<TicketStatus, string> = {
  OPEN: "Aberto",
  IN_PROGRESS: "Em andamento",
  RESOLVED: "Resolvido",
  CLOSED: "Fechado"
};

export const PRIORITY_LABEL: Record<TicketPriority, string> = {
  LOW: "Baixa",
  MEDIUM: "Média",
  HIGH: "Alta",
  URGENT: "Urgente"
};

export function isActive(status: TicketStatus): boolean {
  return status === "OPEN" || status === "IN_PROGRESS";
}

export function panelAuthorLabel({ role, authorLogin }: PanelMessage): string {
  if (role === "USER") return "Cliente";
  if (role === "ASSISTANT") return "SupportFlow AI";
  if (role === "ATTENDANT") return authorLogin ?? "Atendente";
  return "Aviso";
}

/** Applies the reply sent by the attendant before the next reload, which may already include it. */
export function withReply(ticket: TicketDetail, reply: PanelMessage): TicketDetail {
  return {
    ...ticket,
    status: ticket.status === "OPEN" ? "IN_PROGRESS" : ticket.status,
    awaitingReply: false,
    messages: ticket.messages.some((message) => message.id === reply.id) ? ticket.messages : [...ticket.messages, reply]
  };
}

export function replyErrorMessage(status: number): string {
  if (status === 409) return "Este ticket não está mais ativo. Reabra o ticket para responder.";
  if (status === 400) return "A resposta precisa ter de 1 a 4000 caracteres.";
  if (status === 403) return "Seu usuário não tem permissão para responder tickets.";
  if (status === 404) return "Este ticket não existe mais.";
  return "Não foi possível enviar a resposta. Tente novamente.";
}

/** Starts internal because the answers may quote personal data that must be reviewed first. */
export function articleDraftFromTicket({ summary, messages }: TicketDetail): ArticleDraft {
  const replies = messages.filter((message) => message.role === "ATTENDANT").map((message) => message.content);
  return {
    title: summary.slice(0, TITLE_MAX),
    content: [summary, ...replies].join("\n\n").slice(0, CONTENT_MAX),
    visibility: "INTERNAL"
  };
}

export function mailtoHref(email: string): string {
  // Encoded so the address cannot add headers such as `?bcc=` to the link.
  return `mailto:${encodeURIComponent(email).replace("%40", "@")}`;
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}
