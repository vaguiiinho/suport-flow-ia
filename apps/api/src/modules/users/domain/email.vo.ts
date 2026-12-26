import { UserRuleError } from "./user-errors";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class Email {
  private constructor(readonly value: string) {}

  static create(input: string): Email {
    const value = input.trim().toLowerCase();
    if (value.length > 254 || !EMAIL.test(value)) {
      throw new UserRuleError("EMAIL_INVALID", "A valid email address is required");
    }
    return new Email(value);
  }

  equals(other: Email): boolean {
    return this.value === other.value;
  }
}
