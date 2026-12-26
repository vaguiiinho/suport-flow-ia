import type { Metadata } from "next";
import type { Source } from "../../../lib/article";
import { apiGet, requirePanel } from "../../../lib/session";
import { KnowledgeSection } from "../knowledge-section";
import { PanelShell } from "../panel-shell";

export const metadata: Metadata = { title: "Base de conhecimento" };

const PATH = "/admin/conhecimento";

export default async function KnowledgePage() {
  const user = await requirePanel(PATH, "KNOWLEDGE_READ");
  const sources = await apiGet<Source[]>("/knowledge/sources", PATH);
  return (
    <PanelShell user={user} current={PATH}>
      <KnowledgeSection canManage={user.permissions.includes("KNOWLEDGE_MANAGE")} initialSources={sources} />
    </PanelShell>
  );
}
