export const EMAIL_OTP_LENGTH = 4;
export const EMAIL_OTP_EXPIRES_IN_SECONDS = 300;
export const EMAIL_OTP_RESEND_AFTER_SECONDS = 60;
export const EMAIL_OTP_RATE_LIMIT_MAX_REQUESTS = 5;
export const EMAIL_OTP_RATE_LIMIT_SECONDS = 600;
export const EMAIL_OTP_MAX_FAILED_ATTEMPTS = 5;
export const EMAIL_OTP_INVALID_MESSAGE = 'Please enter a valid email';
export const getEmailOtpRateLimitMessage = (retryAfterSeconds: number): string => {
  const retryAfterMinutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  const minuteLabel = retryAfterMinutes === 1 ? 'minute' : 'minutes';

  return `You've requested too many codes. Please try again after ${retryAfterMinutes} ${minuteLabel}.`;
};

export const EMAIL_OTP_INCORRECT_MESSAGE = 'The code you entered is incorrect';
export const EMAIL_OTP_TOO_MANY_ATTEMPTS_MESSAGE = 'Too many incorrect attempts. Please request a new code';
export const EMAIL_OTP_EXPIRED_MESSAGE = 'This code has expired. Please request a new one';

export const getEmailOtpCacheKey = (email: string): string => `auth:email-otp:${email}`;

export const getEmailOtpRateLimitCacheKey = (email: string): string => `auth:email-otp:send-rate:${email}`;

export const getEmailOtpRateLimitBlockCacheKey = (email: string): string => `auth:email-otp:send-block:${email}`;

export const MAILBOX_QUEUE = 'mailbox';

export const MAILBOX_JOB_TYPE = {
  SEND_EMAIL_OTP: 'send-email-otp',
} as const;
