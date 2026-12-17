import { DEFAULT_QUEUE_RETENTION_OPTIONS } from '@/libs/queue/queue-retention.constant';
import { RedisModule } from '@/libs/redis/cache.module';
import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { MAILBOX_QUEUE } from './constant/email-otp.constant';
import { MailboxController } from './mailbox.controller';
import { MailboxService } from './mailbox.service';
import { EmailOtpQueueProcessor } from './queue/email-otp-queue.processor';
import { EmailOtpQueueProducer } from './queue/email-otp-queue.producer';

@Module({
  imports: [
    BullModule.registerQueue({
      name: MAILBOX_QUEUE,
      defaultJobOptions: DEFAULT_QUEUE_RETENTION_OPTIONS,
    }),
    RedisModule,
  ],
  controllers: [MailboxController],
  providers: [MailboxService, EmailOtpQueueProducer, EmailOtpQueueProcessor],
  exports: [MailboxService, EmailOtpQueueProducer],
})
export class MailboxModule {}
