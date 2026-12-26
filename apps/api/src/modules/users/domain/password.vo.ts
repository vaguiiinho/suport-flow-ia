import { UserRuleError } from "./user-errors";

/** A plain-text password chosen for an account, before hashing. */
export class Password {
  private constructor(readonly value: string) {}

  static create(input: string): Password {
    if (input.length < 12 || input.length > 128) {
      throw new UserRuleError("PASSWORD_INVALID", "The password must contain between 12 and 128 characters");
    }
    return new Password(input);
  }

  equals(other: Password): boolean {
    return this.value === other.value;
  }
}
