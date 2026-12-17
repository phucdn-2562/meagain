import { BooleanFieldOptional, StringFieldOptional } from '@/core/decorators/field.decorators';
import { Transform as TransformDecorator } from 'class-transformer';

export class UpdateUserProfileDto {
  @StringFieldOptional({ minLength: 3, maxLength: 25 })
  @TransformDecorator(({ value }) => (typeof value === 'string' ? value.trim() : value))
  displayName?: string;

  @StringFieldOptional({
    description: 'Permanent avatar URL. Ignored when tempKey is provided.',
    maxLength: 1000,
  })
  avatarUrl?: string;

  @StringFieldOptional({
    description: 'Temporary storage key for the new avatar to be confirmed.',
    maxLength: 1000,
  })
  tempKey?: string;

  @BooleanFieldOptional({
    description: 'Set true to remove the current avatar.',
  })
  removeAvatar?: boolean;
}
