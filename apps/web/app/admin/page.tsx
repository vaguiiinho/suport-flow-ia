import type { Metadata } from "next";
import { requireAttendant } from "../../lib/session";
import { SiteNav } from "../site-nav";
import { AdminPanel } from "./admin-panel";

export const metadata: Metadata = { title: "Painel" };

export default async function AdminPage() {
  const user = await requireAttendant("/admin");
  return (
    <main>
      <SiteNav email={user.email} />
      <AdminPanel />
    </main>
  );
}
