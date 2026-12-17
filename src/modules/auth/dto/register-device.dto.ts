import { StringField, StringFieldOptional } from '@/core/decorators/field.decorators';

export class RegisterDeviceDto {
  @StringField()
  deviceId: string;

  @StringField()
  deviceType: string;

  @StringField()
  timezone: string;

  @StringFieldOptional()
  deviceName?: string;
}
