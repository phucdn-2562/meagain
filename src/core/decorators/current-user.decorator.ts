import { AUTH_ERROR_CODE } from '@/core/constants/exception/error-code/authentication.code';
import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { AUTH_ERROR_RES } from '../constants/exception/error-response/authentication.res';

export type CurrentUserPayload = {
  userId: string;
  sessionId: string;
};

export const CurrentUser = createParamDecorator((data: keyof CurrentUserPayload | undefined, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest<Request>();
  const user = (request as any).user as CurrentUserPayload | undefined;

  if (!user) {
    throw new UnauthorizedException({
      code: AUTH_ERROR_CODE.UNAUTHORIZED,
      message: AUTH_ERROR_RES[AUTH_ERROR_CODE.UNAUTHORIZED],
    });
  }

  return data ? user[data] : user;
});
