import { DynamicModule, Global, Module, Provider, Scope } from '@nestjs/common';
import { INQUIRER } from '@nestjs/core';
import { LOGGER_MODULE_OPTIONS, WINSTON_LOGGER } from '@core/constants/logger.constants';
import { LoggerModuleOptions } from '@core/interfaces/logger.interface';
import { LoggerManagerService } from './logger-manager.service';

@Global()
@Module({})
export class LoggerModule {
  static forRoot(options: LoggerModuleOptions): DynamicModule {
    const optionsProvider: Provider = {
      provide: LOGGER_MODULE_OPTIONS,
      useValue: options,
    };

    const loggerProvider: Provider = {
      provide: WINSTON_LOGGER,
      scope: Scope.TRANSIENT,
      inject: [LoggerManagerService, INQUIRER],
      useFactory: (manager: LoggerManagerService, inquirer: object | null) => {
        const context = inquirer?.constructor?.name ?? 'Application';

        return manager.getLogger(context);
      },
    };

    return {
      module: LoggerModule,
      providers: [optionsProvider, LoggerManagerService, loggerProvider],
      exports: [loggerProvider, LoggerManagerService],
    };
  }
}
