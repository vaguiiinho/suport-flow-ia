"use client";

import { type SubmitEvent, useState } from "react";
import { type PanelUser, userErrorMessage, validatePassword } from "../../../lib/user";
import { ModalDialog } from "../modal-dialog";
import type { PanelRequest } from "../use-panel-request";

type Props = { user: PanelUser; request: PanelRequest; onReset: () => void; onClose: () => void };

export function ResetPasswordDialog({ user, request, onReset, onClose }: Props) {
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  function requestClose() {
    if (!saving) onClose();
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = validatePassword(password);
    setError(invalid);
    if (invalid) return;
    setSaving(true);
    try {
      const response = await request(`/users/${user.id}/password`, "PATCH", { password });
      if (response.ok) return onReset();
      const result = (await response.json().catch(() => undefined)) as { code?: string } | undefined;
      setError(userErrorMessage(response.status, result?.code));
    } catch {
      setError(userErrorMessage(0));
    }
    setSaving(false);
  }

  return (
    <ModalDialog titleId="reset-password-title" onRequestClose={requestClose}>
      <h2 id="reset-password-title">Redefinir senha</h2>
      <form className="composer" onSubmit={submit} noValidate>
        <p className="dialog-hint"><strong>{user.login}</strong> será desconectado de todos os aparelhos e só entrará com a senha provisória.</p>
        <label htmlFor="reset-password">Senha provisória</label>
        <input id="reset-password" type={visible ? "text" : "password"} autoComplete="new-password" value={password} maxLength={128} disabled={saving} aria-describedby="reset-password-hint" onChange={(event) => { setError(undefined); setPassword(event.target.value); }} />
        <small id="reset-password-hint">De 12 a 128 caracteres. Envie por um canal seguro e peça para trocá-la em Minha conta.</small>
        <label className="confirmation"><input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} />Mostrar senha</label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button className="secondary-button" type="button" disabled={saving} onClick={requestClose}>Cancelar</button>
          <button type="submit" disabled={saving}>{saving ? "Salvando…" : "Redefinir senha"}</button>
        </div>
      </form>
    </ModalDialog>
  );
}
