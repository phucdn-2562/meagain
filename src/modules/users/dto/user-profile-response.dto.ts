import { StringField, StringFieldOptional } from '@/core/decorators/field.decorators';

export class UserProfileResponseDto {
  @StringField()
  userId!: string;

  @StringFieldOptional({ nullable: true })
  displayName!: string | null;

  @StringFieldOptional({ nullable: true })
  email!: string | null;

  @StringFieldOptional({ nullable: true })
  avatarUrl!: string | null;
}
