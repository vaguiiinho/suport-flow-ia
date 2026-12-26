import { Injectable } from "@nestjs/common";
import { Prisma } from "../../../generated/prisma/client";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { RetrievedChunk } from "../domain/assistant-types";
import { RetrievalRepositoryPort } from "../domain/retrieval-repository.port";

// Common words that the Portuguese dictionary only drops when accented; the search text has no accents.
const ACCENTED_STOP_WORDS = /(?<![\p{L}\p{N}])(?:n[ãa]o|s[ãa]o|voc[êe]s?|est[áã]o?|j[áa]|s[óo]|h[áa]|at[ée]|tamb[ée]m|ser[áa])(?![\p{L}\p{N}])/giu;

@Injectable()
export class PrismaRetrievalRepository implements RetrievalRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async searchPublic(input: { organizationId: string; question: string; limit: number }): Promise<RetrievedChunk[]> {
    const question = input.question.replaceAll("\0", "").replace(ACCENTED_STOP_WORDS, " ");
    // Any shared term makes a chunk a candidate. Ranking puts first the ones that cover more of the question.
    return this.prisma.$queryRaw<RetrievedChunk[]>(Prisma.sql`
      WITH term AS (
        SELECT unnest(tsvector_to_array(to_tsvector('portuguese', knowledge_search_text(${question})))) AS lexeme
      ), query AS (
        SELECT array_agg(lexeme) AS lexemes,
               string_agg('''' || replace(replace(lexeme, '\\', '\\\\'), '''', '''''') || '''', ' | ')::tsquery AS terms
        FROM term
      )
      SELECT chunk."id", chunk."sourceId", chunk."sourceVersion", source."title", chunk."content", chunk."position", chunk."page",
             (SELECT count(*) FROM unnest(query.lexemes) AS lexeme
               WHERE lexeme = ANY(tsvector_to_array(chunk."searchVector")))::float / cardinality(query.lexemes) AS "relevance"
      FROM query
      INNER JOIN "KnowledgeChunk" AS chunk ON chunk."searchVector" @@ query.terms
      INNER JOIN "KnowledgeSource" AS source ON source."id" = chunk."sourceId"
      WHERE chunk."organizationId" = ${input.organizationId}::uuid
        AND chunk."visibility" = 'PUBLIC'
        AND chunk."active" = true
        AND source."organizationId" = ${input.organizationId}::uuid
        AND source."visibility" = 'PUBLIC'
        AND source."active" = true
        AND source."indexingStatus" = 'SUCCEEDED'
        AND source."deletedAt" IS NULL
      ORDER BY "relevance" DESC, ts_rank(chunk."searchVector", query.terms) DESC, chunk."id"
      LIMIT ${input.limit}`);
  }

  async revalidatePublic(organizationId: string, chunkIds: string[]): Promise<RetrievedChunk[]> {
    if (chunkIds.length === 0) return [];
    return this.prisma.$queryRaw<RetrievedChunk[]>(Prisma.sql`
      SELECT chunk."id", chunk."sourceId", chunk."sourceVersion", source."title", chunk."content", chunk."position", chunk."page", 1::float AS "relevance"
      FROM "KnowledgeChunk" AS chunk
      INNER JOIN "KnowledgeSource" AS source ON source."id" = chunk."sourceId"
      WHERE chunk."organizationId" = ${organizationId}::uuid
        AND chunk."id" IN (${Prisma.join(chunkIds.map((id) => Prisma.sql`${id}::uuid`))})
        AND chunk."visibility" = 'PUBLIC' AND chunk."active" = true
        AND source."organizationId" = ${organizationId}::uuid
        AND source."visibility" = 'PUBLIC' AND source."active" = true
        AND source."indexingStatus" = 'SUCCEEDED' AND source."deletedAt" IS NULL`);
  }
}
