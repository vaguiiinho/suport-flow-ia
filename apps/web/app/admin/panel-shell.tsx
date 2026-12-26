import Link from "next/link";
import type { ReactNode } from "react";
import type { AttendantUser, Permission } from "../../lib/session";
import { SiteNav } from "../site-nav";

const TABS: ReadonlyArray<{ href: string; label: string; permission: Permission }> = [
  { href: "/admin", label: "Tickets", permission: "TICKETS_MANAGE" },
  { href: "/admin/conhecimento", label: "Base de conhecimento", permission: "KNOWLEDGE_READ" },
  { href: "/admin/usuarios", label: "Usuários", permission: "USERS_MANAGE" }
];

export function PanelShell({ user, current, children }: { user: AttendantUser; current: string; children: ReactNode }) {
  return (
    <main className="panel">
      <SiteNav user={user} />
      <header className="panel-header">
        <p className="section-label">Área protegida</p>
        <h1>Operação de suporte</h1>
      </header>
      <nav className="tabs" aria-label="Seções do painel">
        {TABS.filter(({ permission }) => user.permissions.includes(permission)).map(({ href, label }) => (
          <Link key={href} href={href} aria-current={href === current ? "page" : undefined}>{label}</Link>
        ))}
      </nav>
      <section className="chat admin">{children}</section>
    </main>
  );
}
