export type UserRole = "ADMIN" | "ATTENDANT" | "CUSTOMER" | "DEMO";

export type Permission = "TICKETS_MANAGE" | "KNOWLEDGE_READ" | "KNOWLEDGE_MANAGE" | "USERS_MANAGE";

// The chat needs no permission: every signed-in user can open it.
// Customers get nothing else, and neither does DEMO, whose password is public.
const PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  ADMIN: ["TICKETS_MANAGE", "KNOWLEDGE_READ", "KNOWLEDGE_MANAGE", "USERS_MANAGE"],
  ATTENDANT: ["TICKETS_MANAGE", "KNOWLEDGE_READ"],
  CUSTOMER: [],
  DEMO: []
};

export function permissionsOf(role: UserRole): readonly Permission[] {
  return PERMISSIONS[role];
}

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return PERMISSIONS[role].includes(permission);
}
