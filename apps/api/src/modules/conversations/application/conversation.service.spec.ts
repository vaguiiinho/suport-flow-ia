import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { AssistantService } from "../../assistant/application/assistant.service";
import { OrganizationContext } from "../../../shared/organization/organization-context";
import { ConversationConfig } from "./conversation-config";
import { ConversationService } from "./conversation.service";
import { ConversationRepositoryPort, ConversationStatus, MessageRole, StoredMessage } from "../domain/conversation-repository.port";

const organizationId = randomUUID();
const conversationId = randomUUID();
const context: OrganizationContext = { organizationId, actor: { kind: "ANONYMOUS", conversationId, sessionId: randomUUID() } };
const config: ConversationConfig = { messageMaxCharacters: 4000, messageRateLimit: 2, messageRateWindowSeconds: 60 };

class MemoryRepository implements ConversationRepositoryPort {
  messages: StoredMessage[] = [];
  recent = 0;
  status: ConversationStatus = "OPEN";
  async addCustomerMessage(input: { content: string; rateLimit: number }) {
    if (this.recent >= input.rateLimit) return null;
    return { message: this.store("USER", input.content), status: this.status };
  }
  async addAssistantMessage(input: { content: string; citations: unknown }) {
    return this.store("ASSISTANT", input.content, input.citations);
  }
  async findHistory() { return null; }
  private store(role: MessageRole, content: string, citations: unknown = null): StoredMessage {
    const message = { id: randomUUID(), role, content, citations, createdAt: new Date(), authorLogin: null };
    this.messages.push(message);
    return message;
  }
}

function assistant(): AssistantService {
  return {
    answer: async () => ({
      answer: "Use the reset link.", citations: [], fallback: true, canOpenTicket: true,
      metadata: { promptVersion: "v1", retrievalStrategyVersion: "v1", model: null }
    })
  } as unknown as AssistantService;
}

test("persists the customer message and safe assistant fallback without creating a ticket", async () => {
  const repository = new MemoryRepository();
  const service = new ConversationService(repository, assistant(), config);
  const result = await service.sendMessage(context, conversationId, "  I need help resetting my password.  ");
  assert.deepEqual(repository.messages.map((message) => message.role), ["USER", "ASSISTANT"]);
  assert.equal(repository.messages[0]?.content, "I need help resetting my password.");
  assert.equal(result.answer?.fallback, true);
  assert.equal(result.ticketDraft?.requiresConfirmation, true);
  assert.equal(result.ticketDraft?.summary, "I need help resetting my password.");
});

test("rejects a conversation id that was not resolved from the anonymous session", async () => {
  const service = new ConversationService(new MemoryRepository(), assistant(), config);
  await assert.rejects(() => service.sendMessage(context, randomUUID(), "Question"), { code: "CONVERSATION_ACCESS_DENIED" });
});

test("limits messages before persisting or calling the model", async () => {
  const repository = new MemoryRepository();
  repository.recent = 2;
  const service = new ConversationService(repository, assistant(), config);
  await assert.rejects(() => service.sendMessage(context, conversationId, "Question"), { status: 429 });
  assert.equal(repository.messages.length, 0);
});

test("stores the message of an escalated conversation without asking the AI", async () => {
  const repository = new MemoryRepository();
  repository.status = "ESCALATED";
  const silent = { answer: async () => assert.fail("the AI must not answer") } as unknown as AssistantService;
  const result = await new ConversationService(repository, silent, config).sendMessage(context, conversationId, "Still broken");
  assert.deepEqual([result.answer, result.ticketDraft], [null, null]);
  assert.deepEqual(repository.messages.map((message) => message.role), ["USER"]);
});
