import { createResponseSummary, sanitizeBody, sanitizeHeaders, truncateStack } from '@/core/utils/log-santitizer.util';
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { InjectLogger } from '@core/decorators/logger.decorator';
import type { Logger } from 'winston';
import { performance } from 'node:perf_hooks';
import { catchError, Observable, throwError, tap } from 'rxjs';

type HttpRequestWithContext = Request & {
  id?: string;
  user?: {
    deviceId?: unknown;
  };
  device?: {
    deviceId?: unknown;
  };
};

/**
 * Extract trace context from headers
 * Supports: x-request-id, traceparent (W3C Trace Context)
 */
function extractTraceContext(req: HttpRequestWithContext): {
  requestId: string;
  traceId?: string;
  spanId?: string;
} {
  const requestId = (req.id as string | undefined) ?? (req.headers['x-request-id'] as string | undefined) ?? 'unknown';

  const traceparent = req.headers['traceparent'] as string | undefined;
  if (traceparent) {
    const parts = traceparent.split('-');
    if (parts.length >= 3) {
      return {
        requestId,
        traceId: parts[1],
        spanId: parts[2],
      };
    }
  }

  return { requestId };
}

/**
 * Extract client info (IP, User-Agent)
 */
function extractClientInfo(req: Request): { ip: string; userAgent: string } {
  // Get real IP (behind proxy/load balancer)
  const ip =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    (req.headers['x-real-ip'] as string) ||
    req.socket.remoteAddress ||
    'unknown';

  const userAgent = (req.headers['user-agent'] as string) || 'unknown';

  return { ip, userAgent };
}

function normalizeLogValue(value: unknown): string | undefined {
  if (Array.isArray(value)) return normalizeLogValue(value[0]);
  if (typeof value === 'string' && value.trim()) return value;
  if (value && typeof value === 'object' && 'toString' in value) {
    const stringValue = value.toString();

    return stringValue === '[object Object]' ? undefined : stringValue;
  }

  return undefined;
}

@Injectable()
export class LoggerInterceptor implements NestInterceptor {
  constructor(@InjectLogger() private readonly logger: Logger) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const httpContext = context.switchToHttp();
    const req = httpContext.getRequest<HttpRequestWithContext>();
    const res = httpContext.getResponse<Response>();

    const start = performance.now();

    const traceContext = extractTraceContext(req);

    const clientInfo = extractClientInfo(req);

    const method = req.method;
    const url = req.originalUrl || req.url;
    const deviceId =
      normalizeLogValue(req.device?.deviceId) ??
      normalizeLogValue(req.user?.deviceId) ??
      normalizeLogValue(req.headers['x-device-id']) ??
      normalizeLogValue(req.cookies?.['x-device_id']) ??
      'unknown';

    const urlParts = url.split('?');
    const path = urlParts[0];
    const queryString = urlParts[1] || '';

    const reqLog = {
      level: 'info',
      event: 'http_request',
      ...traceContext,
      deviceId,
      http: {
        method,
        path,
        url,
        query: queryString ? Object.fromEntries(new URLSearchParams(queryString)) : {},
        params: req.params || {},
        headers: sanitizeHeaders(req.headers as any),
        body: sanitizeBody(req.body),
      },
      client: clientInfo,
      timestamp: new Date().toISOString(),
    };

    this.logger.info('[HTTP Request]', reqLog);

    return next.handle().pipe(
      tap((responseBody) => {
        const durationMs = Math.round(performance.now() - start);

        // NDJSON-compatible structured log (response)
        this.logger.info('[HTTP Response]', {
          level: 'info',
          event: 'http_response',
          ...traceContext,
          deviceId,
          http: {
            method,
            path,
            statusCode: res.statusCode,
            body: createResponseSummary(responseBody),
          },
          latencyMs: durationMs,
          timestamp: new Date().toISOString(),
        });
      }),
      catchError((err) => {
        const durationMs = Math.round(performance.now() - start);
        const statusCode = (err?.status ?? err?.statusCode ?? 500) as number;

        this.logger.error('[HTTP Error]', {
          level: 'error',
          event: 'http_error',
          ...traceContext,
          deviceId,
          http: {
            method,
            path,
            statusCode,
          },
          error: {
            name: err?.name || 'Error',
            message: err?.message || 'Unknown error',
            stack: truncateStack(err?.stack, 15),
          },
          latencyMs: durationMs,
          timestamp: new Date().toISOString(),
        });

        return throwError(() => err);
      }),
    );
  }
}
