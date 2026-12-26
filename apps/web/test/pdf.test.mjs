import assert from "node:assert/strict";
import test from "node:test";
import { PDF_MAX_BYTES, pdfForm, titleFromFileName, uploadErrorMessage, validatePdf } from "../lib/pdf.ts";

test("PDF draft follows the API rules", () => {
  const draft = { title: "Guia de troca", visibility: "PUBLIC", file: { name: "Guia.PDF", size: 10 } };
  assert.equal(validatePdf(draft), undefined);
  assert.match(validatePdf({ ...draft, file: undefined }), /Escolha/);
  assert.match(validatePdf({ ...draft, file: { name: "guia.docx", size: 10 } }), /precisa ser um PDF/);
  assert.match(validatePdf({ ...draft, file: { name: "guia.pdf", size: 0 } }), /vazio/);
  assert.match(validatePdf({ ...draft, file: { name: "guia.pdf", size: PDF_MAX_BYTES + 1 } }), /10 MB/);
  assert.match(validatePdf({ ...draft, title: " a " }), /título/);
});

test("upload form carries the fields and the type the API requires", async () => {
  const form = pdfForm(" Guia ", "INTERNAL", new File(["%PDF-"], "guia.pdf"));
  assert.deepEqual([form.get("title"), form.get("visibility")], ["Guia", "INTERNAL"]);
  assert.equal(form.get("file").type, "application/pdf");
  assert.equal(await form.get("file").text(), "%PDF-");
  assert.equal(form.has("sourceId"), false);
  assert.equal(pdfForm("Guia", "PUBLIC", new File(["%PDF-"], "guia.pdf"), "source-id").get("sourceId"), "source-id");
});

test("title suggestion and upload errors are readable", () => {
  assert.equal(titleFromFileName("guia_de-troca.PDF"), "guia de troca");
  assert.match(uploadErrorMessage(422, "PDF_WITHOUT_EXTRACTABLE_TEXT"), /texto selecionável/);
  assert.match(uploadErrorMessage(422, "PDF_INVALID"), /ler o PDF/);
  assert.match(uploadErrorMessage(413), /10 MB/);
  assert.match(uploadErrorMessage(403), /permissão/);
  assert.match(uploadErrorMessage(404), /não existe mais/);
  assert.match(uploadErrorMessage(409), /Outra pessoa/);
  assert.match(uploadErrorMessage(502), /Tente novamente/);
});
