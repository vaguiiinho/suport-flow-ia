import { Injectable } from "@nestjs/common";
import { Prisma } from "../../../generated/prisma/client";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { UniqueEntityId } from "../../../shared/domain/value-objects/unique-entity-id.vo";
import { EmailAlreadyInUseError, NotAnAdministratorError, UserNotFoundError } from "../domain/user-errors";
import { NewUser, UserRepositoryPort } from "../domain/user-repository.port";
import { User } from "../domain/user.entity";

const select = { id: true, email: true, role: true, status: true, createdAt: true } satisfies Prisma.UserSelect;
type UserRow = Prisma.UserGetPayload<{ select: typeof select }>;

function toEntity({ id, email, ...row }: UserRow): User {
  return User.restore({ ...row, id: UniqueEntityId.create(id), login: email });
}

@Injectable()
export class PrismaUserRepository implements UserRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async list(organizationId: string): Promise<User[]> {
    const rows = await this.prisma.user.findMany({ where: { organizationId }, orderBy: { email: "asc" }, select });
    return rows.map(toEntity);
  }

  async create({ id, organizationId, email, passwordHash, role }: NewUser): Promise<User> {
    try {
      const row = await this.prisma.user.create({
        data: { id: id.value, organizationId, email: email.value, passwordHash, role },
        select
      });
      return toEntity(row);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new EmailAlreadyInUseError("This email is already in use");
      }
      throw error;
    }
  }

  changePassword({
    organizationId,
    userId,
    verifiedHash,
    passwordHash,
    keepSessionId
  }: Parameters<UserRepositoryPort["changePassword"]>[0]): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.user.updateMany({
        where: { id: userId.value, organizationId, passwordHash: verifiedHash },
        data: { passwordHash }
      });
      if (count === 0) return false;
      await transaction.attendantSession.updateMany({
        where: { organizationId, userId: userId.value, id: { not: keepSessionId }, revokedAt: null },
        data: { revokedAt: new Date() }
      });
      return true;
    });
  }

  update(
    { organizationId, actorId, userId }: { organizationId: string; actorId: UniqueEntityId; userId: UniqueEntityId },
    change: (target: User, actor: User) => void,
    passwordHash?: string
  ): Promise<User> {
    return this.prisma.$transaction(async (transaction) => {
      // The fixed order avoids a deadlock between two administrators changing each other.
      await transaction.$queryRaw`
        SELECT "id" FROM "User"
        WHERE "organizationId" = ${organizationId}::uuid AND "id" IN (${actorId.value}::uuid, ${userId.value}::uuid)
        ORDER BY "id"
        FOR UPDATE`;
      const find = (id: UniqueEntityId) =>
        transaction.user.findFirst({ where: { id: id.value, organizationId }, select });
      const actor = await find(actorId);
      if (!actor) throw new NotAnAdministratorError("Only an active administrator can manage users");
      const row = await find(userId);
      if (!row) throw new UserNotFoundError("User not found");

      const target = toEntity(row);
      change(target, toEntity(actor));
      await transaction.user.update({
        where: { id: row.id },
        data: { role: target.role, status: target.status, passwordHash }
      });
      // Also when enabling: a login that raced with the disabling may have left a session behind.
      if (target.status !== row.status || passwordHash) {
        await transaction.attendantSession.updateMany({
          where: { organizationId, userId: row.id, revokedAt: null },
          data: { revokedAt: new Date() }
        });
      }
      return target;
    });
  }
}
