import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { OrganizationContext } from "../../../shared/organization/organization-context";
import { ConversationAccessDeniedError } from "../domain/conversation-errors";
import { ConversationHistory, ConversationRepositoryPort, StoredMessage } from "../domain/conversation-repository.port";
import { ListVisitorMessagesUseCase } from "./list-visitor-messages.use-case";

const conversationId = randomUUID();
const context: OrganizationContext = { organizationId: randomUUID(), actor: { kind: "ANONYMOUS", conversationId, sessionId: randomUUID() } };
const citation = { chunkId: "c", sourceId: "s", sourceVersion: 1, title: "Reset", page: null };

function message(role: StoredMessage["role"], overrides: Partial<StoredMessage> = {}): StoredMessage {
  return { id: randomUUID(), role, content: "text", citations: null, createdAt: new Date(), authorLogin: null, ...overrides };
}

function useCase(history: Partial<ConversationHistory>) {
  const repository = {
    findHistory: async () => ({ status: "OPEN", activeTicketNumber: null, messages: [], ...history })
  } as unknown as ConversationRepositoryPort;
  return new ListVisitorMessagesUseCase(repository);
}

test("shows the history without saying who the attendant is", async () => {
  const history = await useCase({
    status: "ESCALATED",
    activeTicketNumber: "TCK-1",
    messages: [
      message("ASSISTANT", { citations: { citations: [citation], execution: { requestId: "secret" } } }),
      message("ASSISTANT"),
      message("ATTENDANT", { authorLogin: "ana@example.com" })
    ]
  }).execute({ context, conversationId });
  assert.deepEqual([history.mode, history.ticketNumber], ["HUMAN", "TCK-1"]);
  assert.deepEqual(history.messages.map(({ fallback }) => fallback), [false, true, false]);
  assert.deepEqual(history.messages[0]?.citations, [citation]);
  assert.equal(/ana@example|secret|authorLogin/.test(JSON.stringify(history)), false);
});

test("an open conversation is handled by the AI", async () => {
  assert.equal((await useCase({}).execute({ context, conversationId })).mode, "AI");
});

test("refuses a conversation of another session", async () => {
  await assert.rejects(() => useCase({}).execute({ context, conversationId: randomUUID() }), ConversationAccessDeniedError);
});
