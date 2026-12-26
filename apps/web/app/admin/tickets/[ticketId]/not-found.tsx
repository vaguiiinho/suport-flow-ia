import Link from "next/link";

export default function TicketNotFound() {
  return (
    <main className="panel">
      <section className="chat admin" aria-labelledby="not-found-title">
        <h1 id="not-found-title" className="not-found-title">Ticket não encontrado</h1>
        <p className="empty">Ele não existe ou pertence a outra organização.</p>
        <Link className="card-link" href="/admin">Voltar aos tickets</Link>
      </section>
    </main>
  );
}
