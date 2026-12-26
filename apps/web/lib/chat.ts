export type Citation = { chunkId: string; sourceId: string; sourceVersion: number; title: string; page: number | null };

export type ChatMessage = {
  id: string;
  role: "USER" | "ASSISTANT" | "ATTENDANT" | "SYSTEM";
  content: string;
  citations: Citation[];
  fallback: boolean;
  createdAt: string;
};

export type ChatHistory = { mode: "AI" | "HUMAN"; ticketNumber: string | null; messages: ChatMessage[] };

/** What the API returns for a sent message. `answer` is null while an attendant owns the conversation. */
export type SentMessage = {
  message: { id: string; content: string; createdAt: string };
  answer: { answer: string; citations: Citation[]; fallback: boolean; createdAt: string } | null;
};

export const EMPTY_HISTORY: ChatHistory = { mode: "AI", ticketNumber: null, messages: [] };

export const CUSTOMER_LABEL: Record<ChatMessage["role"], string> = {
  USER: "Você",
  ASSISTANT: "SupportFlow AI",
  ATTENDANT: "Atendente",
  SYSTEM: "Aviso"
};

/** Shows the sent message when the history could not be reloaded; the next reload replaces these entries. */
export function appendSent(history: ChatHistory, { message, answer }: SentMessage): ChatHistory {
  const sent: ChatMessage = { ...message, role: "USER", citations: [], fallback: false };
  if (!answer) return { ...history, mode: "HUMAN", messages: [...history.messages, sent] };
  const reply: ChatMessage = {
    id: `reply-to-${message.id}`,
    role: "ASSISTANT",
    content: answer.answer,
    citations: answer.citations,
    fallback: answer.fallback,
    createdAt: answer.createdAt
  };
  return { ...history, messages: [...history.messages, sent, reply] };
}

export function canRequestHuman({ mode, messages }: ChatHistory): boolean {
  return mode === "AI" && messages.some((message) => message.role === "ASSISTANT");
}

/** The suggested ticket text, taken from the last question of the customer. */
export function ticketSuggestion(messages: ChatMessage[]): { summary: string; description: string } | undefined {
  const question = messages.findLast((message) => message.role === "USER")?.content.trim();
  if (!question) return undefined;
  // The API requires at least 3 characters.
  const description = question.length < 3 ? `Dúvida: ${question}` : question;
  return { summary: description.slice(0, 160), description };
}

export function sendErrorMessage(status: number): string {
  if (status === 429) return "Muitas mensagens em pouco tempo. Aguarde um instante e envie de novo.";
  if (status === 400) return "A mensagem precisa ter de 1 a 4000 caracteres.";
  return "Não foi possível enviar a mensagem. Tente novamente.";
}
