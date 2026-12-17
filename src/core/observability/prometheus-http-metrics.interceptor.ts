import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, throwError } from 'rxjs';
import { catchError, finalize, tap } from 'rxjs/operators';
import { PrometheusMetricsService } from './prometheus-metrics.service';

type RoutedRequest = Request & { route?: { path?: string | string[] } };

@Injectable()
export class PrometheusHttpMetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: PrometheusMetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const http = context.switchToHttp();
    const req = http.getRequest<RoutedRequest>();
    const res = http.getResponse<Response>();
    const route = this.getRoute(req);

    if (route === '/metrics' || route === '/health' || route.startsWith('/health/')) return next.handle();

    const method = req.method;
    const startedAt = process.hrtime.bigint();
    const finishInProgress = this.metrics.startHttpRequest(method, route);
    let statusCode = res.statusCode;

    return next.handle().pipe(
      tap(() => {
        statusCode = res.statusCode;
      }),
      catchError((error: unknown) => {
        const failure = error as { status?: number; statusCode?: number } | null;
        statusCode = failure?.status ?? failure?.statusCode ?? 500;

        return throwError(() => error);
      }),
      finalize(() => {
        finishInProgress();
        const durationSeconds = Number(process.hrtime.bigint() - startedAt) / 1_000_000_000;
        this.metrics.observeHttpRequest({ method, route, statusCode, durationSeconds });
      }),
    );
  }

  private getRoute(req: RoutedRequest): string {
    const path = req.route?.path;
    const normalized = Array.isArray(path) ? path.join(',') : path;

    // Do not use req.originalUrl: IDs/query strings would create unbounded metric labels.
    return normalized ? `${req.baseUrl ?? ''}${normalized}` : 'unknown';
  }
}
