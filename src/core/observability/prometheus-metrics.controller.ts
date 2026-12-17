import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../decorators/public.decorator';
import { PrometheusMetricsService } from './prometheus-metrics.service';

@Controller()
export class PrometheusMetricsController {
  constructor(private readonly metrics: PrometheusMetricsService) {}

  // Alloy scrapes this endpoint locally. Do not expose /metrics publicly via Nginx.
  @Public()
  @Get('metrics')
  async getMetrics(@Res() response: Response): Promise<void> {
    response.setHeader('Content-Type', this.metrics.contentType);
    response.send(await this.metrics.metrics());
  }
}
