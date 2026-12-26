"use client";

import Link from "next/link";
import { type SubmitEvent, useState } from "react";
import { apiUrl } from "../../../../lib/api-url";
import {
  articleDraftFromTicket,
  isActive,
  mailtoHref,
  type PanelMessage,
  panelAuthorLabel,
  PRIORITY_LABEL,
  replyErrorMessage,
  STATUS_LABEL,
  telHref,
  type TicketDetail,
  type TicketPriority,
  type TicketStatus,
  withReply
} from "../../../../lib/ticket";
import { MessageThread } from "../../../message-thread";
import { SignedOutNotice } from "../../../signed-out-notice";
import { usePolling } from "../../../use-polling";
import { ArticleDialog } from "../../article-dialog";
import { useLoginRedirect, usePanelRequest } from "../../use-panel-request";

type Props = { initialTicket: TicketDetail; canManageKnowledge: boolean };

export function TicketDetailSection({ initialTicket, canManageKnowledge }: Props) {
  const mutate = usePanelRequest();
  const redirectToLogin = useLoginRedirect();
  const [ticket, setTicket] = useState(initialTicket);
  const [content, setContent] = useState("");
  const [pending, setPending] = useState<"reply" | "change">();
  const [error, setError] = useState<string>();
  const [stale, setStale] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [writingArticle, setWritingArticle] = useState(false);
  const [articleSaved, setArticleSaved] = useState(false);
  const active = isActive(ticket.status);

  /** Leaving the page would discard a reply being written. */
  function sessionLost() {
    if (content.trim()) setSignedOut(true);
    else redirectToLogin();
  }

  // Paused while the article is open: a redirect to the login page would discard what was written there.
  const hold = usePolling(async (signal) => {
    const response = await fetch(`${apiUrl}/tickets/${ticket.id}`, { credentials: "include", cache: "no-store", signal }).catch((reason: unknown) => {
      // A timeout also aborts the signal, but unlike a cancellation it means that the API did not answer.
      if (!signal.aborted || signal.reason?.name === "TimeoutError") setStale(true);
      throw reason;
    });
    if (response.status === 401) return sessionLost();
    if (!response.ok) return setStale(true);
    const latest = (await response.json()) as TicketDetail;
    if (signal.aborted) return;
    setTicket(latest);
    setStale(false);
    setSignedOut(false);
  }, !writingArticle);

  async function reply(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = content.trim();
    if (!message || pending) return;
    const release = hold();
    setPending("reply");
    setError(undefined);
    try {
      const response = await mutate(`/tickets/${ticket.id}/messages`, "POST", { content: message });
      if (response.status === 401) return sessionLost();
      if (!response.ok) return setError(replyErrorMessage(response.status));
      const sent = (await response.json()) as PanelMessage;
      setTicket((current) => withReply(current, sent));
      setContent("");
    } catch {
      setError(replyErrorMessage(0));
    } finally {
      release();
      setPending(undefined);
    }
  }

  async function change(values: { status: TicketStatus } | { priority: TicketPriority }) {
    const release = hold();
    setPending("change");
    setError(undefined);
    try {
      const response = await mutate(`/tickets/${ticket.id}`, "PATCH", values);
      if (response.status === 401) return sessionLost();
      if (!response.ok) return setError("Não foi possível atualizar o ticket.");
      setTicket((current) => ({ ...current, ...values }));
    } catch {
      setError("Não foi possível atualizar o ticket.");
    } finally {
      release();
      setPending(undefined);
    }
  }

  return (
    <>
      <Link className="card-link" href="/admin">Voltar aos tickets</Link>
      <div className="section-heading">
        <h2 className="ticket-title">Ticket {ticket.number}</h2>
        {canManageKnowledge && !active && (
          <button className="secondary-button" type="button" onClick={() => { setArticleSaved(false); setWritingArticle(true); }}>Virar artigo</button>
        )}
      </div>
      <p className="notice" role="status">
        {articleSaved && <>Artigo salvo. <Link href="/admin/conhecimento">Abrir base de conhecimento</Link></>}
      </p>
      <p className="ticket-summary">{ticket.summary}</p>
      <dl className="ticket-facts">
        <div>
          <dt>E-mail</dt>
          <dd>{ticket.contactEmail ? <a href={mailtoHref(ticket.contactEmail)}>{ticket.contactEmail}</a> : "Não informado"}</dd>
        </div>
        <div>
          <dt>Telefone</dt>
          <dd>{ticket.contactPhone ? <a href={telHref(ticket.contactPhone)}>{ticket.contactPhone}</a> : "Não informado"}</dd>
        </div>
        <div>
          <dt>Categoria</dt>
          <dd>{ticket.category ?? "Sem categoria"}</dd>
        </div>
        <div className="wide">
          <dt>Descrição</dt>
          <dd className="preserve">{ticket.description}</dd>
        </div>
      </dl>
      <div className="ticket-controls">
        <label>
          Estado
          <select value={ticket.status} disabled={pending !== undefined} onChange={(event) => void change({ status: event.target.value as TicketStatus })}>
            {Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>
          Prioridade
          <select value={ticket.priority} disabled={pending !== undefined} onChange={(event) => void change({ priority: event.target.value as TicketPriority })}>
            {Object.entries(PRIORITY_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
      <h3>Conversa</h3>
      {ticket.messages.length === 0 && <p className="empty">Nenhuma mensagem nesta conversa.</p>}
      <MessageThread label="Conversa do ticket" messages={ticket.messages} authorLabel={panelAuthorLabel} own="ATTENDANT" ready />
      <p className="confirmation-state" role="status">{stale ? "Não foi possível buscar novidades. Tentando de novo…" : ""}</p>
      {signedOut && <SignedOutNotice nextPath={`/admin/tickets/${ticket.id}`} />}
      {active && !ticket.chatAvailable && <p className="human-notice">O cliente não consegue mais abrir esta conversa. Responda pelo e-mail ou telefone acima.</p>}
      {active ? (
        <form className="composer" onSubmit={reply}>
          <label htmlFor="ticket-reply">Sua resposta</label>
          <textarea id="ticket-reply" value={content} onChange={(event) => setContent(event.target.value)} maxLength={4000} required readOnly={pending === "reply"} rows={4} />
          <div><span>{content.length}/4000</span><button type="submit" disabled={pending !== undefined || !content.trim()}>{pending === "reply" ? "Enviando…" : "Responder"}</button></div>
        </form>
      ) : (
        <p className="dialog-hint">Ticket {STATUS_LABEL[ticket.status].toLowerCase()}. Para responder, mude o estado para Aberto ou Em andamento.</p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {writingArticle && (
        <ArticleDialog
          initialDraft={articleDraftFromTicket(ticket)}
          hint="Revise o texto e remova dados pessoais antes de publicar."
          save={(draft) => mutate("/knowledge/articles", "POST", draft)}
          onSaved={() => { setWritingArticle(false); setArticleSaved(true); }}
          onClose={() => setWritingArticle(false)}
        />
      )}
    </>
  );
}
