import { UniqueEntityId } from "../../../shared/domain/value-objects/unique-entity-id.vo";
import { Email } from "./email.vo";
import { InitialRole, User } from "./user.entity";

export interface NewUser {
  id: UniqueEntityId;
  organizationId: string;
  email: Email;
  passwordHash: string;
  role: InitialRole;
}

export interface UserRepositoryPort {
  list(organizationId: string): Promise<User[]>;
  /** Throws EmailAlreadyInUseError when the organization already has this email. */
  create(user: NewUser): Promise<User>;
  /**
   * Saves the new password and ends every other session of the user. Returns false, without writing, when the password
   * is no longer the one that was verified.
   */
  changePassword(input: {
    organizationId: string;
    userId: UniqueEntityId;
    verifiedHash: string;
    passwordHash: string;
    keepSessionId: string;
  }): Promise<boolean>;
  /**
   * Loads and locks the actor and the target, applies the change and saves the target, all in one transaction. Without
   * the lock, two administrators could demote each other at the same time. Disabling or enabling a user ends their sessions,
   * and so does replacing the password with `passwordHash`.
   */
  update(
    input: { organizationId: string; actorId: UniqueEntityId; userId: UniqueEntityId },
    change: (target: User, actor: User) => void,
    passwordHash?: string
  ): Promise<User>;
}
