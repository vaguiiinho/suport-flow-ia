import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiUrl } from "./api-url";
import { loginPath } from "./login-path";
import { ATTENDANT_SESSION_COOKIE } from "./session-cookie";
import type { PanelUser } from "./user";

// Decided by the API (user-role.ts), which also enforces them. Here they only choose what to show.
export type Permission = "TICKETS_MANAGE" | "KNOWLEDGE_READ" | "KNOWLEDGE_MANAGE" | "USERS_MANAGE";
export type AttendantUser = { id: string; email: string; role: PanelUser["role"]; permissions: Permission[] };

/** The panel shows tickets and the knowledge base, so it needs access to both. */
export function canOpenPanel({ permissions }: AttendantUser): boolean {
  return permissions.includes("TICKETS_MANAGE") && permissions.includes("KNOWLEDGE_READ");
}

/** Validates the session with the API and redirects to the login page when there is none. */
export async function requireAttendant(path: string): Promise<AttendantUser> {
  return (await apiGet<{ user: AttendantUser }>("/auth/session", path)).user;
}

/** Like requireAttendant, and sends users without the permission to the chat. */
export async function requirePanel(path: string, permission: Permission): Promise<AttendantUser> {
  const user = await requireAttendant(path);
  if (!canOpenPanel(user) || !user.permissions.includes(permission)) redirect("/");
  return user;
}

export class ApiError extends Error {
  constructor(resource: string, readonly status: number) {
    super(`GET ${resource} failed with status ${status}`);
  }
}

/** Reads from the API as the current user. Without a valid session, redirects to the login page and back to `path`. */
export async function apiGet<T>(resource: string, path: string): Promise<T> {
  const token = (await cookies()).get(ATTENDANT_SESSION_COOKIE)?.value;
  if (!token) redirect(loginPath(path));

  const response = await fetch(`${process.env.API_INTERNAL_URL ?? apiUrl}${resource}`, {
    headers: { cookie: `${ATTENDANT_SESSION_COOKIE}=${encodeURIComponent(token)}` },
    cache: "no-store",
    signal: AbortSignal.timeout(5000)
  });
  if (response.status === 401) redirect(loginPath(path));
  // Any other failure is an outage, not a missing session: error.tsx handles it.
  if (!response.ok) throw new ApiError(resource, response.status);
  return (await response.json()) as T;
}
