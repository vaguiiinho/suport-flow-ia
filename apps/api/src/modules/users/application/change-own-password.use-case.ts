import { UniqueEntityId } from "../../../shared/domain/value-objects/unique-entity-id.vo";
import { InvalidCredentialsError } from "../../auth/domain/auth-errors";
import { PasswordHasherPort } from "../../auth/domain/password-hasher.port";
import { UserRole } from "../../auth/domain/user-role";
import { Password } from "../domain/password.vo";
import { UserRuleError } from "../domain/user-errors";
import { UserRepositoryPort } from "../domain/user-repository.port";

export interface ChangeOwnPasswordInput {
  organizationId: string;
  userId: string;
  sessionId: string;
  login: string;
  role: UserRole;
  currentPassword: string;
  newPassword: string;
  networkIdentity: string;
}

export type ChangeOwnPasswordOutput = void;

export interface CredentialVerifier {
  /** Throws InvalidCredentialsError, or LoginRateLimitedError after too many failures. */
  verifyCredentials(
    organizationId: string,
    login: string,
    password: string,
    networkIdentity: string
  ): Promise<{ passwordHash: string }>;
}

export class ChangeOwnPasswordUseCase {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly passwordHasher: PasswordHasherPort,
    private readonly credentials: CredentialVerifier,
    private readonly managedLogin?: string
  ) {}

  async execute(input: ChangeOwnPasswordInput): Promise<ChangeOwnPasswordOutput> {
    if (input.role === "DEMO") {
      throw new UserRuleError("DEMO_ACCOUNT", "The demo account is managed by the server configuration");
    }
    // The next start of the API would silently bring the old password back.
    if (input.login === this.managedLogin) {
      throw new UserRuleError("MANAGED_ACCOUNT", "The password of this account is set by the server configuration");
    }
    const password = Password.create(input.newPassword);
    const { passwordHash: verifiedHash } = await this.verifyCurrent(input);
    if (input.newPassword === input.currentPassword) {
      throw new UserRuleError("PASSWORD_UNCHANGED", "The new password must be different from the current one");
    }
    const changed = await this.users.changePassword({
      organizationId: input.organizationId,
      userId: UniqueEntityId.create(input.userId),
      verifiedHash,
      passwordHash: await this.passwordHasher.hash(password.value),
      keepSessionId: input.sessionId
    });
    if (!changed) throw currentPasswordInvalid();
  }

  private async verifyCurrent({ organizationId, login, currentPassword, networkIdentity }: ChangeOwnPasswordInput) {
    try {
      return await this.credentials.verifyCredentials(organizationId, login, currentPassword, networkIdentity);
    } catch (error) {
      if (error instanceof InvalidCredentialsError) throw currentPasswordInvalid();
      throw error;
    }
  }
}

function currentPasswordInvalid(): UserRuleError {
  return new UserRuleError("CURRENT_PASSWORD_INVALID", "The current password is incorrect");
}
