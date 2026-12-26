import { InvalidMessageContentError } from "./conversation-errors";

export const MESSAGE_MAX_CHARACTERS = 4000;

/** Text of a message written by a person, without surrounding blanks. */
export class MessageContent {
  private constructor(readonly value: string) {}

  static create(input: string, maxCharacters: number = MESSAGE_MAX_CHARACTERS): MessageContent {
    const limit = Math.min(maxCharacters, MESSAGE_MAX_CHARACTERS);
    const value = input.trim();
    if (!value || value.length > limit) throw new InvalidMessageContentError(limit);
    return new MessageContent(value);
  }
}
