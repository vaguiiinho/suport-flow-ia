import { IsIn, IsString, MaxLength } from "class-validator";
import { AssignableRole, UserStatus } from "../domain/user.entity";

// The domain validates the format of the email and the length of the password.
export class CreateUserDto {
  @IsString()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MaxLength(128)
  password!: string;
}

export class ChangeUserRoleDto {
  @IsIn(["ADMIN", "ATTENDANT"])
  role!: AssignableRole;
}

export class ChangeUserStatusDto {
  @IsIn(["ACTIVE", "DISABLED"])
  status!: UserStatus;
}
