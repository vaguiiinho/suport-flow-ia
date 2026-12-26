"use client";

import { useEffect, useState } from "react";
import { apiUrl } from "../../lib/api-url";
import { indexingLabel, isIndexing, type Source } from "../../lib/article";
import { ArticleDialog } from "./article-dialog";
import { PdfDialog } from "./pdf-dialog";

type Props = {
  canManage: boolean;
  initialSources: Source[];
  mutate: (path: string, method: "POST" | "PATCH", body: unknown) => Promise<Response>;
};

export function KnowledgeSection({ canManage, initialSources, mutate }: Props) {
  const [sources, setSources] = useState(initialSources);
  const [editing, setEditing] = useState<Source | "new" | "pdf">();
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
    setNotice(source.type === "PDF" ? `PDF "${source.title}" enviado.` : `Artigo "${source.title}" salvo.`);
    setEditing(undefined);
  }

  function open(target: Source | "new" | "pdf") {
    setNotice(undefined);
    setEditing(target);
  }

  const article = editing === "new" || editing === "pdf" ? undefined : editing;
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
            <p>{source.type === "ARTICLE" ? "Artigo" : "PDF"} · {source.visibility === "PUBLIC" ? "Público" : "Interno"}</p>
            <small>{indexingLabel(source)}</small>
            {canManage && source.type === "ARTICLE" && (
              <button className="secondary-button" type="button" aria-label={`Editar ${source.title}`} onClick={() => open(source)}>Editar</button>
            )}
          </article>
        ))}
      </div>
      {editing === "pdf" && (
        <PdfDialog upload={(form) => mutate("/knowledge/pdfs", "POST", form)} onSaved={saved} onClose={() => setEditing(undefined)} />
      )}
      {editing && editing !== "pdf" && (
        <ArticleDialog
          article={article}
          save={(draft) => article ? mutate(`/knowledge/articles/${article.id}`, "PATCH", draft) : mutate("/knowledge/articles", "POST", draft)}
          onSaved={saved}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
