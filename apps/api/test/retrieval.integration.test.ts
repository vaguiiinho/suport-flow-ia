import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service";
import { PrismaRetrievalRepository } from "../src/modules/assistant/infrastructure/prisma-retrieval.repository";

async function setup(context: { after(callback: () => Promise<void>): void }) {
  const prisma = new PrismaService();
  await prisma.$connect();
  const organizationIds: string[] = [];
  context.after(async () => {
    await prisma.knowledgeSource.deleteMany({ where: { organizationId: { in: organizationIds } } });
    await prisma.organization.deleteMany({ where: { id: { in: organizationIds } } });
    await prisma.$disconnect();
  });
  return {
    repository: new PrismaRetrievalRepository(prisma),
    async organization() {
      const { id } = await prisma.organization.create({ data: { name: "Retrieval", slug: `retrieval-${randomUUID()}` } });
      organizationIds.push(id);
      return id;
    },
    async publish(organizationId: string, visibility: "PUBLIC" | "INTERNAL", title: string, content: string) {
      const source = await prisma.knowledgeSource.create({
        data: { organizationId, type: "ARTICLE", visibility, title, content, contentHash: randomUUID(), active: true, indexingStatus: "SUCCEEDED" }
      });
      return prisma.knowledgeChunk.create({
        data: { sourceId: source.id, organizationId, sourceVersion: 1, visibility, strategyVersion: "test-v1", position: 0, content, active: true }
      });
    }
  };
}

test("text search enforces organization and public visibility", async (context) => {
  const { repository, organization, publish } = await setup(context);
  const [organizationA, organizationB] = [await organization(), await organization()];
  const allowed = await publish(organizationA, "PUBLIC", "Público A", "Conteúdo autorizado");
  await publish(organizationA, "INTERNAL", "Interno A", "Conteúdo autorizado");
  await publish(organizationB, "PUBLIC", "Público B", "Conteúdo autorizado");

  const found = await repository.searchPublic({ organizationId: organizationA, question: "conteudo autorizado", limit: 10 });
  assert.deepEqual(found.map((item) => [item.id, item.relevance]), [[allowed.id, 1]]);
  assert.deepEqual(await repository.revalidatePublic(organizationB, [allowed.id]), []);
});

test("text search finds the right demo article and tolerates any input", async (context) => {
  const { repository, organization, publish } = await setup(context);
  const { DEMO_ARTICLES } = await import(new URL("../prisma/demo-knowledge.mjs", `file://${__filename}`).href);
  const organizationId = await organization();
  for (const article of DEMO_ARTICLES) await publish(organizationId, article.visibility, article.title, article.content);
  const search = (question: string) => repository.searchPublic({ organizationId, question, limit: 6 });

  const expected: Array<[string, RegExp]> = [
    ["Como abro um chamado?", /^Como abrir um chamado/],
    ["nao consigo entrar no sistema, da erro na senha", /^Não consigo entrar/],
    ["o que quer dizer chamado resolvido?", /^O que significa cada estado/],
    ["De onde vem as respostas?", /^De onde vêm/],
    ["qual o limite de caracteres da mensagem", /^O que é o SupportFlow/]
  ];
  // The model reads several excerpts, so the right article must be near the top, not necessarily first.
  for (const [question, title] of expected) {
    const top = (await search(question)).slice(0, 3).map((chunk) => chunk.title);
    assert.ok(top.some((candidate) => title.test(candidate)), `${question} -> ${top.join(" | ")}`);
  }

  for (const question of ["Qual é a política de reembolso?", "???", "não", "a\\b'c \0 | & ! <-> :*"]) {
    const [best] = await search(question);
    assert.ok(!best || best.relevance < 1, question);
  }
});
