import { StringField } from '@/core/decorators/field.decorators';

export class UpdateFcmTokenDto {
  @StringField({
    minLength: 1,
    maxLength: 4096,
    description: 'FCM registration token of the current app installation',
  })
  token!: string;
}
