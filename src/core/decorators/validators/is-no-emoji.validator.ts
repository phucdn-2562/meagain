import { registerDecorator, type ValidationOptions } from 'class-validator';
import { hasEmojiOrIcon } from '@/core/utils/no-emoji-regex.util';

/**
 * Validator to check if string contains no emojis/icons
 * Allows: letters, numbers, special characters (@#$%^&*(),.?":{}|<>-_+=!~`\/ etc)
 * Denies: emoji, icons, and other special Unicode characters
 */
export function IsNoEmoji(validationOptions?: ValidationOptions): PropertyDecorator {
  return (object, propertyName) => {
    registerDecorator({
      propertyName: propertyName as string,
      name: 'isNoEmoji',
      target: object.constructor,
      constraints: [],
      options: validationOptions,
      validator: {
        validate(value: string) {
          if (!value || typeof value !== 'string') return true;

          return !hasEmojiOrIcon(value);
        },
        defaultMessage() {
          return `$property cannot contain emojis or icons. Only text and basic special characters are allowed.`;
        },
      },
    });
  };
}
