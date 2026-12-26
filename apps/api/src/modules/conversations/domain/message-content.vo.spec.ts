import assert from "node:assert/strict";
import test from "node:test";
import { InvalidMessageContentError } from "./conversation-errors";
import { MessageContent } from "./message-content.vo";

test("trims the text and accepts 1 to 4000 characters", () => {
  assert.equal(MessageContent.create("  a  ").value, "a");
  assert.equal(MessageContent.create("a".repeat(4000)).value.length, 4000);
});

test("rejects blank or oversized text", () => {
  for (const input of ["", " \n\t ", "a".repeat(4001)]) {
    assert.throws(() => MessageContent.create(input), InvalidMessageContentError);
  }
});

test("a configured limit can lower the maximum but not raise it", () => {
  assert.throws(() => MessageContent.create("abcd", 3), InvalidMessageContentError);
  assert.throws(() => MessageContent.create("a".repeat(4001), 10_000), InvalidMessageContentError);
});
