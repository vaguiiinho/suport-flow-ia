export type PanelUser = {
  id: string;
  login: string;
  role: "ADMIN" | "ATTENDANT" | "CUSTOMER" | "DEMO";
  status: "ACTIVE" | "DISABLED";
};

/** Administrator access is granted afterwards, as a separate step. */
export type InitialRole = "CUSTOMER" | "ATTENDANT";

export type UserAction = "MAKE_ADMIN" | "MAKE_ATTENDANT" | "MAKE_CUSTOMER" | "DISABLE" | "ENABLE";

export const ROLE_LABEL: Record<PanelUser["role"], string> = {
  ADMIN: "Administrador",
  ATTENDANT: "Atendente",
  CUSTOMER: "Cliente",
  DEMO: "Demo"
};

type ActionDetails = { label: string; description: string; path: "role" | "status"; body: Record<string, string>; done: string };

export const ACTIONS: Record<UserAction, ActionDetails> = {
  MAKE_ADMIN: {
    label: "Tornar administrador",
    description: "vai poder alterar a base de conhecimento e gerenciar usuários, inclusive outros administradores.",
    path: "role",
    body: { role: "ADMIN" },
    done: "agora é administrador."
  },
  MAKE_ATTENDANT: {
    label: "Tornar atendente",
    description: "vai atender tickets e consultar a base de conhecimento, sem alterar a base nem gerenciar usuários. Vale na hora.",
    path: "role",
    body: { role: "ATTENDANT" },
    done: "agora é atendente."
  },
  MAKE_CUSTOMER: {
    label: "Tornar cliente",
    description: "vai usar só o chat e perde o acesso ao painel na hora.",
    path: "role",
    body: { role: "CUSTOMER" },
    done: "agora é cliente."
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

/** One step at a time: a customer becomes an attendant before becoming an administrator. */
const ROLE_ACTIONS: Record<Exclude<PanelUser["role"], "DEMO">, UserAction[]> = {
  ADMIN: ["MAKE_ATTENDANT"],
  ATTENDANT: ["MAKE_ADMIN", "MAKE_CUSTOMER"],
  CUSTOMER: ["MAKE_ATTENDANT"]
};

/** The API remains the authority: own and demo accounts cannot be changed. */
export function actionsFor(user: PanelUser, currentUserId: string): UserAction[] {
  if (user.id === currentUserId || user.role === "DEMO") return [];
  if (user.status === "DISABLED") return ["ENABLE"];
  return [...ROLE_ACTIONS[user.role], "DISABLE"];
}

/** Disabled users are left out: the password is of no use until they are enabled again. */
export function canResetPassword(user: PanelUser, currentUserId: string): boolean {
  return user.id !== currentUserId && user.role !== "DEMO" && user.status === "ACTIVE";
}

export function validatePassword(password: string): string | undefined {
  return password.length < 12 || password.length > 128 ? "A senha precisa ter de 12 a 128 caracteres." : undefined;
}

export function validateNewUser({ email, password }: { email: string; password: string }): string | undefined {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Informe um e-mail válido.";
  return validatePassword(password);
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
  if (code === "MANAGED_ACCOUNT") return "A senha desta conta é definida na configuração do servidor.";
  return "Não foi possível concluir. Tente novamente.";
}
