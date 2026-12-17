import { Device } from '@/modules/devices/schemas/device.schema';
import { BaseSchema } from '@/shared/database/base.schema';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { Types } from 'mongoose';
import { EmailOtpPurpose } from '../constants/email-otp-purpose.enum';

export type EmailOtpChallengeDocument = mongoose.HydratedDocument<EmailOtpChallenge>;

@Schema({
  versionKey: false,
  timestamps: true,
  collection: 'EmailOtpChallenges',
})
export class EmailOtpChallenge extends BaseSchema {
  @Prop({ type: String, required: true, trim: true, lowercase: true })
  email!: string;

  @Prop({ type: String, required: true })
  codeHash!: string;

  @Prop({
    type: String,
    enum: Object.values(EmailOtpPurpose),
    required: true,
  })
  purpose!: EmailOtpPurpose;

  @Prop({ type: Date, required: true })
  expiresAt!: Date;

  @Prop({ type: Number, required: true, default: 0, min: 0 })
  attemptCount!: number;

  @Prop({ type: Number, required: true, min: 1 })
  maxAttempts!: number;

  @Prop({ type: Date, default: null })
  consumedAt?: Date | null;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: Device.name,
    default: null,
  })
  deviceId?: Types.ObjectId | null;
}

export const EmailOtpChallengeSchema = SchemaFactory.createForClass(EmailOtpChallenge);

EmailOtpChallengeSchema.index({
  email: 1,
  purpose: 1,
  createdAt: -1,
});

EmailOtpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
