"use client";

import { useRouter } from "next/navigation";
import { type SubmitEvent, useEffect, useState } from "react";
import { apiUrl } from "../../lib/api-url";

function loginErrorMessage(status: number): string {
  if (status === 400) return "Informe um e-mail ou usuário válido.";
  if (status === 401) return "Usuário ou senha inválidos.";
  if (status === 403) return "Origem não autorizada pela API. Verifique a configuração WEB_ORIGIN do servidor.";
  if (status === 429) return "Muitas tentativas de login. Aguarde alguns minutos e tente novamente.";
  if (status === 503) return "Autenticação indisponível no momento.";
  return "Não foi possível autenticar.";
}

export function LoginForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  // The session cookie is SameSite=Strict, so a visit that starts on another site arrives here even when signed in.
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${apiUrl}/auth/session`, { credentials: "include", signal: controller.signal })
      .then((response) => {
        if (response.ok) router.replace(nextPath);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [router, nextPath]);

  async function login(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(undefined);
    try {
      const response = await fetch(`${apiUrl}/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      if (response.ok) {
        router.replace(nextPath);
        return;
      }
      setError(loginErrorMessage(response.status));
    } catch {
      setError("Não foi possível autenticar.");
    }
    setLoading(false);
  }

  return (
    <>
      <form className="composer" onSubmit={login}>
        <label htmlFor="email">E-mail ou usuário</label>
        <input id="email" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} value={email} onChange={(event) => setEmail(event.target.value)} required />
        <label htmlFor="password">Senha</label>
        <input id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        <button disabled={loading}>{loading ? "Entrando…" : "Entrar"}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
