import Link from "next/link";
import { type AttendantUser, canOpenPanel } from "../lib/session";
import { LogoutButton } from "./logout-button";

export function SiteNav({ user }: { user: AttendantUser }) {
  return (
    <nav className="site-nav" aria-label="Principal">
      <Link href="/">Assistente</Link>
      {canOpenPanel(user) && <Link href="/admin">Painel</Link>}
      <Link href="/conta">Minha conta</Link>
      <span>{user.email}</span>
      <LogoutButton />
    </nav>
  );
}
