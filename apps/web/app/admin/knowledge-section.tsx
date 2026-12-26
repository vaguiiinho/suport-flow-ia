"use client";

import { useEffect, useState } from "react";
import { apiUrl } from "../../lib/api-url";
import { deleteErrorMessage, indexingLabel, isIndexing, type Source } from "../../lib/article";
import { ArticleDialog } from "./article-dialog";
import { ConfirmDialog } from "./confirm-dialog";
import { PdfDialog } from "./pdf-dialog";

type Props = {
  canManage: boolean;
  initialSources: Source[];
  mutate: (path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) => Promise<Response>;
};

export function KnowledgeSection({ canManage, initialSources, mutate }: Props) {
  const [sources, setSources] = useState(initialSources);
  const [editing, setEditing] = useState<Source | "new" | "pdf">();
  const [deleting, setDeleting] = useState<Source>();
  const [notice, setNotice] = useState<string>();
  const indexing = sources.some(isIndexing);

  // Saved articles are indexed in the background, so refresh until the queue is empty.
  useEffect(() => {
    if (!indexing) return;
    const controller = new AbortController();
    const timer = setInterval(async () => {
      try {
        const response = await fetch(`${apiUrl}/knowledge/sources`, { credentials: "include", signal: controller.signal });
        if (response.ok) setSources((await response.json()) as Source[]);
      } catch {
        // The next tick tries again.
      }
    }, 3000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
    // `sources` restarts the timer after a save, which discards a response requested before it.
  }, [indexing, sources]);

  function saved(source: Source) {
    setSources((current) =>
      current.some((item) => item.id === source.id)
        ? current.map((item) => (item.id === source.id ? source : item))
        : [source, ...current]
    );
    setNotice(source.type === "PDF" ? `PDF "${source.title}" ${source.version > 1 ? "atualizado" : "enviado"}.` : `Artigo "${source.title}" salvo.`);
    setEditing(undefined);
  }

  function open(target: Source | "new" | "pdf") {
    setNotice(undefined);
    setEditing(target);
  }

  async function remove(source: Source): Promise<string | undefined> {
    const response = await mutate(`/knowledge/${source.type === "PDF" ? "pdfs" : "articles"}/${source.id}`, "DELETE");
    // Not found means that someone else already deleted it.
    if (!response.ok && response.status !== 404) return deleteErrorMessage(response.status);
    setSources((current) => current.filter((item) => item.id !== source.id));
    setNotice(`"${source.title}" excluído.`);
    return undefined;
  }

  const selected = editing === "new" || editing === "pdf" ? undefined : editing;
  const showPdfDialog = editing === "pdf" || selected?.type === "PDF";
  return (
    <>
      <div className="section-heading">
        <h2>Base de conhecimento</h2>
        {canManage && (
          <div className="section-actions">
            <button className="secondary-button" type="button" onClick={() => open("pdf")}>Enviar PDF</button>
            <button type="button" onClick={() => open("new")}>Novo artigo</button>
          </div>
        )}
      </div>
      <p className="notice" role="status">{notice}</p>
      <div className="admin-list">
        {sources.length === 0 && <p className="empty">Nenhum documento cadastrado.</p>}
        {sources.map((source) => (
          <article className="admin-card" key={source.id}>
            <strong>{source.title}</strong>
            <p>{source.type === "ARTICLE" ? "Artigo" : "PDF"} · {source.visibility === "PUBLIC" ? "Público" : "Interno"} · versão {source.version}</p>
            <small>{indexingLabel(source)}</small>
            {canManage && (
              <div className="card-actions">
                <button className="secondary-button" type="button" aria-label={`${source.type === "PDF" ? "Atualizar" : "Editar"} ${source.title}`} onClick={() => open(source)}>{source.type === "PDF" ? "Atualizar" : "Editar"}</button>
                <button className="secondary-button danger-text" type="button" aria-label={`Excluir ${source.title}`} onClick={() => { setNotice(undefined); setDeleting(source); }}>Excluir</button>
              </div>
            )}
          </article>
        ))}
      </div>
      {showPdfDialog && (
        <PdfDialog pdf={selected} upload={(form) => mutate("/knowledge/pdfs", "POST", form)} onSaved={saved} onClose={() => setEditing(undefined)} />
      )}
      {editing && !showPdfDialog && (
        <ArticleDialog
          article={selected}
          save={(draft) => selected ? mutate(`/knowledge/articles/${selected.id}`, "PATCH", draft) : mutate("/knowledge/articles", "POST", draft)}
          onSaved={saved}
          onClose={() => setEditing(undefined)}
        />
      )}
      {deleting && (
        <ConfirmDialog title={deleting.type === "PDF" ? "Excluir PDF" : "Excluir artigo"} confirmLabel="Excluir" danger onConfirm={() => remove(deleting)} onClose={() => setDeleting(undefined)}>
          {`"${deleting.title}" sai da base e deixa de ser usado no chat. Não é possível desfazer.`}
        </ConfirmDialog>
      )}
    </>
  );
}
