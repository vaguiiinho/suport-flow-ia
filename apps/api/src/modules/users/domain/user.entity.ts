import { UniqueEntityId } from "../../../shared/domain/value-objects/unique-entity-id.vo";
import { hasPermission, UserRole } from "../../auth/domain/user-role";
import { NotAnAdministratorError, UserRuleError } from "./user-errors";

export type UserStatus = "ACTIVE" | "DISABLED";
/** DEMO is not assignable: its password is public and the seed manages the account. */
export type AssignableRole = Exclude<UserRole, "DEMO">;
/** Administrator access is granted afterwards, as a separate and explicit step. */
export type InitialRole = Exclude<AssignableRole, "ADMIN">;

export interface UserProps {
  id: UniqueEntityId;
  // Demo accounts and accounts older than the Email rule may hold a plain username.
  login: string;
  role: UserRole;
  status: UserStatus;
  createdAt: Date;
}

export class User {
  private constructor(private readonly props: UserProps) {}

  static restore(props: UserProps): User {
    return new User({ ...props });
  }

  get id(): UniqueEntityId {
    return this.props.id;
  }

  get login(): string {
    return this.props.login;
  }

  get role(): UserRole {
    return this.props.role;
  }

  get status(): UserStatus {
    return this.props.status;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  changeRole(role: AssignableRole, actor: User): void {
    this.assertManageableBy(actor);
    this.props.role = role;
  }

  changeStatus(status: UserStatus, actor: User): void {
    this.assertManageableBy(actor);
    this.props.status = status;
  }

  /** The hash is not part of the entity: this only decides whether the actor may replace the password. */
  assertPasswordResettableBy(actor: User): void {
    this.assertManageableBy(actor);
  }

  // Nobody changes their own account, so the administrator who acts is always left and the organization never runs out
  // of administrators.
  private assertManageableBy(actor: User): void {
    if (actor.status !== "ACTIVE" || !hasPermission(actor.role, "USERS_MANAGE")) {
      throw new NotAnAdministratorError("Only an active administrator can manage users");
    }
    if (this.id.equals(actor.id)) {
      throw new UserRuleError("OWN_ACCOUNT", "Administrators cannot change their own account");
    }
    if (this.role === "DEMO") {
      throw new UserRuleError("DEMO_ACCOUNT", "The demo account is managed by the server configuration");
    }
  }
}
