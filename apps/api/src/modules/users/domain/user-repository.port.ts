import { UniqueEntityId } from "../../../shared/domain/value-objects/unique-entity-id.vo";
import { Email } from "./email.vo";
import { AssignableRole, User } from "./user.entity";

export interface NewUser {
  id: UniqueEntityId;
  organizationId: string;
  email: Email;
  passwordHash: string;
  role: AssignableRole;
}

export interface UserRepositoryPort {
  list(organizationId: string): Promise<User[]>;
  /** Throws EmailAlreadyInUseError when the organization already has this email. */
  create(user: NewUser): Promise<User>;
  /**
   * Loads and locks the actor and the target, applies the change and saves the target, all in one transaction. Without
   * the lock, two administrators could demote each other at the same time. Disabling or enabling a user ends their sessions.
   */
  update(
    input: { organizationId: string; actorId: UniqueEntityId; userId: UniqueEntityId },
    change: (target: User, actor: User) => void
  ): Promise<User>;
}
