const BASE = "http://internal.invalid";

/** Builds the login URL that returns the visitor to `path` after signing in. */
export function loginPath(path: string): string {
  return path === "/" ? "/login" : `/login?next=${encodeURIComponent(path)}`;
}

/** Accepts only same-site paths, so `next` cannot send the visitor to another site after login. */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/";
  let url: URL;
  try {
    url = new URL(next, BASE);
  } catch {
    return "/";
  }
  // The parsed pathname is checked again because "/.//host" normalises to "//host".
  if (url.origin !== BASE || url.pathname.startsWith("//") || url.pathname === "/login") return "/";
  return `${url.pathname}${url.search}${url.hash}`;
}
