"use client";

import { type SubmitEvent, useEffect, useEffectEvent, useRef, useState } from "react";
import { apiUrl } from "../lib/api-url";
import {
  appendSent,
  canRequestHuman,
  type ChatHistory,
  CUSTOMER_LABEL,
  EMPTY_HISTORY,
  sendErrorMessage,
  type SentMessage,
  ticketSuggestion
} from "../lib/chat";
import { MessageThread } from "./message-thread";
import { SignedOutNotice } from "./signed-out-notice";
import { usePolling } from "./use-polling";

const EXPIRED = "Sua conversa anterior expirou. Começamos uma nova: envie sua mensagem de novo.";
const MOVED = "Sua conversa mudou em outra aba. Esta é a atual: confira e envie de novo, se precisar.";
const CLOSED = "Esta conversa foi encerrada. Começamos uma nova: envie sua mensagem de novo.";

function requestHistory(conversationId: string, signal?: AbortSignal) {
  return fetch(`${apiUrl}/conversations/${conversationId}/messages`, { credentials: "include", cache: "no-store", signal });
}

async function isSignedIn(signal?: AbortSignal): Promise<boolean> {
  const response = await fetch(`${apiUrl}/auth/session`, { credentials: "include", cache: "no-store", signal });
  if (!response.ok && response.status !== 401) throw new Error("The login could not be checked");
  return response.ok;
}

async function createSession(): Promise<string> {
  const response = await fetch(`${apiUrl}/anonymous-sessions`, { method: "POST", credentials: "include" });
  if (!response.ok) throw new Error("Anonymous session was not created");
  return ((await response.json()) as { conversationId: string }).conversationId;
}

