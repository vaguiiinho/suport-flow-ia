import Link from "next/link";
import { LogoutButton } from "./logout-button";

export function SiteNav({ email }: { email: string }) {
  return (
    <nav className="site-nav" aria-label="Principal">
      <Link href="/">Assistente</Link>
      <Link href="/admin">Painel</Link>
      <span>{email}</span>
      <LogoutButton />
    </nav>
  );
}
