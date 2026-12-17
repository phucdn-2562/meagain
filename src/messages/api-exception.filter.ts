import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { STATUS_CODES } from 'http';
import { MessagesService } from './messages.service';
import type { ValidationIssue } from './validation-issues.util';
import { ERROR_MESSAGE_KEYS } from '@/core/constants/exception/error-message-key.map';
import {
  EMAIL_OTP_EXPIRED_MESSAGE,
  EMAIL_OTP_INCORRECT_MESSAGE,
  EMAIL_OTP_TOO_MANY_ATTEMPTS_MESSAGE,
  EMAIL_OTP_INVALID_MESSAGE,
} from '@/modules/mailbox/constant/email-otp.constant';

// Compatibility for legacy OTP exceptions which do not yet carry an errorCode.
const LEGACY_OTP_KEYS: Record<string, string> = {
  [EMAIL_OTP_EXPIRED_MESSAGE]: 'mailbox.OTP_EXPIRED',
  [EMAIL_OTP_INCORRECT_MESSAGE]: 'mailbox.OTP_INCORRECT',
  [EMAIL_OTP_TOO_MANY_ATTEMPTS_MESSAGE]: 'mailbox.OTP_TOO_MANY',
  [EMAIL_OTP_INVALID_MESSAGE]: 'mailbox.OTP_INVALID_EMAIL',
};

@Catch()
@Injectable()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);
  constructor(private readonly messages: MessagesService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const httpError = exception instanceof HttpException ? exception : null;
    const statusCode = httpError?.getStatus() ?? HttpStatus.INTERNAL_SERVER_ERROR;
    const content = httpError?.getResponse() ?? { message: 'Internal server error' };
    const body: Record<string, unknown> =
      typeof content === 'string' ? { message: content } : { ...(content as Record<string, unknown>) };

    let message: string | string[];
    const rawCode = body.errorCode ?? body.error_code ?? body.code;
    let details: Array<{ property: string; code?: string; message: string }> | undefined;

    if (!httpError) {
      this.logger.error('Unhandled exception', exception instanceof Error ? exception.stack : String(exception));
      message = this.messages.translate('common.INTERNAL_ERROR');
    } else {
      const errorCode = typeof rawCode === 'string' ? rawCode : undefined;
      const key = errorCode ? ERROR_MESSAGE_KEYS[errorCode] : undefined;
      const original = body.message;

      if (key && this.messages.translate(key) !== key) {
        message = this.messages.translate(key);
      } else if (typeof original === 'string' && LEGACY_OTP_KEYS[original]) {
        message = this.messages.translate(LEGACY_OTP_KEYS[original]);
      } else if (Array.isArray(original) && Array.isArray(body.validationIssues)) {
        const issues = body.validationIssues as ValidationIssue[];
        details = issues.map(({ field, constraint, message: originalMessage }) => {
          const translationKey = `validation.${constraint}`;
          const translated = this.messages.translate(translationKey, { field });

          return {
            property: field,
            code: constraint,
            message: translated === translationKey ? originalMessage : translated,
          };
        });
        message = this.messages.translate('validation.failed');
      } else if (Array.isArray(original)) {
        message = original.map(String);
      } else {
        message = typeof original === 'string' ? original : httpError.message;
      }
    }

    // Stable API error envelope, matching the legacy Meal Planner response.
    // Internal validation metadata must not be exposed to clients.
    response.status(statusCode).json({
      timestamp: new Date().toISOString(),
      status: false,
      statusCode,
      error: STATUS_CODES[statusCode] ?? 'Unknown Error',
      message,
      ...(typeof rawCode === 'string' ? { errorCode: rawCode } : {}),
      ...(typeof body.requiredAction === 'string' ? { requiredAction: body.requiredAction } : {}),
      ...(typeof body.errorType === 'string' ? { errorType: body.errorType } : {}),
      ...(details?.length ? { details } : {}),
    });
  }
}
