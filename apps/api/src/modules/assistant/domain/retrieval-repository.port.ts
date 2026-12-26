import { RetrievedChunk } from "./assistant-types";

export const RETRIEVAL_REPOSITORY = Symbol("RETRIEVAL_REPOSITORY");

export interface RetrievalRepositoryPort {
  /** Returns the chunks that share terms with the question, most relevant first. */
  searchPublic(input: { organizationId: string; question: string; limit: number }): Promise<RetrievedChunk[]>;
  revalidatePublic(organizationId: string, chunkIds: string[]): Promise<RetrievedChunk[]>;
}
