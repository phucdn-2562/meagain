import { CacheService } from '@/libs/redis/cache.service';
import { DEFAULT_OTP_EXPIRES_IN_MINUTES, OTP_VERIFICATION_TEMPLATE_NAME } from '@/modules/mailbox/mailbox.constants';
import { otpVerificationTemplate } from '@/modules/mailbox/templates/otp-verification.template';
import { HttpException, HttpStatus, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomInt } from 'crypto';
import { createTransport, Transporter } from 'nodemailer';
import {
  EMAIL_OTP_EXPIRES_IN_SECONDS,
  EMAIL_OTP_LENGTH,
  EMAIL_OTP_RATE_LIMIT_MAX_REQUESTS,
  EMAIL_OTP_RATE_LIMIT_SECONDS,
  EMAIL_OTP_RESEND_AFTER_SECONDS,
  getEmailOtpCacheKey,
  getEmailOtpRateLimitBlockCacheKey,
  getEmailOtpRateLimitCacheKey,
  getEmailOtpRateLimitMessage,
} from './constant/email-otp.constant';
import {
  EmailOtpPayload,
  MailboxConfig,
  SendMailParams,
  SendOtpVerificationEmailParams,
} from './constant/mailbox.type';
import { EmailOtpQueueProducer } from './queue/email-otp-queue.producer';

@Injectable()
export class MailboxService {
  private readonly logger = new Logger(MailboxService.name);
  private readonly config: MailboxConfig;
  private readonly transporter: Transporter;

  constructor(
    private readonly configService: ConfigService,
    private readonly cacheService: CacheService,
    private readonly emailOtpQueueProducer: EmailOtpQueueProducer,
  ) {
    this.config = this.configService.getOrThrow<MailboxConfig>('mailbox');
    this.validateSmtpConfig(this.config);
    this.transporter = this.createTransporter(this.config);
  }

  async sendOtpVerificationEmail({
    to,
    otpCode,
    expiresInMinutes = DEFAULT_OTP_EXPIRES_IN_MINUTES,
  }: SendOtpVerificationEmailParams): Promise<void> {
    const template = otpVerificationTemplate({
      appName: this.config.app.name,
      otpCode,
      expiresInMinutes,
      supportEmail: this.config.app.supportEmail,
      termsUrl: this.config.app.termsUrl,
      privacyUrl: this.config.app.privacyUrl,
    });

    this.logger.log(`Sending email template=${OTP_VERIFICATION_TEMPLATE_NAME} to=${to}`);

    try {
      await this.sendMail({
        to,
        subject: template.subject,
        html: template.html,
        text: template.text,
      });

      this.logger.log(`Email sent template=${OTP_VERIFICATION_TEMPLATE_NAME} to=${to}`);
    } catch (error) {
      this.logger.error(
        `Email send failed template=${OTP_VERIFICATION_TEMPLATE_NAME} to=${to}: ${
          error instanceof Error ? error.message : error
        }`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  private async sendMail({ to, subject, html, text }: SendMailParams): Promise<void> {
    try {
      await this.transporter.sendMail({
        to,
        from: this.formatFromAddress(this.config.smtp.fromName, this.config.smtp.fromEmail || ''),
        subject,
        html,
        text,
      });
    } catch (error) {
      throw new InternalServerErrorException('Failed to send email', {
        cause: error,
      });
    }
  }

  private createTransporter(config: MailboxConfig): Transporter {
    return createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      requireTLS: config.smtp.requireTLS,
      ignoreTLS: config.smtp.ignoreTLS,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.password,
      },
    });
  }

  private validateSmtpConfig(config: MailboxConfig): void {
    const missingFields = [
      ['MAIL_HOST', config.smtp.host],
      ['MAIL_USER', config.smtp.user],
      ['MAIL_PASSWORD', config.smtp.password],
      ['MAIL_FROM_EMAIL', config.smtp.fromEmail],
    ]
      .filter(([, value]) => !value)
      .map(([name]) => name);

    if (missingFields.length) {
      throw new InternalServerErrorException(`SMTP config is missing: ${missingFields.join(', ')}`);
    }
  }

  private formatFromAddress(name: string, email: string): string {
    if (!email) {
      throw new InternalServerErrorException('SMTP fromEmail is not configured');
    }

    const escapedName = name.replace(/"/g, '\\"');

    return `"${escapedName}" <${email}>`;
  }

  private async reserveEmailOtpSendSlot(email: string): Promise<void> {
    const blockKey = getEmailOtpRateLimitBlockCacheKey(email);
    const isBlocked = await this.cacheService.has(blockKey);

    if (isBlocked) {
      await this.throwEmailOtpRateLimitException(blockKey);
    }

    const rateLimitKey = getEmailOtpRateLimitCacheKey(email);
    const requestCount = await this.cacheService.incrementWithInitialTtl(rateLimitKey, EMAIL_OTP_RATE_LIMIT_SECONDS);

    if (requestCount > EMAIL_OTP_RATE_LIMIT_MAX_REQUESTS) {
      await this.refundEmailOtpSendSlot(email);
      await this.cacheService.set(blockKey, '1', EMAIL_OTP_RATE_LIMIT_SECONDS * 1000);
      await this.throwEmailOtpRateLimitException(blockKey);
    }
  }

  private async throwEmailOtpRateLimitException(blockKey: string): Promise<never> {
    const retryAfterSeconds = (await this.cacheService.getTtlSeconds(blockKey)) ?? EMAIL_OTP_RATE_LIMIT_SECONDS;

    throw new HttpException(
      {
        message: getEmailOtpRateLimitMessage(retryAfterSeconds),
        errorType: 'EMAIL_OTP_RATE_LIMIT_MESSAGE',
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  private async refundEmailOtpSendSlot(email: string): Promise<void> {
    const rateLimitKey = getEmailOtpRateLimitCacheKey(email);
    await this.cacheService.decrement(rateLimitKey);
  }

  async refundEmailOtpQuotaAfterDeliveryFailure(email: string): Promise<void> {
    await this.refundEmailOtpSendSlot(email);
  }

  async createAndQueueEmailOtp(email: string) {
    await this.reserveEmailOtpSendSlot(email);

    const isTestingEmail = this.config.smtp.testingStoreIos === email;
    const otpCode = isTestingEmail ? this.config.smtp.testingStoreIosOtp || '1234' : this.generateEmailOtpCode();

    const now = new Date();
    const expiresAt = new Date(now.getTime() + EMAIL_OTP_EXPIRES_IN_SECONDS * 1000);
    const otpKey = getEmailOtpCacheKey(email);
    const payload: EmailOtpPayload = {
      email,
      code: otpCode,
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      failedAttempts: 0,
    };

    try {
      await this.cacheService.set(otpKey, payload, EMAIL_OTP_EXPIRES_IN_SECONDS * 1000);

      await this.emailOtpQueueProducer.enqueueSendEmailOtp({
        email,
        otpCode,
        expiresInSeconds: EMAIL_OTP_EXPIRES_IN_SECONDS,
      });
    } catch (error) {
      await this.cacheService.del(otpKey);
      await this.refundEmailOtpSendSlot(email);
      throw error;
    }

    return {
      resendAfterSeconds: EMAIL_OTP_RESEND_AFTER_SECONDS,
      expiresInSeconds: EMAIL_OTP_EXPIRES_IN_SECONDS,
    };
  }

  private generateEmailOtpCode(): string {
    const upperBound = 10 ** EMAIL_OTP_LENGTH;

    return randomInt(0, upperBound).toString().padStart(EMAIL_OTP_LENGTH, '0');
  }
}
