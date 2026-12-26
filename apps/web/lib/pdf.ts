import { saveErrorMessage, TITLE_MAX, type Visibility } from "./article.ts";

export type PdfDraft = { title: string; visibility: Visibility; file: File | undefined };

// Default of PDF_MAX_BYTES in the API.
export const PDF_MAX_BYTES = 10 * 1024 * 1024;

const TOO_LARGE = "O PDF é grande demais. O limite é 10 MB.";

const REJECTIONS: Record<string, string> = {
  PDF_EMPTY: "O PDF está vazio.",
  PDF_ENCRYPTED: "O PDF tem senha ou restrições. Envie uma versão sem proteção.",
  PDF_TOO_MANY_PAGES: "O PDF tem páginas demais. Divida o conteúdo em arquivos menores.",
  PDF_WITHOUT_EXTRACTABLE_TEXT: "O PDF não tem texto selecionável, como uma página digitalizada. Envie uma versão com texto."
};

/** Suggests a title from the file name: "guia_de-troca.pdf" becomes "guia de troca". */
export function titleFromFileName(name: string): string {
  return name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim().slice(0, TITLE_MAX);
}

/** Mirrors the API rules to give immediate feedback; the API remains the authority. */
export function validatePdf({ title, file }: PdfDraft): string | undefined {
  if (!file) return "Escolha um arquivo PDF.";
  if (!/\.pdf$/i.test(file.name)) return "O arquivo precisa ser um PDF.";
  if (file.size === 0) return REJECTIONS.PDF_EMPTY;
  if (file.size > PDF_MAX_BYTES) return TOO_LARGE;
  if (title.trim().length < 3) return "O título precisa ter pelo menos 3 caracteres.";
  return undefined;
}

/** With a source id, the API stores the file as a new version of that document. */
export function pdfForm(title: string, visibility: Visibility, file: File, sourceId?: string): FormData {
  const form = new FormData();
  form.set("title", title.trim());
  form.set("visibility", visibility);
  if (sourceId) form.set("sourceId", sourceId);
  // Browsers leave the type empty when the system does not know the .pdf extension, and the API requires it.
  form.set("file", new File([file], file.name, { type: "application/pdf" }));
  return form;
}

export function uploadErrorMessage(status: number, code?: string): string {
  if (status === 401) return "Sua sessão expirou. Entre novamente em outra aba e envie de novo.";
  if (status === 403) return saveErrorMessage(status);
  if (status === 404) return "Este PDF não existe mais.";
  if (status === 409) return "Outra pessoa atualizou este PDF agora. Feche e tente de novo.";
  if (status === 413) return TOO_LARGE;
  if (status === 422) return REJECTIONS[code ?? ""] ?? "Não foi possível ler o PDF. Verifique se o arquivo abre normalmente.";
  if (status === 400) return "Dados inválidos. Revise o título.";
  return "Não foi possível enviar o PDF. Tente novamente.";
}
