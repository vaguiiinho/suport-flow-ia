import { TextExtractor } from "./text-extractor";
import { createChunks } from "./chunker";
import { sanitizeIngestionError, IngestionError } from "./errors";
import { ClaimedIngestionJob, IngestionChunk, IngestionFailure, IngestionSource } from "./types";

export interface IngestionRepositoryPort {
  claimNext(workerId: string, maxAttempts: number, claimTimeoutMs: number): Promise<ClaimedIngestionJob | null>;
  loadSource(job: ClaimedIngestionJob): Promise<IngestionSource | null>;
  heartbeat(job: ClaimedIngestionJob, progress: number): Promise<boolean>;
  complete(job: ClaimedIngestionJob, source: IngestionSource, chunks: IngestionChunk[]): Promise<void>;
  fail(job: ClaimedIngestionJob, failure: IngestionFailure, maxAttempts: number, retryBaseMs: number): Promise<void>;
}

export interface IngestionWorkerOptions {
  workerId: string;
  maxAttempts: number;
  claimTimeoutMs: number;
  retryBaseMs: number;
  chunkMaxCharacters: number;
  chunkOverlapCharacters: number;
}

export class IngestionWorker {
  constructor(
    private readonly repository: IngestionRepositoryPort,
    private readonly extractor: TextExtractor,
    private readonly options: IngestionWorkerOptions
  ) {}

  async runOnce(): Promise<{ processed: boolean; jobId?: string; failure?: IngestionFailure }> {
    const job = await this.repository.claimNext(
      this.options.workerId,
      this.options.maxAttempts,
      this.options.claimTimeoutMs
    );
    if (!job) return { processed: false };
    try {
      await this.process(job);
      return { processed: true, jobId: job.id };
    } catch (error) {
      const failure = sanitizeIngestionError(error);
      await this.repository.fail(job, failure, this.options.maxAttempts, this.options.retryBaseMs);
      return { processed: true, jobId: job.id, failure };
    }
  }

  private async process(job: ClaimedIngestionJob): Promise<void> {
    const source = await this.repository.loadSource(job);
    if (!source || source.organizationId !== job.organizationId || source.id !== job.sourceId) {
      throw new IngestionError("SOURCE_NOT_FOUND", "The source is unavailable for ingestion", false);
    }
    if (!(await this.repository.heartbeat(job, 5))) {
      throw new IngestionError("JOB_CLAIM_LOST", "The ingestion job claim is no longer valid", true);
    }
    const fragments = await this.extractor.extract(source);
    const chunks = createChunks(fragments, {
      maxCharacters: this.options.chunkMaxCharacters,
      overlapCharacters: this.options.chunkOverlapCharacters
    });
    if (!(await this.repository.heartbeat(job, 90))) {
      throw new IngestionError("JOB_CLAIM_LOST", "The ingestion job claim is no longer valid", true);
    }
    await this.repository.complete(job, source, chunks);
  }
}
