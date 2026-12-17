import { BaseSchema } from '@/shared/database/base.schema';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';

/**
 * Legacy entitlement cache.
 * Do not use this object as the authorization source after the auth migration.
 * Auth state is stored in this device document, not in a Sessions collection.
 */
@Schema({ _id: false, timestamps: false })
class IapInfo {
  @Prop({ type: Boolean, default: false })
  isPremium!: boolean;

  @Prop({ type: Boolean, default: false })
  isTrial!: boolean;

  @Prop({ type: Number, default: 0 })
  trialDays!: number;

  @Prop({ type: String, default: null })
  productId!: string | null;

  @Prop({ type: Date, default: null })
  expirationDate!: Date | null;
}

@Schema({ versionKey: false, timestamps: true, collection: 'Devices' })
export class Device extends BaseSchema {
  @Prop({ required: true, type: String })
  deviceId!: string;

  @Prop({ required: true, type: String })
  deviceName!: string;

  @Prop({ type: String, default: 'Asia/Ho_Chi_Minh' })
  timezone!: string;

  @Prop({ type: String, required: false })
  deviceType!: string;

  @Prop({ type: String, required: false })
  version?: string;

  @Prop({ type: String, required: false })
  ipAddress?: string;

  @Prop({ type: String, default: null })
  fcmToken?: string | null;

  // Auth state embedded in Devices; no Sessions collection.
  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null })
  userId?: mongoose.Types.ObjectId | null;

  @Prop({ type: mongoose.Schema.Types.ObjectId, default: null })
  authDeviceId?: mongoose.Types.ObjectId | null;

  @Prop({ type: Date, default: null })
  revokedAt?: Date | null;

  @Prop({ type: String, default: null })
  revokeReason?: string | null;

  @Prop({ type: String, default: null })
  publicKey?: string | null;

  @Prop({ type: String, default: null })
  privateKey?: string | null;

  @Prop({ type: Date, default: null })
  fcmTokenUpdatedAt?: Date | null;

  @Prop({ type: IapInfo, default: () => ({}) })
  iapInfo!: IapInfo;
}

export type DeviceDocument = mongoose.HydratedDocument<Device>;
export const DeviceSchema = SchemaFactory.createForClass(Device);

DeviceSchema.index({ deviceId: 1 }, { unique: true });
DeviceSchema.index({ fcmToken: 1 });
DeviceSchema.index({ userId: 1, revokedAt: 1 });

// Enforce single active device across concurrent login attempts.
DeviceSchema.index(
  { userId: 1 },
  {
    unique: true,
    name: 'single_active_auth_user',
    partialFilterExpression: { userId: { $type: 'objectId' }, revokedAt: null, deletedAt: null },
  },
);
