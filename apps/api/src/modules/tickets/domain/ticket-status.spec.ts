import assert from "node:assert/strict";
import test from "node:test";
import { TicketNotActiveError } from "./ticket-errors";
import { conversationStatusFor, isAwaitingReply, ticketStatusAfterReply } from "./ticket-status";

test("the conversation follows the active tickets, and a closed one stays closed", () => {
  assert.equal(conversationStatusFor("OPEN", true), "ESCALATED");
  assert.equal(conversationStatusFor("ESCALATED", false), "OPEN");
  assert.equal(conversationStatusFor("CLOSED", true), "CLOSED");
});

test("a reply moves an active ticket to in progress and is refused on an inactive one", () => {
  assert.equal(ticketStatusAfterReply("OPEN"), "IN_PROGRESS");
  assert.equal(ticketStatusAfterReply("IN_PROGRESS"), "IN_PROGRESS");
  for (const status of ["RESOLVED", "CLOSED"] as const) {
    assert.throws(() => ticketStatusAfterReply(status), TicketNotActiveError);
  }
});

test("only an active ticket whose customer spoke last awaits a reply", () => {
  assert.equal(isAwaitingReply("OPEN", "USER"), true);
  assert.equal(isAwaitingReply("IN_PROGRESS", "ATTENDANT"), false);
  assert.equal(isAwaitingReply("IN_PROGRESS", "ASSISTANT"), false);
  assert.equal(isAwaitingReply("RESOLVED", "USER"), false);
  assert.equal(isAwaitingReply("OPEN", undefined), false);
});