export function SupportChat() {
  const [conversationId, setConversationId] = useState<string>();
  const [history, setHistory] = useState<ChatHistory>(EMPTY_HISTORY);
  const [loading, setLoading] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const [content, setContent] = useState("");
  const [pending, setPending] = useState<"message" | "ticket" | "conversation">();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [signedOut, setSignedOut] = useState(false);
  const [showEscalation, setShowEscalation] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [contact, setContact] = useState("");
  // Kept between retries of the same ticket only.
  const ticketKey = useRef<string | undefined>(undefined);
  const input = useRef<HTMLTextAreaElement>(null);
  const human = history.mode === "HUMAN";

  function closeEscalation() {
    ticketKey.current = undefined;
    setShowEscalation(false);
    setConfirmed(false);
  }

  function apply(latest: ChatHistory) {
    setHistory(latest);
    if (latest.mode === "HUMAN") closeEscalation();
  }

  /** Forgets the conversation, keeping the text being typed. */
  function reset(message?: string) {
    setConversationId(undefined);
    setHistory(EMPTY_HISTORY);
    closeEscalation();
    setNotice(message);
  }

  async function reload(id: string) {
    const response = await requestHistory(id).catch(() => undefined);
    if (!response?.ok) return undefined;
    return (await response.json().catch(() => undefined)) as ChatHistory | undefined;
  }

  /** Shows the conversation this browser holds now. Undefined when there is none for this user. */
  async function openCurrent(signal?: AbortSignal): Promise<string | undefined> {
    const current = await fetch(`${apiUrl}/anonymous-sessions/current`, { credentials: "include", cache: "no-store", signal });
    if (current.status === 401) return undefined;
    if (!current.ok) throw new Error("The current conversation is unavailable");
    const { conversationId: id } = (await current.json()) as { conversationId: string };
    const response = await requestHistory(id, signal);
    if (!response.ok) throw new Error("The history is unavailable");
    const latest = (await response.json()) as ChatHistory;
    signal?.throwIfAborted();
    setConversationId(id);
    apply(latest);
    return id;
  }

  /**
   * The conversation was refused. An expired login keeps it on screen, because signing in again makes it work; a new
   * session created meanwhile would replace it and belong to nobody. Otherwise follows what another tab may have opened.
   */
  async function recover(signal?: AbortSignal) {
    if (!(await isSignedIn(signal))) return setSignedOut(true);
    setSignedOut(false);
    if (await openCurrent(signal)) setNotice(MOVED);
    else reset(EXPIRED);
  }

  const restore = useEffectEvent(async (signal: AbortSignal) => {
    try {
      await openCurrent(signal);
      setLoading("ready");
    } catch {
      if (!signal.aborted) setLoading("failed");
    }
  });

  useEffect(() => {
    const controller = new AbortController();
    void restore(controller.signal);
    return () => controller.abort();
  }, [attempt]);

  // Goes on after the ticket is resolved, because the attendant may reopen it.
  const attended = human || history.messages.some((message) => message.role === "SYSTEM");
  const hold = usePolling(async (signal) => {
    if (!conversationId) return;
    const response = await requestHistory(conversationId, signal);
    if (response.status === 401 || response.status === 403) return recover(signal);
    if (!response.ok) return;
    const latest = (await response.json()) as ChatHistory;
    if (signal.aborted) return;
    setSignedOut(false);
    apply(latest);
  }, attended && conversationId !== undefined);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = content.trim();
    if (!message || pending || loading !== "ready") return;
    const release = hold();
    setPending("message");
    setError(undefined);
    setContent("");
    const fail = (reason: string) => {
      setError(reason);
      setContent(message);
    };
    try {
      // Another tab may have started a conversation: a new session would replace it.
      let id = conversationId ?? (await openCurrent());
      if (!id) {
        if (!(await isSignedIn())) {
          setSignedOut(true);
          return setContent(message);
        }
        id = await createSession();
        setConversationId(id);
      }
      const response = await fetch(`${apiUrl}/conversations/${id}/messages`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: message })
      });
      if (response.status === 401 || response.status === 403) {
        setContent(message);
        await recover();
      } else if (response.status === 409) {
        setContent(message);
        const next = await createSession();
        reset(CLOSED);
        setConversationId(next);
      } else if (!response.ok) {
        fail(sendErrorMessage(response.status));
      } else {
        const sent = (await response.json()) as SentMessage;
        setNotice(undefined);
        setSignedOut(false);
        ticketKey.current = undefined;
        const latest = await reload(id);
        if (latest) apply(latest);
        else setHistory((current) => appendSent(current, sent));
      }
    } catch {
      fail("Não foi possível enviar a mensagem. Verifique a conexão e tente novamente.");
    } finally {
      release();
      setPending(undefined);
      input.current?.focus();
    }
  }

  async function createTicket() {
    const suggestion = ticketSuggestion(history.messages);
    if (!conversationId || !confirmed || !contact.trim() || !suggestion || pending) return;
    const release = hold();
    setPending("ticket");
    setError(undefined);
    try {
      ticketKey.current ??= crypto.randomUUID();
      const isEmail = contact.includes("@");
      const response = await fetch(`${apiUrl}/tickets`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", "idempotency-key": ticketKey.current },
        body: JSON.stringify({
          conversationId,
          confirmed: true,
          ...suggestion,
          ...(isEmail ? { contactEmail: contact.trim() } : { contactPhone: contact.trim() }),
          category: "GENERAL",
          priority: "MEDIUM"
        })
      });
      if (response.status === 401 || response.status === 403) return await recover();
      // Another tab already asked for a person.
      if (response.status === 409) return void (await openCurrent());
      if (!response.ok) return setError(response.status === 400 ? "Revise o contato informado." : "Não foi possível criar o chamado. Tente novamente.");
      const { number } = (await response.json()) as { number: string };
      setNotice(undefined);
      apply((await reload(conversationId)) ?? { ...history, mode: "HUMAN", ticketNumber: number });
      // The button that had the focus is gone.
      input.current?.focus();
    } catch {
      setError("Não foi possível criar o chamado. Verifique a conexão e tente novamente.");
    } finally {
      release();
      setPending(undefined);
    }
  }

  async function startConversation() {
    if (pending) return;
    const release = hold();
    setPending("conversation");
    setError(undefined);
    try {
      if (!(await isSignedIn())) return setSignedOut(true);
      setSignedOut(false);
      const id = await createSession();
      reset();
      setConversationId(id);
      input.current?.focus();
    } catch {
      setError("Não foi possível iniciar uma conversa agora.");
    } finally {
      release();
      setPending(undefined);
    }
  }

  return (
    <section className="chat" aria-labelledby="chat-title">
      <div className="chat-heading">
        <div>
          <p className="section-label">{human ? "Atendimento humano" : "Assistente de suporte"}</p>
          <h2 id="chat-title">Como podemos ajudar?</h2>
        </div>
        <p>{human ? "Um atendente responde aqui mesmo, nesta conversa." : "As respostas usam apenas fontes públicas aprovadas."}</p>
      </div>
      {!human && history.messages.length > 0 && (
        <div className="chat-actions">
          <button className="secondary-button" type="button" disabled={pending !== undefined} onClick={() => void startConversation()}>
            {pending === "conversation" ? "Iniciando…" : "Nova conversa"}
          </button>
        </div>
      )}
      {loading === "loading" && <p className="empty" role="status">Carregando sua conversa…</p>}
      {loading === "ready" && history.messages.length === 0 && <p className="empty">Descreva sua dúvida. Se não houver evidência suficiente, você poderá solicitar atendimento humano.</p>}
      <MessageThread label="Conversa" messages={history.messages} authorLabel={(message) => CUSTOMER_LABEL[message.role]} own="USER" ready={loading === "ready"} />
      <div role="status">
        {human && (
          <p className="human-notice">
            Chamado {history.ticketNumber} em atendimento. Novas respostas aparecem nesta conversa.
          </p>
        )}
        {notice && <p className="confirmation-state">{notice}</p>}
      </div>
      {canRequestHuman(history) && (
        <button className="link-button" type="button" onClick={() => setShowEscalation((value) => !value)} aria-expanded={showEscalation}>
          {showEscalation ? "Fechar solicitação" : "Solicitar atendimento humano"}
        </button>
      )}
      {showEscalation && !human && (
        <aside className="escalation" aria-labelledby="escalation-title">
          <h3 id="escalation-title">Revise antes de continuar</h3>
          <p>Revise os dados: resumo, categoria e prioridade são sugestões. O chamado só será criado após sua confirmação abaixo.</p>
          <label htmlFor="contact">E-mail ou telefone para retorno</label>
          <input id="contact" value={contact} onChange={(event) => setContact(event.target.value)} autoComplete="email" />
          <label className="confirmation"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> Confirmo que desejo continuar com a abertura do chamado.</label>
          <p className="confirmation-state" role="status">{confirmed && contact.trim() ? "Pronto para criar o chamado." : "Informe um contato e confirme a solicitação para prosseguir."}</p>
          <button type="button" disabled={!confirmed || !contact.trim() || pending !== undefined} onClick={() => void createTicket()}>{pending === "ticket" ? "Criando chamado…" : "Criar chamado confirmado"}</button>
        </aside>
      )}
      <form className="composer" onSubmit={submit}>
        <label htmlFor="support-message">Sua mensagem</label>
        <textarea ref={input} id="support-message" value={content} onChange={(event) => setContent(event.target.value)} maxLength={4000} required readOnly={pending === "message"} rows={3} />
        <div><span>{content.length}/4000</span><button type="submit" disabled={pending !== undefined || loading !== "ready"}>{pending === "message" ? (human ? "Enviando…" : "Buscando fontes…") : "Enviar mensagem"}</button></div>
      </form>
      {loading === "failed" && (
        <div className="chat-actions">
          <p className="error" role="alert">Não foi possível recuperar sua conversa.</p>
          <button className="secondary-button" type="button" onClick={() => { setLoading("loading"); setAttempt((value) => value + 1); }}>Tentar novamente</button>
        </div>
      )}
      {signedOut && <SignedOutNotice nextPath="/" />}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
