import assert from "node:assert/strict";
import test from "node:test";
import { appendSent, canRequestHuman, EMPTY_HISTORY, sendErrorMessage, ticketSuggestion } from "../lib/chat.ts";

const message = { id: "m1", content: "Qual o prazo?", createdAt: "2026-01-01T00:00:00Z" };
const answer = { answer: "Cinco dias.", citations: [], fallback: false, createdAt: "2026-01-01T00:00:01Z" };

test("a sent message is shown with its answer and can be escalated", () => {
  const history = appendSent(EMPTY_HISTORY, { message, answer });
  assert.deepEqual(history.messages.map((item) => item.role), ["USER", "ASSISTANT"]);
  assert.equal(new Set(history.messages.map((item) => item.id)).size, 2);
  assert.equal(canRequestHuman(history), true);
  assert.equal(canRequestHuman(EMPTY_HISTORY), false);
});

test("without an answer an attendant owns the conversation", () => {
  const history = appendSent(EMPTY_HISTORY, { message, answer: null });
  assert.equal(history.mode, "HUMAN");
  assert.equal(history.messages.length, 1);
  assert.equal(canRequestHuman(history), false);
});

test("the ticket suggestion respects the API limits", () => {
  const ask = (content) => ticketSuggestion([{ role: "USER", content }, { role: "ASSISTANT", content: "Resposta" }]);
  assert.equal(ask("x".repeat(300)).summary.length, 160);
  assert.ok(ask("oi").summary.length >= 3);
  assert.equal(ticketSuggestion([]), undefined);
});

test("send errors are explained", () => {
  assert.match(sendErrorMessage(429), /Aguarde/);
  assert.match(sendErrorMessage(500), /Tente novamente/);
});
