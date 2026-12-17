import { MAILBOX_JOB_TYPE } from './email-otp.constant';

export interface SendOtpVerificationEmailParams {
  to: string;
  otpCode: string;
  expiresInMinutes?: number;
}

export interface SendMailParams {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface MailboxConfig {
  smtp: {
    host?: string;
    port: number;
    secure: boolean;
    requireTLS?: boolean;
    ignoreTLS?: boolean;
    user?: string;
    password?: string;
    fromEmail?: string;
    fromName: string;
    testingStoreIos?: string;
    testingStoreIosOtp?: string;
  };
  app: {
    name: string;
    supportEmail?: string;
    termsUrl?: string;
    privacyUrl?: string;
  };
}

export interface OtpVerificationTemplateParams {
  appName: string;
  otpCode: string;
  expiresInMinutes: number;
  supportEmail?: string;
  termsUrl?: string;
  privacyUrl?: string;
}

export interface EmailTemplateOutput {
  subject: string;
  html: string;
  text: string;
}

export interface EmailOtpPayload {
  email: string;
  code: string;
  createdAt: string;
  expiresAt: string;
  failedAttempts: number;
}

export interface SendEmailOtpJobData {
  jobType: MailboxJobType;
  email: string;
  otpCode: string;
  expiresInSeconds: number;
}

export type MailboxJobData = SendEmailOtpJobData;

export type MailboxJobType = (typeof MAILBOX_JOB_TYPE)[keyof typeof MAILBOX_JOB_TYPE];
