import winston, { transports } from 'winston';
import type { DailyRotateFileTransportOptions } from 'winston-daily-rotate-file';

export interface LoggerModuleOptions {
  commonFormat: winston.Logform.Format;

  defaultTransport: DailyRotateFileTransportOptions;

  customTransports?: Record<string, DailyRotateFileTransportOptions>;

  consoleTransport?: transports.ConsoleTransportOptions | boolean;
}
