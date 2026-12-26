"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ChatMessage } from "../lib/chat";

type Props<T extends ChatMessage> = {
  label: string;
  messages: T[];
  authorLabel: (message: T) => string;
  /** The side of the person reading, whose messages are aligned to the end. */
  own: ChatMessage["role"];
  /** False while the history is loading, so it is not announced as new messages. */
  ready: boolean;
};

export function MessageThread<T extends ChatMessage>({ label, messages, authorLabel, own, ready }: Props<T>) {
  const list = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const [live, setLive] = useState(false);
  const lastId = messages.at(-1)?.id;

  // Turned on after the history is on screen, so only later messages are read aloud.
  useEffect(() => {
    if (ready) setLive(true);
  }, [ready]);

  useLayoutEffect(() => {
    const element = list.current;
    if (element && atEnd.current) element.scrollTop = element.scrollHeight;
  }, [lastId]);

  return (
    <div
      ref={list}
      className="messages"
      role="log"
      aria-label={label}
      aria-live={live ? "polite" : "off"}
      aria-relevant="additions"
      tabIndex={0}
      onScroll={({ currentTarget }) => {
        atEnd.current = currentTarget.scrollHeight - currentTarget.scrollTop - currentTarget.clientHeight < 40;
      }}
    >
      {messages.map((message) => (
        <article className={`message ${message.role.toLowerCase()}${message.role === own ? " own" : ""}`} key={message.id}>
          <p className="message-label">{authorLabel(message)}</p>
          <p>{message.content}</p>
          {message.fallback && <p className="fallback">Esta resposta é um fallback seguro: não completamos lacunas sem fontes.</p>}
          {message.citations.length > 0 && (
            <ul className="citations" aria-label="Fontes da resposta">
              {message.citations.map((citation) => <li key={citation.chunkId}>{citation.title}{citation.page ? ` · página ${citation.page}` : ""}</li>)}
            </ul>
          )}
        </article>
      ))}
    </div>
  );
}
