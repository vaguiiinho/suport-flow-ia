import { randomUUID } from "node:crypto";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export class InvalidUniqueEntityIdError extends Error {}

/** Identity of an entity: a UUID v4. */
export class UniqueEntityId {
  private constructor(readonly value: string) {}

  /** Generates a new id when no value is given. */
  static create(input: string = randomUUID()): UniqueEntityId {
    const value = input.toLowerCase();
    if (!UUID_V4.test(value)) throw new InvalidUniqueEntityIdError("The id must be a UUID v4");
    return new UniqueEntityId(value);
  }

  equals(other: UniqueEntityId): boolean {
    return this.value === other.value;
  }
}
