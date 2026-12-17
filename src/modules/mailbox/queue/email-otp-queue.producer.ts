import { DEFAULT_QUEUE_RETENTION_OPTIONS } from '@/libs/queue/queue-retention.constant';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';
import { MAILBOX_JOB_TYPE, MAILBOX_QUEUE } from '../constant/email-otp.constant';
import { SendEmailOtpJobData } from '../constant/mailbox.type';

@Injectable()
export class EmailOtpQueueProducer {
  private readonly logger = new Logger(EmailOtpQueueProducer.name);

  constructor(
    @InjectQueue(MAILBOX_QUEUE)
    private readonly mailboxQueue: Queue,
  ) {}

  async enqueueSendEmailOtp(params: {
    email: string;
    otpCode: string;
    expiresInSeconds: number;
  }): Promise<string | number | undefined> {
    const data: SendEmailOtpJobData = {
      jobType: MAILBOX_JOB_TYPE.SEND_EMAIL_OTP,
      email: params.email,
      otpCode: params.otpCode,
      expiresInSeconds: params.expiresInSeconds,
    };

    const job = await this.mailboxQueue.add(MAILBOX_JOB_TYPE.SEND_EMAIL_OTP, data, {
      attempts: 5,
      backoff: { type: 'exponential', delay: 30_000 },
      ...DEFAULT_QUEUE_RETENTION_OPTIONS,
    });

    this.logger.log(`Email OTP queued jobId=${job.id} email=${params.email}`);

    return job.id;
  }
}
