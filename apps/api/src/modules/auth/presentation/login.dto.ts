import { IsString, MaxLength, MinLength } from "class-validator";

export class LoginDto {
  // Email address or username. LoginIdentifier validates the format.
  @IsString()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}
