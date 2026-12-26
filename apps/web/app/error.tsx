"use client";

export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main>
      <section className="chat admin" aria-labelledby="error-title">
        <h1 id="error-title">Serviço indisponível</h1>
        <p className="error" role="alert">Não foi possível carregar a página agora.</p>
        <button type="button" onClick={() => retry()}>Tentar novamente</button>
      </section>
    </main>
  );
}
