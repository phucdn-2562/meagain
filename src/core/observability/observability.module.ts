import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PrometheusHttpMetricsInterceptor } from './prometheus-http-metrics.interceptor';
import { PrometheusMetricsController } from './prometheus-metrics.controller';
import { PrometheusMetricsService } from './prometheus-metrics.service';

@Module({
  controllers: [PrometheusMetricsController],
  providers: [PrometheusMetricsService, { provide: APP_INTERCEPTOR, useClass: PrometheusHttpMetricsInterceptor }],
  exports: [PrometheusMetricsService],
})
export class ObservabilityModule {}
