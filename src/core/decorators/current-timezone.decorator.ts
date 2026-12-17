import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

export const CurrentTimezone = createParamDecorator((_data: unknown, ctx: ExecutionContext): string => {
  const request: Request = ctx.switchToHttp().getRequest();

  return (request as any)?.device?.timezone || 'Asia/Ho_Chi_Minh'; // Default to Asia/Ho_Chi_Minh if timezone is not available
});
