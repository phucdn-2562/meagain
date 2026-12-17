import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { NextFunction, Request, Response } from 'express';
import { structuredLog } from './structured-log';

type RequestWithId = Request & { id?: string };
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

/** Set up before await app.listen(); emits HTTP logs even on exceptions. */
export function installHttpLogging(app: INestApplication): void {
  app.use((req: RequestWithId, res: Response, next: NextFunction) => {
    const rawId = req.headers['x-request-id'];
    const requestId = typeof rawId === 'string' && REQUEST_ID_PATTERN.test(rawId) ? rawId : randomUUID();
    req.id = requestId;
    res.setHeader('x-request-id', requestId);

    const path = (req.originalUrl || req.url || '/').split('?')[0];
    const method = req.method;
    const traceparent = req.headers.traceparent;
    const trace =
      typeof traceparent === 'string' ? /^00-([a-f0-9]{32})-([a-f0-9]{16})-[a-f0-9]{2}$/i.exec(traceparent) : null;
    const tracing = trace ? { traceId: trace[1], spanId: trace[2] } : {};
    const common = { requestId, ...tracing };
    const started = performance.now();
    let finished = false;
    structuredLog('info', 'HttpLogger', '[HTTP Request]', {
      event: 'http_request',
      ...common,
      http: { method, path },
    });

    res.once('finish', () => {
      finished = true;
      const statusCode = res.statusCode;
      const isError = statusCode >= 400;
      structuredLog(isError ? 'error' : 'info', 'HttpLogger', isError ? '[HTTP Error]' : '[HTTP Response]', {
        event: isError ? 'http_error' : 'http_response',
        ...common,
        http: { method, path, statusCode },
        latencyMs: Math.round(performance.now() - started),
      });
    });
    res.once('close', () => {
      if (!finished) {
        structuredLog('warn', 'HttpLogger', '[HTTP Closed]', {
          event: 'http_closed',
          ...common,
          http: { method, path, statusCode: res.statusCode },
          latencyMs: Math.round(performance.now() - started),
        });
      }
    });
    next();
  });
}
