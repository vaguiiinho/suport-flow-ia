export type Visibility = "PUBLIC" | "INTERNAL";

export type Source = {
  id: string;
  title: string;
  type: "ARTICLE" | "PDF";
  visibility: Visibility;
  content?: string;
  indexingStatus: "PENDING" | "PROCESSING" | "SUCCEEDED" | "FAILED";
  active: boolean;
  version: number;
};

export type ArticleDraft = { title: string; content: string; visibility: Visibility };

export const TITLE_MAX = 160;
// Lower than the API character limit because the request body is capped at 100 KB and accents take two bytes.
export const CONTENT_MAX = 50_000;

/** Mirrors the API rules to give immediate feedback; the API remains the authority. */
export function validateDraft({ title, content }: ArticleDraft): string | undefined {
  if (title.trim().length < 3) return "O título precisa ter pelo menos 3 caracteres.";
  if (!/[\p{L}\p{N}]/u.test(content)) return "Escreva o conteúdo do artigo.";
  return undefined;
}

export function saveErrorMessage(status: number): string {
  if (status === 401) return "Sua sessão expirou. Entre novamente em outra aba e salve de novo; o texto continua aqui.";
  if (status === 403) return "Seu usuário não tem permissão para alterar a base de conhecimento.";
  if (status === 404) return "Este artigo não existe mais.";
  if (status === 409) return "Outra pessoa alterou este artigo agora. Copie seu texto, feche e abra o artigo de novo.";
  if (status === 413) return "O artigo é grande demais. Divida o conteúdo em artigos menores.";
  if (status === 400 || status === 422) return "Dados inválidos. Revise o título e o conteúdo.";
  return "Não foi possível salvar o artigo. Tente novamente.";
}

export function deleteErrorMessage(status: number): string {
  if (status === 401) return "Sua sessão expirou. Entre novamente e tente de novo.";
  if (status === 403) return "Seu usuário não tem permissão para alterar a base de conhecimento.";
  return "Não foi possível excluir. Tente novamente.";
}

export function isIndexing(source: Source): boolean {
  return source.indexingStatus === "PENDING" || source.indexingStatus === "PROCESSING";
}

export function indexingLabel(source: Source): string {
  if (isIndexing(source)) return "Indexando…";
  if (source.indexingStatus === "FAILED") return "Falha na indexação";
  return source.active ? "Ativo" : "Inativo";
}
