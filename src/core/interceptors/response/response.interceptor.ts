import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  constructor() {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map((res: unknown) => this.responseHandler(res, context)));
  }

  private responseHandler(res: any, context: ExecutionContext) {
    const ctx = context.switchToHttp();
    const statusCode = ctx.getResponse().statusCode;

    return {
      status: 'success',
      statusCode,
      data: res && typeof res === 'object' && 'data' in res ? res.data : res,
      ...(res?.meta && { metaData: res.meta }),
    };
  }
}
