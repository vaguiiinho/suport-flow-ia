// Renamed from "sf_attendant_session" when its path changed: a leftover cookie on the old, more specific path
// would otherwise be sent first and shadow the new session.
export const ATTENDANT_SESSION_COOKIE = "sf_attendant";
export const ANONYMOUS_SESSION_COOKIE = "sf_anonymous_session";
export const COOKIE_PATH = "/api/v1";
// The web server must receive this cookie on page requests to redirect visitors without a session to the login page.
export const ATTENDANT_COOKIE_PATH = "/";
