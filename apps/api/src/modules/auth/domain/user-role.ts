export type UserRole = "ADMIN" | "ATTENDANT" | "DEMO";

export type Permission = "TICKETS_MANAGE" | "KNOWLEDGE_READ" | "KNOWLEDGE_MANAGE" | "USERS_MANAGE";

// The chat needs no permission: every signed-in user can open it. DEMO has a public password, so it gets nothing else.
const PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  ADMIN: ["TICKETS_MANAGE", "KNOWLEDGE_READ", "KNOWLEDGE_MANAGE", "USERS_MANAGE"],
  ATTENDANT: ["TICKETS_MANAGE", "KNOWLEDGE_READ"],
  DEMO: []
};

export function permissionsOf(role: UserRole): readonly Permission[] {
  return PERMISSIONS[role];
}

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return PERMISSIONS[role].includes(permission);
}
