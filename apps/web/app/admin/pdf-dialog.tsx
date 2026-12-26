"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { type Source, TITLE_MAX, type Visibility } from "../../lib/article";
import { type PdfDraft, pdfForm, titleFromFileName, uploadErrorMessage, validatePdf } from "../../lib/pdf";

type Props = {
  /** The PDF to replace, or undefined to send a new one. */
  pdf?: Source;
  upload: (form: FormData) => Promise<Response>;
  onSaved: (saved: Source) => void;
  onClose: () => void;
};

export function PdfDialog({ pdf, upload, onSaved, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<PdfDraft>({ title: pdf?.title ?? "", visibility: pdf?.visibility ?? "PUBLIC", file: undefined });
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  const change = (values: Partial<PdfDraft>) => {
    setError(undefined);
    setDraft((current) => ({ ...current, ...values }));
  };

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function requestClose() {
    if (!sending) onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = validatePdf(draft);
    setError(invalid);
    if (invalid || !draft.file) return;
    setSending(true);
    try {
      const response = await upload(pdfForm(draft.title, draft.visibility, draft.file, pdf?.id));
      if (response.ok) {
        onSaved((await response.json()) as Source);
        return;
      }
      // A proxy in front of the API may answer with HTML instead of JSON.
      const body = (await response.json().catch(() => undefined)) as { code?: string } | undefined;
      setError(uploadErrorMessage(response.status, body?.code));
    } catch {
      setError(uploadErrorMessage(0));
    }
    setSending(false);
  }

  return (
    <dialog
      ref={dialog}
      className="article-dialog"
      aria-labelledby="pdf-dialog-title"
      onKeyDown={(event) => {
        // Handled here because browsers let a second Escape skip the cancel event, even during the upload.
        if (event.key !== "Escape") return;
        event.preventDefault();
        requestClose();
      }}
      onCancel={(event) => {
        // The file picker also fires a cancel event, which bubbles up to here.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        requestClose();
      }}
    >
      <h2 id="pdf-dialog-title">{pdf ? "Atualizar PDF" : "Enviar PDF"}</h2>
      <form className="composer" onSubmit={submit} noValidate>
        {pdf && <p className="dialog-hint">O arquivo novo substitui o atual, que continua respondendo no chat até a indexação terminar. Se você mudar de público para interno, ele sai do chat na hora.</p>}
        <label htmlFor="pdf-file">{pdf ? "Novo arquivo" : "Arquivo"}</label>
        <input
          id="pdf-file"
          type="file"
          accept="application/pdf,.pdf"
          disabled={sending}
          aria-describedby="pdf-file-hint"
          onChange={(event) => {
            const file = event.target.files?.[0];
            change({ file, title: draft.title || titleFromFileName(file?.name ?? "") });
          }}
        />
        <small id="pdf-file-hint">Até 10 MB e 100 páginas, sem senha e com texto selecionável.</small>
        <label htmlFor="pdf-title">Título</label>
        <input id="pdf-title" value={draft.title} maxLength={TITLE_MAX} disabled={sending} onChange={(event) => change({ title: event.target.value })} />
        <label htmlFor="pdf-visibility">Visibilidade</label>
        <select id="pdf-visibility" value={draft.visibility} disabled={sending} onChange={(event) => change({ visibility: event.target.value as Visibility })}>
          <option value="PUBLIC">Público: usado no chat</option>
          <option value="INTERNAL">Interno: só no painel</option>
        </select>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button className="secondary-button" type="button" disabled={sending} onClick={requestClose}>Cancelar</button>
          <button type="submit" disabled={sending}>{sending ? "Enviando…" : pdf ? "Atualizar PDF" : "Enviar PDF"}</button>
        </div>
      </form>
    </dialog>
  );
}
