import type { Metadata } from "next";
import { apiGet, requirePanel } from "../../../lib/session";
import type { PanelUser } from "../../../lib/user";
import { PanelShell } from "../panel-shell";
import { UsersSection } from "./users-section";

export const metadata: Metadata = { title: "Usuários" };

const PATH = "/admin/usuarios";

export default async function UsersPage() {
  const user = await requirePanel(PATH, "USERS_MANAGE");
  const users = await apiGet<PanelUser[]>("/users", PATH);
  return (
    <PanelShell user={user} current={PATH}>
      <UsersSection currentUserId={user.id} initialUsers={users} />
    </PanelShell>
  );
}
