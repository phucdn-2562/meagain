import { Injectable } from '@nestjs/common';
import { collectDefaultMetrics, Counter, Gauge, Histogram, register } from 'prom-client';

type HttpLabel = 'method' | 'route' | 'status_code';
type InProgressLabel = 'method' | 'route';

@Injectable()
export class PrometheusMetricsService {
  private static defaultMetricsStarted = false;

  private readonly httpRequestsTotal: Counter<HttpLabel>;
  private readonly httpRequestDuration: Histogram<HttpLabel>;
  private readonly httpRequestsInProgress: Gauge<InProgressLabel>;

  constructor() {
    if (!PrometheusMetricsService.defaultMetricsStarted) {
      collectDefaultMetrics({ register });
      PrometheusMetricsService.defaultMetricsStarted = true;
    }

    this.httpRequestsTotal = this.counter();
    this.httpRequestDuration = this.histogram();
    this.httpRequestsInProgress = this.gauge();
  }

  get contentType(): string {
    return register.contentType;
  }

  metrics(): Promise<string> {
    return register.metrics();
  }

  startHttpRequest(method: string, route: string): () => void {
    const labels = { method, route };
    this.httpRequestsInProgress.inc(labels);

    return () => this.httpRequestsInProgress.dec(labels);
  }

  observeHttpRequest(params: { method: string; route: string; statusCode: number; durationSeconds: number }): void {
    const labels = {
      method: params.method,
      route: params.route,
      status_code: String(params.statusCode),
    };
    this.httpRequestsTotal.inc(labels);
    this.httpRequestDuration.observe(labels, params.durationSeconds);
  }

  private counter(): Counter<HttpLabel> {
    const existing = register.getSingleMetric('http_requests_total');
    if (existing) return existing as Counter<HttpLabel>;

    return new Counter<HttpLabel>({
      name: 'http_requests_total',
      help: 'Total HTTP requests handled by the NestJS application.',
      labelNames: ['method', 'route', 'status_code'],
      registers: [register],
    });
  }

  private histogram(): Histogram<HttpLabel> {
    const existing = register.getSingleMetric('http_request_duration_seconds');
    if (existing) return existing as Histogram<HttpLabel>;

    return new Histogram<HttpLabel>({
      name: 'http_request_duration_seconds',
      help: 'HTTP request duration in seconds.',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
      registers: [register],
    });
  }

  private gauge(): Gauge<InProgressLabel> {
    const existing = register.getSingleMetric('http_requests_in_progress');
    if (existing) return existing as Gauge<InProgressLabel>;

    return new Gauge<InProgressLabel>({
      name: 'http_requests_in_progress',
      help: 'Number of currently in-flight HTTP requests.',
      labelNames: ['method', 'route'],
      registers: [register],
    });
  }
}
