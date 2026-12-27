import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from "@nestjs/common";
import { Response } from "express";
import {
  EmailAlreadyInUseError,
  NotAnAdministratorError,
  UserNotFoundError,
  UserRuleError
} from "../domain/user-errors";
import { LoginRateLimitedError } from "../../auth/domain/auth-errors";

type UserError = UserRuleError | UserNotFoundError | EmailAlreadyInUseError | NotAnAdministratorError | LoginRateLimitedError;

function describe(error: UserError): { statusCode: number; code: string } {
  if (error instanceof UserRuleError) return { statusCode: HttpStatus.UNPROCESSABLE_ENTITY, code: error.code };
  if (error instanceof UserNotFoundError) return { statusCode: HttpStatus.NOT_FOUND, code: "USER_NOT_FOUND" };
  if (error instanceof EmailAlreadyInUseError) return { statusCode: HttpStatus.CONFLICT, code: "EMAIL_IN_USE" };
  if (error instanceof LoginRateLimitedError) return { statusCode: HttpStatus.TOO_MANY_REQUESTS, code: "TOO_MANY_ATTEMPTS" };
  return { statusCode: HttpStatus.FORBIDDEN, code: "NOT_AN_ADMINISTRATOR" };
}

@Catch(UserRuleError, UserNotFoundError, EmailAlreadyInUseError, NotAnAdministratorError, LoginRateLimitedError)
export class UserExceptionFilter implements ExceptionFilter {
  catch(error: UserError, host: ArgumentsHost): void {
    const body = describe(error);
    host.switchToHttp().getResponse<Response>().status(body.statusCode).json({ ...body, message: error.message });
  }
}
