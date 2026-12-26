"use client";

import { type SubmitEvent, useState } from "react";
import { type ArticleDraft, CONTENT_MAX, saveErrorMessage, type Source, TITLE_MAX, validateDraft, type Visibility } from "../../lib/article";
import { ModalDialog } from "./modal-dialog";

type Props = {
  /** The article to edit, or undefined to create one. */
  article?: Source;
  /** Suggested content for a new article. */
  initialDraft?: ArticleDraft;
  hint?: string;
  save: (draft: ArticleDraft) => Promise<Response>;
  onSaved: (saved: Source) => void;
  onClose: () => void;
};

export function ArticleDialog({ article, initialDraft, hint, save, onSaved, onClose }: Props) {
  const [initial] = useState<ArticleDraft>(() => ({
    title: article?.title ?? initialDraft?.title ?? "",
    content: article?.content ?? initialDraft?.content ?? "",
    visibility: article?.visibility ?? initialDraft?.visibility ?? "PUBLIC"
  }));
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const change = (values: Partial<ArticleDraft>) => {
    setError(undefined);
    setDraft((current) => ({ ...current, ...values }));
  };

  function requestClose() {
    if (saving) return;
    const changed = (Object.keys(initial) as Array<keyof ArticleDraft>).some((key) => draft[key] !== initial[key]);
    if (!changed || window.confirm("Descartar as alterações deste artigo?")) onClose();
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = validateDraft(draft);
    setError(invalid);
    if (invalid) return;
    setSaving(true);
    try {
      const response = await save(draft);
      if (response.ok) {
        onSaved((await response.json()) as Source);
        return;
      }
      setError(saveErrorMessage(response.status));
    } catch {
      setError(saveErrorMessage(0));
    }
    setSaving(false);
  }

  return (
    <ModalDialog titleId="article-dialog-title" onRequestClose={requestClose}>
      <h2 id="article-dialog-title">{article ? "Editar artigo" : "Novo artigo"}</h2>
      {hint && <p className="dialog-hint">{hint}</p>}
      <form className="composer" onSubmit={submit}>
        <label htmlFor="article-title">Título</label>
        <input id="article-title" value={draft.title} maxLength={TITLE_MAX} required disabled={saving} onChange={(event) => change({ title: event.target.value })} />
        <label htmlFor="article-content">Conteúdo</label>
        <textarea id="article-content" value={draft.content} maxLength={CONTENT_MAX} rows={12} required disabled={saving} aria-describedby="article-content-hint" onChange={(event) => change({ content: event.target.value })} />
        <small id="article-content-hint">Use as palavras que o cliente usaria na pergunta: a busca do assistente é por palavras.</small>
        <label htmlFor="article-visibility">Visibilidade</label>
        <select id="article-visibility" value={draft.visibility} disabled={saving} onChange={(event) => change({ visibility: event.target.value as Visibility })}>
          <option value="PUBLIC">Público: usado no chat</option>
          <option value="INTERNAL">Interno: só no painel</option>
        </select>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button className="secondary-button" type="button" disabled={saving} onClick={requestClose}>Cancelar</button>
          <button type="submit" disabled={saving}>{saving ? "Salvando…" : "Salvar artigo"}</button>
        </div>
      </form>
    </ModalDialog>
  );
}
