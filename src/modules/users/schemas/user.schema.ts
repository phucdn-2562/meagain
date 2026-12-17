import { Device } from '@/modules/devices/schemas/device.schema';
import { BaseSchema } from '@/shared/database/base.schema';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { AuthProviderType } from '../constant/user.constant';

@Schema({ _id: false })
export class AuthProvider {
  @Prop({
    type: String,
    enum: Object.values(AuthProviderType),
    required: true,
  })
  providerName!: AuthProviderType;

  /** Google sub, Apple sub, or normalized email for EMAIL. */
  @Prop({ type: String, required: true })
  providerId!: string;

  @Prop({ type: String, default: null, trim: true, lowercase: true })
  email?: string | null;

  @Prop({ type: Date, required: true, default: Date.now })
  linkedAt!: Date;
}

@Schema({ versionKey: false, timestamps: true, collection: 'Users' })
export class User extends BaseSchema {
  @Prop({
    type: [{ type: mongoose.Schema.Types.ObjectId, ref: Device.name }],
    default: [],
  })
  deviceIds!: mongoose.Types.ObjectId[];

  @Prop({ type: [AuthProvider], default: [] })
  authProviders!: AuthProvider[];

  @Prop({
    type: String,
    required: false,
    trim: true,
    lowercase: true,
  })
  primaryEmail?: string;

  @Prop({ type: Date, default: null })
  firstAccountSyncedAt?: Date | null;

  @Prop({ type: String, required: false })
  displayName?: string;

  @Prop({ type: String, required: false })
  avatarUrl?: string;

  @Prop({ type: Number, default: 0 })
  authSessionVersion!: number;
}

export type UserDocument = mongoose.HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);

UserSchema.index(
  { primaryEmail: 1 },
  {
    unique: true,
    name: 'unique_active_primary_email',
    partialFilterExpression: {
      deletedAt: null,
      primaryEmail: { $exists: true, $type: 'string' },
    },
  },
);

UserSchema.index(
  { 'authProviders.providerName': 1, 'authProviders.providerId': 1 },
  {
    unique: true,
    partialFilterExpression: {
      deletedAt: null,
      'authProviders.0': { $exists: true },
    },
  },
);
