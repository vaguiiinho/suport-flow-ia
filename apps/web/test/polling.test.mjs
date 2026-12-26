import assert from "node:assert/strict";
import test from "node:test";
import { createPoller } from "../lib/polling.ts";

const settle = () => new Promise((resolve) => setImmediate(resolve));

function setup(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const page = { visible: true };
  const calls = [];
  const poller = createPoller(() => page.visible);
  poller.start((signal) => new Promise((resolve) => calls.push({ signal, resolve })));
  t.after(() => poller.stop());
  return { page, calls, poller, tick: (ms) => t.mock.timers.tick(ms) };
}

test("never overlaps requests and waits the interval after each one", async (t) => {
  const { calls, tick } = setup(t);
  tick(5000);
  tick(20000);
  assert.equal(calls.length, 1);
  calls[0].resolve();
  await settle();
  tick(4999);
  assert.equal(calls.length, 1);
  tick(1);
  assert.equal(calls.length, 2);
});

test("stops while hidden and fetches as soon as the tab is visible again", (t) => {
  const { page, calls, poller, tick } = setup(t);
  tick(5000);
  page.visible = false;
  poller.visibilityChanged();
  assert.equal(calls[0].signal.aborted, true);
  tick(20000);
  assert.equal(calls.length, 1);
  page.visible = true;
  poller.visibilityChanged();
  assert.equal(calls.length, 2);
});

test("a change aborts the request in flight, which cannot schedule over the new one", async (t) => {
  const { calls, poller, tick } = setup(t);
  tick(5000);
  const release = poller.hold();
  assert.equal(calls[0].signal.aborted, true);
  tick(20000);
  assert.equal(calls.length, 1);
  release();
  release();
  tick(0);
  assert.equal(calls.length, 2);
  calls[0].resolve();
  await settle();
  tick(5000);
  assert.equal(calls.length, 2);
});

test("does nothing after it is stopped", (t) => {
  const { calls, poller, tick } = setup(t);
  poller.stop();
  poller.hold()();
  tick(20000);
  assert.equal(calls.length, 0);
});
