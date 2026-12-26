"use client";

import { type ReactNode, useState } from "react";
import { ModalDialog } from "./modal-dialog";

type Props = {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  /** Runs the action. Resolves to an error message, or to undefined when it succeeded. */
  onConfirm: () => Promise<string | undefined>;
  onClose: () => void;
};

export function ConfirmDialog({ title, children, confirmLabel, danger, onConfirm, onClose }: Props) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  function requestClose() {
    if (!busy) onClose();
  }

  async function confirm() {
    setError(undefined);
    setBusy(true);
    const failure = await onConfirm().catch(() => "Falha de conexão. Tente novamente.");
    if (failure === undefined) return onClose();
    setError(failure);
    setBusy(false);
  }

  return (
    <ModalDialog titleId="confirm-dialog-title" describedBy="confirm-dialog-text" className="confirm-dialog" onRequestClose={requestClose}>
      <h2 id="confirm-dialog-title">{title}</h2>
      <p id="confirm-dialog-text">{children}</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button className="secondary-button" type="button" disabled={busy} onClick={requestClose}>Cancelar</button>
        <button className={danger ? "danger-button" : undefined} type="button" disabled={busy} onClick={() => void confirm()}>{busy ? "Aguarde…" : confirmLabel}</button>
      </div>
    </ModalDialog>
  );
}
