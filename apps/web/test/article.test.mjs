import assert from "node:assert/strict";
import test from "node:test";
import { indexingLabel, isIndexing, saveErrorMessage, validateDraft } from "../lib/article.ts";

test("article draft follows the API rules", () => {
  const draft = { title: "Prazo de entrega", content: "Cinco dias úteis.", visibility: "PUBLIC" };
  assert.equal(validateDraft(draft), undefined);
  assert.match(validateDraft({ ...draft, title: "  ab " }), /título/);
  assert.match(validateDraft({ ...draft, content: " \n--- " }), /conteúdo/);
});

test("save errors tell the attendant what to do", () => {
  assert.match(saveErrorMessage(401), /sessão expirou/);
  assert.match(saveErrorMessage(409), /Outra pessoa/);
  assert.match(saveErrorMessage(413), /grande demais/);
  assert.match(saveErrorMessage(500), /Tente novamente/);
});

test("indexing state is readable", () => {
  const source = (indexingStatus, active = false) => ({ indexingStatus, active });
  assert.deepEqual([source("PENDING"), source("PROCESSING"), source("FAILED")].map(isIndexing), [true, true, false]);
  assert.equal(indexingLabel(source("SUCCEEDED", true)), "Ativo");
  assert.equal(indexingLabel(source("FAILED")), "Falha na indexação");
});
