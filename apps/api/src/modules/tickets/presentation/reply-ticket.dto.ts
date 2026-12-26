import { IsString } from "class-validator";

export class ReplyTicketDto {
  // Length and blank rules belong to MessageContent, which answers with a `code`.
  @IsString()
  content!: string;
}
