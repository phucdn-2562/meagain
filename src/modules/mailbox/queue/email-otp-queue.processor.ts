import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { MAILBOX_JOB_TYPE, MAILBOX_QUEUE } from '../constant/email-otp.constant';
import { MailboxJobData } from '../constant/mailbox.type';
import { MailboxService } from '../mailbox.service';

@Processor(MAILBOX_QUEUE, { concurrency: 5 })
export class EmailOtpQueueProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailOtpQueueProcessor.name);

  constructor(private readonly mailboxService: MailboxService) {
    super();
  }

  async process(job: Job<MailboxJobData>): Promise<void> {
    switch (job.name) {
      case MAILBOX_JOB_TYPE.SEND_EMAIL_OTP:
        await this.processSendEmailOtp(job);

        return;

      default:
        this.logger.warn(`[Job ${job.id}] Unknown mailbox job=${job.name}`);
    }
  }

  private async processSendEmailOtp(job: Job<MailboxJobData>): Promise<void> {
    if (job.data.jobType !== MAILBOX_JOB_TYPE.SEND_EMAIL_OTP) {
      this.logger.warn(`[Job ${job.id}] Invalid email OTP payload jobType=${job.data.jobType}`);

      return;
    }

    this.logger.log(`[Job ${job.id}] Sending email OTP email=${job.data.email} attempt=${job.attemptsMade + 1}`);

    await this.mailboxService.sendOtpVerificationEmail({
      to: job.data.email,
      otpCode: job.data.otpCode,
      expiresInMinutes: job.data.expiresInSeconds / 60,
    });
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<MailboxJobData>) {
    this.logger.log(`[Job ${job.id}] Email OTP completed email=${job.data.email}`);
  }

  @OnWorkerEvent('failed')
  async onFailed(job: Job<MailboxJobData> | undefined, error: Error): Promise<void> {
    const jobId = job?.id ?? 'unknown';
    const email = job?.data?.email ?? 'unknown';
    const attemptsMade = job?.attemptsMade ?? 'unknown';

    if (!job) {
      this.logger.error(
        `[Job ${jobId}] Email OTP failed email=${email} attemptsMade=${attemptsMade}: ${error.message}`,
        error.stack,
      );

      return;
    }

    if (job.name !== MAILBOX_JOB_TYPE.SEND_EMAIL_OTP || job.data.jobType !== MAILBOX_JOB_TYPE.SEND_EMAIL_OTP) {
      this.logger.error(
        `[Job ${jobId}] Unknown mailbox job failed job=${job.name} attemptsMade=${attemptsMade}: ${error.message}`,
        error.stack,
      );

      return;
    }

    const maxAttempts = Number(job.opts.attempts ?? 1);
    const isTerminalFailure = job.attemptsMade >= maxAttempts;

    if (!isTerminalFailure) {
      this.logger.error(
        `[Job ${jobId}] Email OTP retry failed email=${email} attemptsMade=${attemptsMade}/${maxAttempts}: ${error.message}`,
        error.stack,
      );

      return;
    }

    try {
      await this.mailboxService.refundEmailOtpQuotaAfterDeliveryFailure(job.data.email);
      this.logger.error(
        `[Job ${jobId}] Email OTP final failure email=${email} attemptsMade=${attemptsMade}/${maxAttempts}; quota refunded: ${error.message}`,
        error.stack,
      );
    } catch (refundError) {
      this.logger.error(
        `[Job ${jobId}] Email OTP final failure email=${email} attemptsMade=${attemptsMade}/${maxAttempts}; quota refund failed: ${
          refundError instanceof Error ? refundError.message : refundError
        }`,
        refundError instanceof Error ? refundError.stack : undefined,
      );
    }
  }
}
