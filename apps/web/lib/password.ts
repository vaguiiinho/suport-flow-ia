export type PasswordChange = { currentPassword: string; newPassword: string; confirmation: string };

export function validatePasswordChange({ currentPassword, newPassword, confirmation }: PasswordChange): string | undefined {
  if (!currentPassword) return "Informe a senha atual.";
  if (newPassword.length < 12 || newPassword.length > 128) return "A nova senha precisa ter de 12 a 128 caracteres.";
  if (newPassword === currentPassword) return "A nova senha precisa ser diferente da atual.";
  if (newPassword !== confirmation) return "A confirmação não é igual à nova senha.";
  return undefined;
}

export function passwordErrorMessage(status: number, code?: string): string {
  if (code === "CURRENT_PASSWORD_INVALID") return "A senha atual está incorreta.";
  if (code === "PASSWORD_INVALID") return "A nova senha precisa ter de 12 a 128 caracteres.";
  if (code === "PASSWORD_UNCHANGED") return "A nova senha precisa ser diferente da atual.";
  if (code === "MANAGED_ACCOUNT" || code === "DEMO_ACCOUNT") {
    return "A senha desta conta é definida na configuração do servidor e não pode ser trocada aqui.";
  }
  if (status === 429) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  return "Não foi possível trocar a senha. Tente novamente.";
}
