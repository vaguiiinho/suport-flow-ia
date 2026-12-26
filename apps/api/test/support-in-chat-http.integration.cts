import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service";
import { CryptoPasswordHasher } from "../src/modules/auth/infrastructure/crypto-password-hasher";
import { CryptoSessionToken } from "../src/modules/auth/infrastructure/crypto-session-token";

const origin = "http://localhost:3000";
const password = "support-http-password";

type Message = { id: string; role: string; content: string; createdAt: string; authorLogin?: string | null };
type Body = {
  id: string; number: string; status: string; code?: string; awaitingReply: boolean; chatAvailable?: boolean; conversationId: string;
  mode: string; ticketNumber: string | null; messages: Message[]; answer: unknown; ticketDraft: unknown;
};
type Call = (method: string, path: string, body?: unknown, headers?: Record<string, string>) => Promise<{ status: number; body: Body; list: Body[]; text: string; cookie: string }>;

test("human support happens inside the chat", async (context) => {
  const slug = `support-http-${randomUUID()}`;
  process.env.DEFAULT_ORGANIZATION_SLUG = slug;
  process.env.AUTH_SECURITY_PEPPER = "support-in-chat-http-pepper-with-at-least-thirty-two-characters";
  process.env.WEB_ORIGIN = origin;
  process.env.COOKIE_SECURE = "false";
  process.env.GROQ_API_KEY = "";
  process.env.CONVERSATION_MESSAGE_RATE_LIMIT = "8";
  const prisma = new PrismaService();
  await prisma.$connect();
  const { id: organizationId } = await prisma.organization.create({ data: { name: "Support", slug } });
  const { id: foreignId } = await prisma.organization.create({ data: { name: "Support B", slug: `${slug}-b` } });
  const passwordHash = await new CryptoPasswordHasher().hash(password);
  const seed = (email: string, role: "ATTENDANT" | "DEMO", organization = organizationId) =>
    prisma.user.create({ data: { organizationId: organization, email, passwordHash, role } });
  const agent = await seed("agent@example.com", "ATTENDANT");
  const customer = await seed("customer", "DEMO");
  await seed("other", "DEMO");
  const foreign = await seed("foreign@example.com", "ATTENDANT", foreignId);

  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  app.setGlobalPrefix("api/v1");
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  await app.listen(0, "127.0.0.1");
  const baseUrl = `${await app.getUrl()}/api/v1`;
  context.after(async () => {
    await app.close();
    const where = { organizationId: { in: [organizationId, foreignId] } };
    await prisma.ticketAuditEvent.deleteMany({ where });
    await prisma.ticket.deleteMany({ where });
    await prisma.anonymousSession.deleteMany({ where });
    await prisma.conversation.deleteMany({ where });
    await prisma.authEvent.deleteMany({ where });
    await prisma.attendantSession.deleteMany({ where });
    await prisma.user.deleteMany({ where });
    await prisma.organization.deleteMany({ where: { id: where.organizationId } });
    await prisma.$disconnect();
  });

  const client = (base: Record<string, string>): Call => async (method, path, body, headers = {}) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { "content-type": "application/json", origin, ...base, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const text = await response.text();
    const parsed = text ? JSON.parse(text) : {};
    return { status: response.status, body: parsed, list: parsed, text, cookie: response.headers.get("set-cookie")?.split(";", 1)[0] ?? "" };
  };

  async function signIn(email: string) {
    const response = await fetch(`${baseUrl}/auth/login`, {
      method: "POST", headers: { "content-type": "application/json", origin }, body: JSON.stringify({ email, password })
    });
    assert.equal(response.status, 200);
    const { csrfToken } = (await response.json()) as { csrfToken: string };
    return { cookie: response.headers.get("set-cookie")!.split(";", 1)[0]!, csrfToken };
  }

  const agentSession = await signIn("agent@example.com");
  const panel = client({ cookie: agentSession.cookie, "x-csrf-token": agentSession.csrfToken });
  const customerSession = await signIn("customer");
  const otherSession = await signIn("other");

  async function openChat(userCookie: string) {
    const created = await client({ cookie: userCookie })("POST", "/anonymous-sessions");
    assert.equal(created.status, 201);
    const { conversationId } = created.body;
    const sessionCookie = created.cookie;
    const call = client({ cookie: [sessionCookie, userCookie].filter(Boolean).join("; ") });
    const path = `/conversations/${conversationId}/messages`;
    return {
      conversationId,
      sessionCookie,
      call,
      say: (content: string) => call("POST", path, { content }),
      history: () => call("GET", path),
      openTicket: (key: string = randomUUID()) => call(
        "POST", "/tickets",
        { conversationId, confirmed: true, summary: "Need help", description: "Still broken.", contactEmail: "c@example.test" },
        { "idempotency-key": key }
      )
    };
  }
  const status = async (conversationId: string) =>
    (await prisma.conversation.findUniqueOrThrow({ where: { id: conversationId } })).status;

  const chat = await openChat(customerSession.cookie);
  assert.equal((await chat.say("My password does not work")).status, 201);
  assert.equal((await chat.history()).body.mode, "AI");

  // Opening the ticket escalates; the retry still returns the same ticket, another key is refused.
  const opened = await chat.openTicket("support-key");
  assert.equal(opened.status, 201);
  assert.equal(opened.text.includes("idempotencyKey"), false);
  const ticketId = opened.body.id;
  // The AI spoke last, but a new ticket already waits for a person.
  const fresh = (await panel("GET", `/tickets/${ticketId}`)).body;
  assert.deepEqual([fresh.awaitingReply, fresh.chatAvailable], [true, true]);
  const retry = await chat.openTicket("support-key");
  assert.deepEqual([retry.status, retry.body.id], [201, ticketId]);
  const second = await chat.openTicket();
  assert.deepEqual([second.status, second.body.code], [409, "CONVERSATION_ESCALATED"]);

  const stranger = await openChat(otherSession.cookie);
  const stolen = await stranger.openTicket("support-key");
  assert.deepEqual([stolen.status, stolen.body.code], [409, "IDEMPOTENCY_KEY_REUSED"]);

  const waiting = await chat.say("  Are you there?  ");
  assert.deepEqual([waiting.status, waiting.body.answer, waiting.body.ticketDraft], [201, null, null]);
  const listed = (await panel("GET", "/tickets")).list.find((ticket) => ticket.id === ticketId)!;
  assert.equal(listed.awaitingReply, true);
  assert.equal("idempotencyKey" in listed, false);

  // The attendant replies; the first reply starts the work and is audited once.
  const reply = await panel("POST", `/tickets/${ticketId}/messages`, { content: " We are on it. " });
  assert.equal(reply.status, 201);
  assert.deepEqual([reply.body.id !== undefined, (reply.body as unknown as Message).authorLogin], [true, "agent@example.com"]);
  assert.equal((await panel("POST", `/tickets/${ticketId}/messages`, { content: "Second." })).status, 201);
  assert.equal(await prisma.ticketAuditEvent.count({ where: { ticketId, type: "UPDATED", actorUserId: agent.id } }), 1);
  const detail = await panel("GET", `/tickets/${ticketId}`);
  assert.deepEqual([detail.body.status, detail.body.awaitingReply], ["IN_PROGRESS", false]);
  assert.equal(detail.text.includes("idempotencyKey"), false);
  assert.deepEqual(detail.body.messages.map((message) => message.role), ["USER", "ASSISTANT", "SYSTEM", "USER", "ATTENDANT", "ATTENDANT"]);
  assert.equal(detail.body.messages[4]?.authorLogin, "agent@example.com");

  // The customer sees the reply after reloading, without learning who wrote it.
  const reloaded = await chat.history();
  assert.deepEqual([reloaded.status, reloaded.body.mode, reloaded.body.ticketNumber], [200, "HUMAN", opened.body.number]);
  assert.deepEqual(reloaded.body.messages.map((message) => message.content).slice(3), ["Are you there?", "We are on it.", "Second."]);
  assert.match(reloaded.body.messages[2]!.content, new RegExp(opened.body.number));
  assert.equal(reloaded.text.includes("agent@example.com") || reloaded.text.includes(agent.id) || reloaded.text.includes("author"), false);
  const times = reloaded.body.messages.map((message) => message.createdAt);
  assert.deepEqual(times, [...new Set(times)].sort());

  // Resolving gives the chat back to the AI; reopening returns it to the attendant.
  assert.equal((await panel("PATCH", `/tickets/${ticketId}`, { status: "RESOLVED" })).body.status, "RESOLVED");
  assert.equal(await status(chat.conversationId), "OPEN");
  const inactive = await panel("POST", `/tickets/${ticketId}/messages`, { content: "Late" });
  assert.deepEqual([inactive.status, inactive.body.code], [409, "TICKET_NOT_ACTIVE"]);
  assert.notEqual((await chat.say("Another question")).body.answer, null);
  assert.equal((await chat.history()).body.ticketNumber, null);
  await panel("PATCH", `/tickets/${ticketId}`, { status: "CLOSED" });
  assert.equal((await panel("PATCH", `/tickets/${ticketId}`, { status: "OPEN" })).body.status, "OPEN");
  assert.equal((await chat.say("Back again")).body.answer, null);
  const notices = (await chat.history()).body.messages.filter((message) => message.role === "SYSTEM");
  assert.equal(notices.length, 3);
  await panel("PATCH", `/tickets/${ticketId}`, { priority: "HIGH" });
  assert.equal((await chat.history()).body.messages.filter((message) => message.role === "SYSTEM").length, 3);

  // Message rules and the rate limit also apply while escalated.
  for (const content of ["   ", "a".repeat(4001)]) {
    const invalid = await chat.say(content);
    assert.deepEqual([invalid.status, invalid.body.code], [400, "INVALID_MESSAGE_CONTENT"]);
    const invalidReply = await panel("POST", `/tickets/${ticketId}/messages`, { content });
    assert.deepEqual([invalidReply.status, invalidReply.body.code], [400, "INVALID_MESSAGE_CONTENT"]);
  }
  const burst = await Promise.all(Array.from({ length: 8 }, () => chat.say("Hello?")));
  assert.equal(burst.filter((result) => result.status === 201).length, 4);
  assert.equal(burst.filter((result) => result.status === 429 && result.body.code === "MESSAGE_RATE_LIMITED").length, 4);

  // Route ids, permissions, CSRF, origin and tenant isolation.
  assert.equal((await panel("GET", "/tickets/not-a-uuid")).status, 400);
  assert.equal((await chat.call("GET", "/conversations/not-a-uuid/messages")).status, 400);
  assert.equal((await chat.call("GET", `/conversations/${stranger.conversationId}/messages`)).status, 403);
  const reply403 = (headers: Record<string, string>) => panel("POST", `/tickets/${ticketId}/messages`, { content: "x" }, headers);
  assert.equal((await reply403({ "x-csrf-token": "wrong" })).status, 403);
  assert.equal((await reply403({ origin: "http://evil.example" })).status, 403);
  assert.equal((await client({ cookie: customerSession.cookie })("GET", `/tickets/${ticketId}`)).status, 403);
  const foreignSession = await (async () => {
    // Login only reaches the default organization, so the foreign session is stored directly.
    const tokens = new CryptoSessionToken();
    const token = tokens.issue();
    const csrf = tokens.issue();
    await prisma.attendantSession.create({
      data: { organizationId: foreignId, userId: foreign.id, tokenHash: tokens.hash(token), csrfTokenHash: tokens.hash(csrf), expiresAt: new Date(Date.now() + 60_000) }
    });
    return client({ cookie: `sf_attendant=${token}`, "x-csrf-token": csrf });
  })();
  assert.deepEqual((await foreignSession("GET", "/tickets")).list, []);
  for (const [method, path, body] of [
    ["GET", `/tickets/${ticketId}`, undefined],
    ["PATCH", `/tickets/${ticketId}`, { status: "CLOSED" }],
    ["POST", `/tickets/${ticketId}/messages`, { content: "x" }]
  ] as const) {
    const hidden = await foreignSession(method, path, body);
    assert.deepEqual([hidden.status, hidden.body.code], [404, "TICKET_NOT_FOUND"], `${method} ${path}`);
  }

  // The same browser cookie does not open the chat for another user, for nobody, or for a disabled owner.
  for (const cookie of [`${chat.sessionCookie}; ${otherSession.cookie}`, chat.sessionCookie]) {
    const intruder = client({ cookie });
    assert.equal((await intruder("GET", `/conversations/${chat.conversationId}/messages`)).status, 401);
    assert.equal((await intruder("GET", "/anonymous-sessions/current")).status, 401);
  }
  assert.equal((await chat.history()).status, 200);
  await prisma.user.update({ where: { id: customer.id }, data: { status: "DISABLED" } });
  assert.equal((await chat.history()).status, 401);
  await prisma.anonymousSession.updateMany({ where: { conversationId: chat.conversationId }, data: { expiresAt: new Date() } });
  assert.equal((await panel("GET", `/tickets/${ticketId}`)).body.chatAvailable, false);
  const anonymous = await openChat("");
  assert.equal((await client({ cookie: `${anonymous.sessionCookie}; ${otherSession.cookie}` })("GET", "/anonymous-sessions/current")).status, 401);

  // A closed conversation refuses messages and new tickets.
  await prisma.conversation.update({ where: { id: anonymous.conversationId }, data: { status: "CLOSED" } });
  for (const refused of [await anonymous.say("Hi"), await anonymous.openTicket()]) {
    assert.deepEqual([refused.status, refused.body.code], [409, "CONVERSATION_CLOSED"]);
  }

  // Concurrent changes never leave the conversation disagreeing with its tickets.
  const race = await openChat("");
  const attempts = await Promise.all([race.openTicket(), race.openTicket(), race.openTicket()]);
  assert.deepEqual(attempts.map((result) => result.status).sort(), [201, 409, 409]);
  const first = attempts.find((result) => result.status === 201)!.body.id;
  await panel("PATCH", `/tickets/${first}`, { status: "RESOLVED" });
  const next = (await race.openTicket()).body.id;
  const consistent = async () => {
    const active = await prisma.ticket.count({ where: { conversationId: race.conversationId, status: { in: ["OPEN", "IN_PROGRESS"] } } });
    assert.equal(await status(race.conversationId), active > 0 ? "ESCALATED" : "OPEN");
  };
  for (let round = 0; round < 6; round += 1) {
    const [a, b] = round % 2 === 0 ? ["RESOLVED", "OPEN"] : ["OPEN", "RESOLVED"];
    const results = await Promise.all([
      panel("PATCH", `/tickets/${first}`, { status: a }),
      panel("PATCH", `/tickets/${next}`, { status: b }),
      panel("POST", `/tickets/${next}/messages`, { content: "Racing" }),
      race.say("Racing too")
    ]);
    assert.equal(results.every((result) => result.status < 500), true, JSON.stringify(results.map((result) => result.text)));
    await consistent();
  }
  await Promise.all([first, next].map((id) => panel("PATCH", `/tickets/${id}`, { status: "RESOLVED" })));
  await consistent();
  assert.equal(await status(race.conversationId), "OPEN");
});
