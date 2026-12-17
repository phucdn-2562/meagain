import type configuration from './configuration';

export type AppConfig = ReturnType<typeof configuration>['app'];
