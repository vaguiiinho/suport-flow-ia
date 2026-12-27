import type { Metadata } from "next";
import { passwordErrorMessage } from "../../lib/password";
import { requireAttendant } from "../../lib/session";
import { ROLE_LABEL } from "../../lib/user";
import { SiteNav } from "../site-nav";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Minha conta" };

export default async function AccountPage() {
  const user = await requireAttendant("/conta");
  return (
    <main className="panel">
      <SiteNav user={user} />
      <section className="chat admin login" aria-labelledby="account-title">
        <p className="section-label">{ROLE_LABEL[user.role]}</p>
        <h1 id="account-title">Trocar senha</h1>
        {user.role === "DEMO" ? <p className="dialog-hint">{passwordErrorMessage(422, "DEMO_ACCOUNT")}</p> : <PasswordForm login={user.email} />}
      </section>
    </main>
  );
}
