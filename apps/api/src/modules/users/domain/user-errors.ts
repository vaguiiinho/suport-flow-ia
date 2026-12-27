/** A rule of the user domain was violated. The code is part of the HTTP contract. */
export class UserRuleError extends Error {
  constructor(
    readonly code: "EMAIL_INVALID" | "PASSWORD_INVALID" | "OWN_ACCOUNT" | "DEMO_ACCOUNT" | "MANAGED_ACCOUNT" | "CURRENT_PASSWORD_INVALID" | "PASSWORD_UNCHANGED",
    message: string
  ) {
    super(message);
  }
}

export class UserNotFoundError extends Error {}

export class EmailAlreadyInUseError extends Error {}

/** The actor lost administrator access after the request was authorized. */
export class NotAnAdministratorError extends Error {}
