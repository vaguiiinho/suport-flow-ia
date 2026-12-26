import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { canOpenPanel, requireAttendant } from "../../lib/session";
import { SiteNav } from "../site-nav";
import { AdminPanel } from "./admin-panel";

export const metadata: Metadata = { title: "Painel" };

export default async function AdminPage() {
  const user = await requireAttendant("/admin");
  if (!canOpenPanel(user)) redirect("/");
  return (
    <main>
      <SiteNav user={user} />
      <AdminPanel canManageKnowledge={user.permissions.includes("KNOWLEDGE_MANAGE")} />
    </main>
  );
}
