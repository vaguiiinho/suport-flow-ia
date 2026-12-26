import { NextResponse, type NextRequest } from "next/server";
import { loginPath } from "./lib/login-path";
import { ATTENDANT_SESSION_COOKIE } from "./lib/session-cookie";

// Every page requires login by default. This only checks that the cookie exists; pages validate it with the API.
export function proxy(request: NextRequest) {
  if (request.cookies.has(ATTENDANT_SESSION_COOKIE)) return NextResponse.next();
  const { pathname, search } = request.nextUrl;
  return NextResponse.redirect(new URL(loginPath(`${pathname}${search}`), request.url));
}

export const config = { matcher: ["/((?!api/|_next/|login$|favicon\\.ico$).*)"] };
