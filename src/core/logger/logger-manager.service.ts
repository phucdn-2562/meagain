import * as winston from 'winston';
import 'winston-daily-rotate-file';
import { Inject, Injectable } from '@nestjs/common';
import { LOGGER_MODULE_OPTIONS } from '@core/constants/logger.constants';
import type { LoggerModuleOptions } from '@core/interfaces/logger.interface';

@Injectable()
export class LoggerManagerService {
  private readonly loggers = new Map<string, winston.Logger>();

  private readonly defaultTransport: InstanceType<typeof winston.transports.DailyRotateFile>;

  constructor(
    @Inject(LOGGER_MODULE_OPTIONS)
    private readonly options: LoggerModuleOptions,
  ) {
    this.defaultTransport = new winston.transports.DailyRotateFile(this.options.defaultTransport);
  }

  public getLogger(context: string): winston.Logger {
    const existingLogger = this.loggers.get(context);
    if (existingLogger) {
      return existingLogger;
    }

    const transportsToUse: winston.transport[] = [];
    const customConfig = this.options.customTransports?.[context];

    if (customConfig) {
      transportsToUse.push(new winston.transports.DailyRotateFile(customConfig));
    } else {
      transportsToUse.push(this.defaultTransport);
    }

    if (this.options.consoleTransport) {
      const consoleOpts =
        typeof this.options.consoleTransport === 'boolean'
          ? { format: winston.format.simple() }
          : this.options.consoleTransport;

      transportsToUse.push(new winston.transports.Console(consoleOpts));
    }

    const newLogger = winston.createLogger({
      format: winston.format.combine(winston.format.label({ label: context }), this.options.commonFormat),
      transports: transportsToUse,
    });

    this.loggers.set(context, newLogger);

    return newLogger;
  }
}
