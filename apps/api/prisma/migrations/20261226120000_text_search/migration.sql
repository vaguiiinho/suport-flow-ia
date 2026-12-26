-- Full-text search replaces embeddings. The embedding columns stay, unused, so the previous release can be restored.
ALTER TABLE "KnowledgeChunk" ADD COLUMN "searchVector" tsvector;

-- Used for both documents and questions, so words match with or without accents.
CREATE FUNCTION knowledge_search_text(value TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
AS $$ SELECT translate(lower(value), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn') $$;

-- A trigger keeps the vector right for any writer. Titles never change in place: an edit creates a new version.
CREATE FUNCTION knowledge_chunk_search_vector() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  SELECT setweight(to_tsvector('portuguese', knowledge_search_text(source."title")), 'A')
      || setweight(to_tsvector('portuguese', knowledge_search_text(NEW."content")), 'B')
    INTO NEW."searchVector"
    FROM "KnowledgeSource" AS source
   WHERE source."id" = NEW."sourceId";
  RETURN NEW;
END $$;

CREATE TRIGGER "KnowledgeChunk_searchVector"
  BEFORE INSERT OR UPDATE OF "content", "sourceId" ON "KnowledgeChunk"
  FOR EACH ROW EXECUTE FUNCTION knowledge_chunk_search_vector();

-- Fires the trigger for the existing chunks.
UPDATE "KnowledgeChunk" SET "content" = "content";

CREATE INDEX "KnowledgeChunk_searchVector_idx" ON "KnowledgeChunk" USING GIN ("searchVector");

-- Sources that only failed because of the embedding provider can now be indexed.
WITH requeued AS (
  UPDATE "IngestionJob" AS job
     SET "status" = 'PENDING', "attempts" = 0, "progress" = 0, "availableAt" = NOW(), "claimedAt" = NULL,
         "claimedBy" = NULL, "heartbeatAt" = NULL, "errorCode" = NULL, "errorMessage" = NULL,
         "completedAt" = NULL, "updatedAt" = NOW()
    FROM (
      SELECT DISTINCT ON (latest."sourceId") latest."id", latest."status", latest."errorCode"
        FROM "IngestionJob" AS latest
        JOIN "KnowledgeSource" AS source ON source."id" = latest."sourceId" AND source."deletedAt" IS NULL
       ORDER BY latest."sourceId", latest."createdAt" DESC
    ) AS last_job
   WHERE job."id" = last_job."id" AND last_job."status" = 'FAILED' AND last_job."errorCode" LIKE 'EMBEDDING\_%'
  RETURNING job."sourceId"
)
UPDATE "KnowledgeSource" SET "indexingStatus" = 'PENDING', "updatedAt" = NOW()
 WHERE "active" = false AND "id" IN (SELECT "sourceId" FROM requeued);
