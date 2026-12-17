import { Prop, Schema } from '@nestjs/mongoose';

@Schema({
  timestamps: true,
  versionKey: false,
})
export abstract class BaseSchema {
  @Prop({ type: Date, default: null, index: true })
  deletedAt: Date | null;
}
