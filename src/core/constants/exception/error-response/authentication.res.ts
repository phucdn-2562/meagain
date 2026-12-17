import { AUTH_ERROR_CODE } from '@core/constants/exception/error-code/authentication.code';

export const AUTH_ERROR_RES: Record<string, string> = {
  [AUTH_ERROR_CODE.INVALID_CREDENTIALS]: 'Email or password is incorrect.',
  [AUTH_ERROR_CODE.OLD_PASSWORD_INCORRECT]: 'The old password provided is incorrect. Please try again.',
  [AUTH_ERROR_CODE.USER_NOT_FOUND]: 'No account was found with the provided credentials.',
  [AUTH_ERROR_CODE.TOKEN_EXPIRED]: 'Your session has expired. Please sign in again.',
  [AUTH_ERROR_CODE.TOKEN_INVALID]: 'Your session is invalid. Please sign in again.',
  [AUTH_ERROR_CODE.ACCESS_DENIED]: 'You do not have permission to access this resource.',
  [AUTH_ERROR_CODE.UNAUTHORIZED]: 'You are not authorized to perform this action.',
  [AUTH_ERROR_CODE.TOKEN_INVALID_DEVICE]: 'This token was not issued for this device. Please sign in again.',
  [AUTH_ERROR_CODE.EMAIL_EXIST]: 'The email address is already registered. Please use a different email or log in.',
  [AUTH_ERROR_CODE.ACCOUNT_NOT_REGISTER]: 'Account is not registered.',
  [AUTH_ERROR_CODE.RESET_PASSWORD_TOKEN_USED]: 'Reset password token has already been used. Please request a new one.',
  [AUTH_ERROR_CODE.SESSION_REVOKED]: 'Your session is no longer active. Please sign in again.',
  [AUTH_ERROR_CODE.SIGN_INVALID]: 'We could not verify this request. Please try again.',
  [AUTH_ERROR_CODE.APPLE_TOKEN_INVALID]: 'The Apple identity token is invalid or expired. Please try again.',
  [AUTH_ERROR_CODE.APPLE_NONCE_INVALID]:
    'The Apple login challenge is invalid, expired, or already used. Please start again.',
  [AUTH_ERROR_CODE.SIGNED_IN_ON_ANOTHER_DEVICE]:
    "You've been signed out because your account was signed in on another device. Please sign in again to continue.",
  [AUTH_ERROR_CODE.ANONYMOUS_DEVICE_NOT_READY]:
    'This device does not have a permanent anonymous account yet. Please register the device again.',
  [AUTH_ERROR_CODE.APPLE_CONFIG_INVALID]: 'Sign in with Apple is not configured correctly on the server.',
  [AUTH_ERROR_CODE.APPLE_IDENTITY_INVALID]: 'The Apple account is linked to an invalid application user.',
  [AUTH_ERROR_CODE.APPLE_LOGIN_CONFLICT]: 'This Apple account is being signed in by another request. Please try again.',
  [AUTH_ERROR_CODE.GOOGLE_TOKEN_INVALID]: 'The Google ID token is invalid or expired. Please try again.',
  [AUTH_ERROR_CODE.GOOGLE_CONFIG_INVALID]: 'Sign in with Google is not configured correctly on the server.',
  [AUTH_ERROR_CODE.GOOGLE_IDENTITY_INVALID]: 'The Google account is linked to an invalid application user.',
  [AUTH_ERROR_CODE.GOOGLE_LOGIN_CONFLICT]:
    'This Google account is being signed in by another request. Please try again.',
  [AUTH_ERROR_CODE.PROVIDER_EMAIL_REQUIRED]:
    "We couldn't get a verified email from your sign-in provider. Please try again.",

  // define error msg for user
  [AUTH_ERROR_CODE.PHONE_NUMBER_EXIST]: 'Phone number already.',

  // define error msg for role
  [AUTH_ERROR_CODE.ROLE_NOT_FOUND]: 'Role not found.',
  [AUTH_ERROR_CODE.ROLE_NAME_EXIST]: 'Role with this name already exists.',
};
