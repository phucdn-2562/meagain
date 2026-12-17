import { AUTH_ERROR_CODE } from './error-code/authentication.code';
/** Stable API error identifiers map to message keys. */
export const ERROR_MESSAGE_KEYS: Record<string, string> = Object.fromEntries(
  Object.entries(AUTH_ERROR_CODE).map(([name, code]) => [code, `auth.${name}`]),
);

Object.assign(ERROR_MESSAGE_KEYS, {
  UPLOAD_001: 'common.UPLOAD_001',
  UPLOAD_002: 'common.UPLOAD_002',
  UPLOAD_003: 'common.UPLOAD_003',
  UPLOAD_004: 'common.UPLOAD_004',
  UPLOAD_005: 'common.UPLOAD_005',
});
