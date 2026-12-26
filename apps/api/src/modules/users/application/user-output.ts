import { User } from "../domain/user.entity";

export interface UserOutput {
  id: string;
  login: string;
  role: string;
  status: string;
  createdAt: string;
}

export function toUserOutput(user: User): UserOutput {
  return {
    id: user.id.value,
    login: user.login,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt.toISOString()
  };
}
