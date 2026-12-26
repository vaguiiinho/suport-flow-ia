import { InvalidLoginIdentifierError } from "./auth-errors";

const MAX_LENGTH = 254;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME = /^[a-z0-9][a-z0-9._-]{2,63}$/;

/** What a user types to sign in: an email address or a plain username such as "demo". */
export class LoginIdentifier {
  private constructor(readonly value: string) {}

  static create(input: string): LoginIdentifier {
    const value = input.trim().toLowerCase();
    if (value.length > MAX_LENGTH || !(EMAIL.test(value) || USERNAME.test(value))) {
      throw new InvalidLoginIdentifierError("Login must be an email address or a username");
    }
    return new LoginIdentifier(value);
  }

  equals(other: LoginIdentifier): boolean {
    return this.value === other.value;
  }
}
