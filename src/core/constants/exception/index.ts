import { AUTH_ERROR_CODE } from '@core/constants/exception/error-code/authentication.code';
import { AUTH_ERROR_RES } from '@core/constants/exception/error-response/authentication.res';

export const ERROR_CODE = {
  ...AUTH_ERROR_CODE,
};

export const ERROR_RES = {
  ...AUTH_ERROR_RES,
};

export type ErrorCodeType = keyof typeof ERROR_CODE;
