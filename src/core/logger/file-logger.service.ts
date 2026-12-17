import { Injectable, Logger, LoggerService } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

const logDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

@Injectable()
export class FileLoggerService implements LoggerService {
  private logStream = fs.createWriteStream(path.join(logDir, 'app.log'), {
    flags: 'a',
  });

  private readonly logger = new Logger(FileLoggerService.name);

  log(message: any, ...optionalParams: any[]) {
    this.logger.log(message, ...optionalParams);
  }

  /**
   * Write a 'fatal' level log.
   */
  fatal(message: any, ...optionalParams: any[]) {
    this.logger.error(`FATAL: ${message}`, ...optionalParams);
  }

  /**
   * Write an 'error' level log.
   */
  error(message: any, ...optionalParams: any[]) {
    if (optionalParams.length > 0 && typeof optionalParams[0] === 'boolean') {
      if (optionalParams[0]) {
        this.write('ERROR', typeof message === 'object' ? JSON.stringify(message) : message);
      }
    }
    // this.logger.error(message, ...optionalParams);
  }

  /**
   * Write a 'warn' level log.
   */
  warn(message: any, ...optionalParams: any[]) {
    this.logger.warn(message, ...optionalParams);
  }

  /**
   * Write a 'debug' level log.
   */
  debug?(message: any, ...optionalParams: any[]) {
    this.logger.debug(message, ...optionalParams);
  }

  /**
   * Write a 'verbose' level log.
   */
  verbose?(message: any, ...optionalParams: any[]) {
    this.logger.verbose(message, ...optionalParams);
  }

  private write(level: string, message: string) {
    const log = `[${new Date().toISOString()}] [${level}] ${message}\n`;
    this.logStream.write(log);
    console.log(log);
  }
}
