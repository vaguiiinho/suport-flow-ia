import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { InvalidMessageContentError } from "../../conversations/domain/conversation-errors";
import { StoredMessage } from "../../conversations/domain/conversation-repository.port";
import { TicketNotFoundError } from "../domain/ticket-errors";
import { TicketOverview, TicketRepositoryPort } from "../domain/ticket-repository.port";
import { GetTicketDetailUseCase } from "./get-ticket-detail.use-case";
import { ListTicketsUseCase } from "./list-tickets.use-case";
import { SendTicketReplyUseCase } from "./send-ticket-reply.use-case";
import { UpdateTicketUseCase } from "./update-ticket.use-case";

const organizationId = randomUUID();
const actorUserId = randomUUID();
const ticket = { id: randomUUID(), organizationId, status: "OPEN", priority: "MEDIUM", awaitingReply: true } as TicketOverview;
const reply: StoredMessage = { id: randomUUID(), role: "ATTENDANT", content: "Hi", citations: null, createdAt: new Date(), authorLogin: "ana@example.com" };

function memory() {
  const calls: unknown[] = [];
  const own = (organization: string, id: string) => organization === organizationId && id === ticket.id;
  const repository: TicketRepositoryPort = {
    createConfirmed: async () => ticket,
    list: async (organization, filters) => {
      calls.push(filters);
      return organization === organizationId ? [ticket] : [];
    },
    findDetail: async (organization, id) => (own(organization, id) ? { ticket, messages: [reply], chatAvailable: true } : null),
    update: async (input) => {
      calls.push(input);
      return own(input.organizationId, input.ticketId) ? ticket : null;
    },
    reply: async (input) => {
      calls.push(input);
      return own(input.organizationId, input.ticketId) ? { ...reply, content: input.content } : null;
    }
  };
  return { repository, calls };
}

test("lists the tickets of the organization with the filters", async () => {
  const { repository, calls } = memory();
  const list = new ListTicketsUseCase(repository);
  assert.deepEqual(await list.execute({ organizationId, status: "OPEN" }), [ticket]);
  assert.deepEqual(calls[0], { status: "OPEN", priority: undefined });
  assert.deepEqual(await list.execute({ organizationId: randomUUID() }), []);
});

test("details a ticket with the authors, only inside its organization", async () => {
  const detail = new GetTicketDetailUseCase(memory().repository);
  const output = await detail.execute({ organizationId, ticketId: ticket.id });
  assert.equal(output.messages[0]?.authorLogin, "ana@example.com");
  assert.deepEqual([output.awaitingReply, output.chatAvailable], [true, true]);
  await assert.rejects(() => detail.execute({ organizationId: randomUUID(), ticketId: ticket.id }), TicketNotFoundError);
});

test("updates a ticket, ignoring a null status", async () => {
  const { repository, calls } = memory();
  const update = new UpdateTicketUseCase(repository);
  await update.execute({ organizationId, actorUserId, ticketId: ticket.id, status: null as never, category: null });
  assert.equal((calls[0] as { status?: string }).status, undefined);
  await assert.rejects(() => update.execute({ organizationId, actorUserId, ticketId: randomUUID() }), TicketNotFoundError);
});

test("sends a validated reply and returns it for the panel", async () => {
  const { repository, calls } = memory();
  const send = new SendTicketReplyUseCase(repository);
  const output = await send.execute({ organizationId, actorUserId, ticketId: ticket.id, content: "  Done  " });
  assert.deepEqual([output.content, output.role, output.authorLogin], ["Done", "ATTENDANT", "ana@example.com"]);
  await assert.rejects(() => send.execute({ organizationId, actorUserId, ticketId: ticket.id, content: "  " }), InvalidMessageContentError);
  assert.equal(calls.length, 1);
  await assert.rejects(() => send.execute({ organizationId, actorUserId, ticketId: randomUUID(), content: "Hi" }), TicketNotFoundError);
});
