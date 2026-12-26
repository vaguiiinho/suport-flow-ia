import type { Metadata } from "next";
import { safeNextPath } from "../../lib/login-path";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return (
    <main>
      <section className="chat admin login" aria-labelledby="login-title">
        <p className="section-label">SupportFlow AI</p>
        <h1 id="login-title">Entrar</h1>
        <LoginForm nextPath={safeNextPath(next)} />
      </section>
    </main>
  );
}
