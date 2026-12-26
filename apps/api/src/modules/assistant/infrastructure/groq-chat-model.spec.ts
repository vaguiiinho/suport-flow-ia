import assert from "node:assert/strict";
import test from "node:test";
import { readAssistantConfig } from "../application/assistant-config";
import { GroqChatModel } from "./groq-chat-model";

const config = readAssistantConfig({ GROQ_API_KEY: "test-key" });
const input = {
  instructions: "Answer from the excerpts.",
  question: "Como abro um chamado?",
  chunks: [
    { id: "chunk-1", sourceId: "s", sourceVersion: 1, title: "Chamados", content: "Clique.", position: 0, page: null, relevance: 1 }
  ]
};
const completion = (content: unknown) => ({ model: "openai/gpt-oss-120b", choices: [{ message: { content } }] });
const respond = (body: unknown, status = 200) => (async () => Response.json(body, { status })) as typeof fetch;

test("sends the question and excerpts to Groq and returns the structured answer", async () => {
  let url = "";
  let init: RequestInit = {};
  const model = new GroqChatModel(config, (async (requestUrl: string, requestInit: RequestInit) => {
    url = requestUrl;
    init = requestInit;
    return Response.json(completion('{"answer":"Clique em solicitar.","citationChunkIds":["chunk-1"]}'));
  }) as unknown as typeof fetch);

  assert.deepEqual(await model.answer(input), {
    answer: "Clique em solicitar.",
    citationChunkIds: ["chunk-1"],
    model: "openai/gpt-oss-120b"
  });
  assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal((init.headers as Record<string, string>).authorization, "Bearer test-key");
  const body = JSON.parse(init.body as string);
  assert.equal(body.model, "openai/gpt-oss-120b");
  assert.equal(body.response_format.json_schema.strict, true);
  assert.match(body.messages[1].content, /Como abro um chamado\?[\s\S]*\[chunk-1\] Chamados/);
});

test("rejects missing keys, provider errors and malformed answers", async () => {
  const withoutKey = new GroqChatModel(readAssistantConfig({}), respond({}));
  await assert.rejects(withoutKey.answer(input), /GROQ_API_KEY/);
  await assert.rejects(new GroqChatModel(config, respond({}, 429)).answer(input), /status 429/);
  for (const content of [null, "not json", "null", '{"answer":"x"}', '{"answer":"x","citationChunkIds":[1]}']) {
    await assert.rejects(new GroqChatModel(config, respond(completion(content))).answer(input), /Invalid chat response/);
  }
});
