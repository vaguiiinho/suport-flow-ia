import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { hasPermission, Permission } from "../domain/user-role";
import { RequestLike } from "./http-types";

/** Permission a route needs. On a method, it replaces the one declared on the controller. */
export const RequirePermission = Reflector.createDecorator<Permission>();

/** Must run after AttendantSessionGuard. Denies the request when the route declares no permission. */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const permission = this.reflector.getAllAndOverride(RequirePermission, [context.getHandler(), context.getClass()]);
    const role = context.switchToHttp().getRequest<RequestLike>().attendantSession?.user.role;
    if (!permission || !role || !hasPermission(role, permission)) {
      throw new ForbiddenException("Insufficient permission");
    }
    return true;
  }
}
