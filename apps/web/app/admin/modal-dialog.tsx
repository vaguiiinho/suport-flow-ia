"use client";

import { type ReactNode, useEffect, useRef } from "react";

type Props = { titleId: string; describedBy?: string; className?: string; onRequestClose: () => void; children: ReactNode };

/** Modal that never closes by itself: it asks the owner, which may keep it open during a request. */
export function ModalDialog({ titleId, describedBy, className, onRequestClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={className ? `article-dialog ${className}` : "article-dialog"}
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      onKeyDown={(event) => {
        // Handled here because browsers let a second Escape skip the cancel event, even during a request.
        if (event.key !== "Escape") return;
        event.preventDefault();
        onRequestClose();
      }}
      onCancel={(event) => {
        // A file picker also fires a cancel event, which bubbles up to here.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onRequestClose();
      }}
    >
      {children}
    </dialog>
  );
}
