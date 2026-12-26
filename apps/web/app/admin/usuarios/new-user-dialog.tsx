"use client";

import { type SubmitEvent, useState } from "react";
import { type InitialRole, type PanelUser, userErrorMessage, validateNewUser } from "../../../lib/user";
import { ModalDialog } from "../modal-dialog";
import type { PanelRequest } from "../use-panel-request";

const ROLE_HINT: Record<InitialRole, string> = {
  CUSTOMER: "Usa só o chat: fala com o assistente e pede atendimento humano.",
  ATTENDANT: "Atende tickets e consulta a base. Depois, você pode torná-lo administrador."
};

type Props = { request: PanelRequest; onCreated: (user: PanelUser) => void; onClose: () => void };

export function NewUserDialog({ request, onCreated, onClose }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<InitialRole>("CUSTOMER");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  function requestClose() {
    if (!saving) onClose();
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = validateNewUser({ email, password });
    setError(invalid);
    if (invalid) return;
    setSaving(true);
    try {
      const response = await request("/users", "POST", { email, password, role });
      const result = (await response.json().catch(() => undefined)) as (PanelUser & { code?: string }) | undefined;
      if (response.ok && result) return onCreated(result);
      setError(userErrorMessage(response.status, result?.code));
    } catch {
      setError(userErrorMessage(0));
    }
    setSaving(false);
  }

  return (
    <ModalDialog titleId="new-user-title" onRequestClose={requestClose}>
      <h2 id="new-user-title">Novo usuário</h2>
      <form className="composer" onSubmit={submit} noValidate>
        <label htmlFor="new-user-role">Papel</label>
        <select id="new-user-role" value={role} disabled={saving} aria-describedby="new-user-role-hint" onChange={(event) => setRole(event.target.value as InitialRole)}>
          <option value="CUSTOMER">Cliente</option>
          <option value="ATTENDANT">Atendente</option>
        </select>
        <small id="new-user-role-hint">{ROLE_HINT[role]}</small>
        <label htmlFor="new-user-email">E-mail</label>
        <input id="new-user-email" type="email" autoComplete="off" value={email} maxLength={254} disabled={saving} onChange={(event) => { setError(undefined); setEmail(event.target.value); }} />
        <label htmlFor="new-user-password">Senha</label>
        <input id="new-user-password" type={visible ? "text" : "password"} autoComplete="new-password" value={password} maxLength={128} disabled={saving} aria-describedby="new-user-password-hint" onChange={(event) => { setError(undefined); setPassword(event.target.value); }} />
        <small id="new-user-password-hint">De 12 a 128 caracteres. Passe a senha ao usuário por um canal seguro.</small>
        <label className="confirmation"><input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} />Mostrar senha</label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button className="secondary-button" type="button" disabled={saving} onClick={requestClose}>Cancelar</button>
          <button type="submit" disabled={saving}>{saving ? "Criando…" : "Criar usuário"}</button>
        </div>
      </form>
    </ModalDialog>
  );
}
