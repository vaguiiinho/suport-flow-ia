import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { DEMO_ARTICLES } from "./demo-knowledge.mjs";
import { readDemoConfig } from "./demo-seed.mjs";

test("demo data stays off unless explicitly enabled", () => {
  assert.deepEqual(readDemoConfig({}), { user: null, knowledge: false });
  assert.deepEqual(readDemoConfig({ DEMO_USER_ENABLED: "false", DEMO_USER_PASSWORD: "x" }), {
    user: null,
    knowledge: false
  });
});

test("demo user has default credentials that the environment can override", () => {
  assert.deepEqual(readDemoConfig({ DEMO_USER_ENABLED: "true", DEMO_USER_EMAIL: "", DEMO_USER_PASSWORD: "" }).user, {
    email: "demo@supportflow.local",
    password: "demo"
  });
  assert.deepEqual(
    readDemoConfig({ DEMO_USER_ENABLED: "true", DEMO_USER_EMAIL: " Ana@Example.com ", DEMO_USER_PASSWORD: "s3nha" })
      .user,
    { email: "ana@example.com", password: "s3nha" }
  );
  assert.throws(() => readDemoConfig({ DEMO_USER_ENABLED: "true", DEMO_USER_EMAIL: "demo" }), /DEMO_USER_EMAIL/);
});

test("demo articles satisfy the knowledge domain rules", () => {
  const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  assert.equal(new Set(DEMO_ARTICLES.map((article) => article.familyId)).size, DEMO_ARTICLES.length);
  for (const article of DEMO_ARTICLES) {
    assert.match(article.familyId, uuidV4);
    assert.ok(article.title.length >= 3 && article.title.length <= 160);
    assert.ok(["PUBLIC", "INTERNAL"].includes(article.visibility));
    assert.equal(article.content, article.content.replace(/\r\n?/g, "\n").trim());
  }
});

test("seed and API use the same ingestion strategy version", async () => {
  const pattern = /INGESTION_STRATEGY_VERSION = "([^"]+)"/;
  const seed = await readFile(new URL("./demo-seed.mjs", import.meta.url), "utf8");
  const service = await readFile(
    new URL("../src/modules/knowledge/application/knowledge.service.ts", import.meta.url),
    "utf8"
  );
  assert.equal(seed.match(pattern)?.[1], service.match(pattern)?.[1]);
});
