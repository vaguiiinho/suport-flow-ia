"use client";

import { type SubmitEvent, useState } from "react";
import { passwordErrorMessage, validatePasswordChange } from "../../lib/password";
import { useLoginRedirect, usePanelRequest } from "../admin/use-panel-request";

const EMPTY = { currentPassword: "", newPassword: "", confirmation: "" };

export function PasswordForm({ login }: { login: string }) {
  const request = usePanelRequest();
  const redirectToLogin = useLoginRedirect();
  const [values, setValues] = useState(EMPTY);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [saving, setSaving] = useState(false);

  function field(name: keyof typeof EMPTY, autoComplete: string) {
    return {
      id: name,
      type: visible ? "text" : "password",
      autoComplete,
      maxLength: 128,
      disabled: saving,
      value: values[name],
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
        setError(undefined);
        setNotice(undefined);
        setValues({ ...values, [name]: event.target.value });
      }
    };
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = validatePasswordChange(values);
    setNotice(undefined);
    setError(invalid);
    if (invalid) return;
    setSaving(true);
    try {
      const { currentPassword, newPassword } = values;
      const response = await request("/account/password", "PATCH", { currentPassword, newPassword });
      if (response.status === 401) return redirectToLogin();
      if (response.ok) {
        setValues(EMPTY);
        setNotice("Senha trocada. Os outros aparelhos em que você estava conectado precisam entrar de novo.");
      } else {
        const result = (await response.json().catch(() => undefined)) as { code?: string } | undefined;
        setError(passwordErrorMessage(response.status, result?.code));
      }
    } catch {
      setError(passwordErrorMessage(0));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="composer" onSubmit={submit} noValidate>
      {/* Tells the password manager which account to update. */}
      <input type="text" autoComplete="username" value={login} readOnly hidden />
      <label htmlFor="currentPassword">Senha atual</label>
      <input {...field("currentPassword", "current-password")} />
      <label htmlFor="newPassword">Nova senha</label>
      <input {...field("newPassword", "new-password")} aria-describedby="new-password-hint" />
      <small id="new-password-hint">De 12 a 128 caracteres.</small>
      <label htmlFor="confirmation">Repita a nova senha</label>
      <input {...field("confirmation", "new-password")} />
      <label className="confirmation"><input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} />Mostrar senhas</label>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="notice" role="status">{notice}</p>
      <button type="submit" disabled={saving}>{saving ? "Salvando…" : "Trocar senha"}</button>
    </form>
  );
}
