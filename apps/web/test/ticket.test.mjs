import assert from "node:assert/strict";
import test from "node:test";
import { articleDraftFromTicket, isActive, mailtoHref, panelAuthorLabel, replyErrorMessage, telHref, withReply } from "../lib/ticket.ts";

const ticket = {
  summary: "Prazo de entrega",
  status: "OPEN",
  awaitingReply: true,
  messages: [
    { id: "1", role: "USER", content: "Meu CPF é 000", authorLogin: null },
    { id: "2", role: "ATTENDANT", content: "Cinco dias úteis.", authorLogin: "ana@example.com" }
  ]
};

test("only open tickets accept replies", () => {
  assert.deepEqual(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"].map(isActive), [true, true, false, false]);
  assert.match(replyErrorMessage(409), /Reabra/);
});

test("the article draft is internal and carries only the summary and attendant replies", () => {
  const draft = articleDraftFromTicket(ticket);
  assert.deepEqual(draft, { title: "Prazo de entrega", content: "Prazo de entrega\n\nCinco dias úteis.", visibility: "INTERNAL" });
});

test("a reply starts the work and is not duplicated", () => {
  const reply = { id: "3", role: "ATTENDANT", content: "Ok", authorLogin: null };
  const updated = withReply(withReply(ticket, reply), reply);
  assert.equal(updated.status, "IN_PROGRESS");
  assert.equal(updated.awaitingReply, false);
  assert.equal(updated.messages.length, 3);
});

test("the panel names the author", () => {
  assert.deepEqual(ticket.messages.map(panelAuthorLabel), ["Cliente", "ana@example.com"]);
});

test("contact links cannot inject extra fields", () => {
  assert.equal(mailtoHref("a@b.com?bcc=c@d.com"), "mailto:a@b.com%3Fbcc%3Dc%40d.com");
  assert.equal(telHref("+55 (11) 99999-0000"), "tel:+5511999990000");
});
