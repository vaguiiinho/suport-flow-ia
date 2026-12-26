export type PanelUser = {
  id: string;
  login: string;
  role: "ADMIN" | "ATTENDANT" | "DEMO";
  status: "ACTIVE" | "DISABLED";
};

export type UserAction = "PROMOTE" | "DEMOTE" | "DISABLE" | "ENABLE";

export const ROLE_LABEL: Record<PanelUser["role"], string> = {
  ADMIN: "Administrador",
  ATTENDANT: "Atendente",
  DEMO: "Demo"
};

type ActionDetails = { label: string; description: string; path: "role" | "status"; body: Record<string, string>; done: string };

export const ACTIONS: Record<UserAction, ActionDetails> = {
  PROMOTE: {
    label: "Tornar administrador",
    description: "vai poder alterar a base de conhecimento e gerenciar usuários, inclusive outros administradores.",
    path: "role",
    body: { role: "ADMIN" },
    done: "agora é administrador."
  },
  DEMOTE: {
    label: "Tornar atendente",
    description: "perde o acesso de administrador na hora. Continua atendendo tickets e consultando a base.",
    path: "role",
    body: { role: "ATTENDANT" },
    done: "agora é atendente."
  },
  DISABLE: {
    label: "Desativar",
    description: "não vai mais conseguir entrar, e as sessões abertas são encerradas na hora. Você pode reativar depois.",
    path: "status",
    body: { status: "DISABLED" },
    done: "foi desativado."
  },
  ENABLE: {
    label: "Reativar",
    description: "volta a entrar com a senha e o papel que já tinha.",
    path: "status",
    body: { status: "ACTIVE" },
    done: "foi reativado."
  }
};

/** Mirrors the rules of the API, which remains the authority: own and demo accounts cannot be changed. */
export function actionsFor(user: PanelUser, currentUserId: string): UserAction[] {
  if (user.id === currentUserId || user.role === "DEMO") return [];
  if (user.status === "DISABLED") return ["ENABLE"];
  return [user.role === "ADMIN" ? "DEMOTE" : "PROMOTE", "DISABLE"];
}

export function validateNewUser({ email, password }: { email: string; password: string }): string | undefined {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Informe um e-mail válido.";
  if (password.length < 12 || password.length > 128) return "A senha precisa ter de 12 a 128 caracteres.";
  return undefined;
}

export function userErrorMessage(status: number, code?: string): string {
  if (status === 401) return "Sua sessão expirou. Entre novamente e tente de novo.";
  if (status === 403) return "Seu usuário não tem mais permissão para gerenciar usuários.";
  if (status === 404) return "Este usuário não existe mais. Atualize a página.";
  if (code === "EMAIL_IN_USE") return "Já existe um usuário com este e-mail.";
  if (code === "EMAIL_INVALID") return "Informe um e-mail válido.";
  if (code === "PASSWORD_INVALID") return "A senha precisa ter de 12 a 128 caracteres.";
  if (code === "OWN_ACCOUNT") return "Você não pode alterar a sua própria conta.";
  if (code === "DEMO_ACCOUNT") return "A conta demo é controlada pela configuração do servidor.";
  return "Não foi possível concluir. Tente novamente.";
}
