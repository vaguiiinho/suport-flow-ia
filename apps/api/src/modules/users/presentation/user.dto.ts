import { IsIn, IsString, MaxLength } from "class-validator";
import { AssignableRole, InitialRole, UserStatus } from "../domain/user.entity";

// The domain validates the format of the email and the length of the password.
export class CreateUserDto {
  @IsString()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MaxLength(128)
  password!: string;

  @IsIn(["ATTENDANT", "CUSTOMER"])
  role!: InitialRole;
}

export class ChangeUserRoleDto {
  @IsIn(["ADMIN", "ATTENDANT", "CUSTOMER"])
  role!: AssignableRole;
}

export class ChangeUserStatusDto {
  @IsIn(["ACTIVE", "DISABLED"])
  status!: UserStatus;
}

export class ChangeOwnPasswordDto {
  @IsString()
  @MaxLength(128)
  currentPassword!: string;

  @IsString()
  @MaxLength(128)
  newPassword!: string;
}

export class ResetUserPasswordDto {
  @IsString()
  @MaxLength(128)
  password!: string;
}
