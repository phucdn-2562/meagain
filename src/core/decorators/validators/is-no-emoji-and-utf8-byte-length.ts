import { registerDecorator, type ValidationArguments, type ValidationOptions } from 'class-validator';
import { hasEmojiOrIcon } from '@/core/utils/no-emoji-regex.util';

export function IsNoEmojiAndUtf8ByteLength(
  min: number,
  max: number,
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (object, propertyName) => {
    registerDecorator({
      name: 'isNoEmojiAndUtf8ByteLength',
      target: object.constructor,
      propertyName: propertyName as string,
      constraints: [min, max],
      options: validationOptions,
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          if (typeof value !== 'string') return false;

          const [minLength, maxLength] = args.constraints as [number, number];
          const byteLength = Buffer.byteLength(value, 'utf8');
          const hasInvalidLength = byteLength < minLength || byteLength > maxLength;
          const containsEmojiOrIcon = hasEmojiOrIcon(value);

          return !(hasInvalidLength && containsEmojiOrIcon);
        },
        defaultMessage(args: ValidationArguments) {
          const [minLength, maxLength] = args.constraints as [number, number];

          return `${args.property} must be ${minLength}-${maxLength} characters long and cannot contain emojis or special icons.`;
        },
      },
    });
  };
}
