import * as process from 'process';

export const MONGOOSE_ID_OBJECT_FORMAT = /^[0-9a-fA-F]{24}$/;
export const IS_PUBLIC = 'isPublic';
export const IS_AUTH_OPTIONAL = 'isAuthOptional';
export const DEFAULT_PASSWORD = `lutech@${new Date().getFullYear()}`;
export const DEFAULT_ADMIN_EMAIL = process.env.DEFAULT_ADMIN_EMAIL || 'admin@lutech.ltd';
export const NUMERIC_ID_FORMAT = /^[0-9]+$/;

export enum Environment {
  LOCAL = 'local',
  DEVELOPMENT = 'development',
  STAGING = 'staging',
  PRODUCTION = 'production',
  TEST = 'test',
}
