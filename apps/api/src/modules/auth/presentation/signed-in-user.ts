import { AuthService } from "../application/auth.service";
import { InvalidSessionError } from "../domain/auth-errors";
import { ATTENDANT_SESSION_COOKIE } from "./auth.constants";
import { readCookie, RequestLike } from "./http-types";

/** User signed in on the request. A missing or invalid session, or a disabled user, counts as nobody. */
export async function readSignedInUserId(authService: AuthService, request: RequestLike): Promise<string | null> {
  try {
    const { session } = await authService.resolveAttendantSession(readCookie(request, ATTENDANT_SESSION_COOKIE));
    return session.userId;
  } catch (error) {
    if (error instanceof InvalidSessionError) return null;
    throw error;
  }
}
