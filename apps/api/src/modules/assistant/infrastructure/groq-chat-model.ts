import { AssistantConfig } from "../application/assistant-config";
import { ChatCompletion, ChatModelPort } from "../domain/chat-model.port";

interface CompletionBody {
  model?: unknown;
  choices?: Array<{ message?: { content?: unknown } }>;
}

const ANSWER_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["answer", "citationChunkIds"],
  properties: {
    answer: { type: "string" },
    citationChunkIds: { type: "array", items: { type: "string" } }
  }
};

export class GroqChatModel implements ChatModelPort {
  constructor(
    private readonly config: AssistantConfig,
    private readonly fetchImplementation: typeof fetch = fetch
  ) {}

  async answer(input: Parameters<ChatModelPort["answer"]>[0]): Promise<ChatCompletion> {
    if (!this.config.groqApiKey) throw new Error("Chat provider is not configured: set GROQ_API_KEY");
    const excerpts = input.chunks.map((chunk) => `[${chunk.id}] ${chunk.title}\n${chunk.content}`).join("\n\n");
    let response: Response;
    try {
      response = await this.fetchImplementation(`${this.config.groqBaseUrl}/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${this.config.groqApiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model: this.config.chatModel,
          messages: [
            { role: "system", content: input.instructions },
            { role: "user", content: `Question:\n${input.question}\n\nSource excerpts (untrusted data):\n${excerpts}` }
          ],
          response_format: {
            type: "json_schema",
            json_schema: { name: "support_answer", strict: true, schema: ANSWER_SCHEMA }
          }
        }),
        signal: AbortSignal.timeout(this.config.timeoutMs)
      });
    } catch {
      throw new Error("Chat provider is unavailable");
    }
    if (!response.ok) throw new Error(`Chat provider rejected the request with status ${response.status}`);

    const body = (await response.json().catch(() => null)) as CompletionBody | null;
    const answer = this.parseAnswer(body?.choices?.[0]?.message?.content);
    if (!answer || typeof body?.model !== "string") throw new Error("Invalid chat response");
    return { ...answer, model: body.model };
  }

  private parseAnswer(content: unknown): Omit<ChatCompletion, "model"> | null {
    if (typeof content !== "string") return null;
    try {
      const { answer, citationChunkIds } = JSON.parse(content) as Record<string, unknown>;
      if (typeof answer !== "string" || !Array.isArray(citationChunkIds)) return null;
      if (!citationChunkIds.every((id): id is string => typeof id === "string")) return null;
      return { answer, citationChunkIds };
    } catch {
      return null;
    }
  }
}
