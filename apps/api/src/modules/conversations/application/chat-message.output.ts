import { Citation } from "../../assistant/domain/assistant-types";
import { MessageRole, StoredMessage } from "../domain/conversation-repository.port";

export type ChatMessage = {
  id: string;
  role: MessageRole;
  content: string;
  citations: Citation[];
  fallback: boolean;
  createdAt: string;
};

export type PanelMessage = ChatMessage & { authorLogin: string | null };

/** Public shape: it must never carry who the attendant is. */
export function toChatMessage({ id, role, content, citations, createdAt }: StoredMessage): ChatMessage {
  const list = readCitations(citations);
  return {
    id,
    role,
    content,
    citations: list,
    fallback: role === "ASSISTANT" && list.length === 0,
    createdAt: createdAt.toISOString()
  };
}

export function toPanelMessage(message: StoredMessage): PanelMessage {
  return { ...toChatMessage(message), authorLogin: message.authorLogin };
}

// The column also stores execution metadata, which stays on the server.
function readCitations(stored: unknown): Citation[] {
  const citations = (stored as { citations?: Citation[] } | null)?.citations;
  if (!Array.isArray(citations)) return [];
  return citations.map(({ chunkId, sourceId, sourceVersion, title, page }) => ({ chunkId, sourceId, sourceVersion, title, page }));
}
