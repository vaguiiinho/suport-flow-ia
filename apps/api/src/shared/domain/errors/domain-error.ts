export type DomainErrorKind = "INVALID" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT";

/** A broken business rule. The `code` is stable and part of the API contract. */
export class DomainError extends Error {
  constructor(
    readonly kind: DomainErrorKind,
    readonly code: string,
    message: string
  ) {
    super(message);
  }
}
