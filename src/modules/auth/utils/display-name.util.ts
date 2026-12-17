import { randomInt } from 'node:crypto';

const DISPLAY_NAME_MIN_LENGTH = 3;
const DISPLAY_NAME_MAX_LENGTH = 25;
const GENERATED_DISPLAY_NAME_PREFIX = 'user';

export function normalizeProviderDisplayName(value?: string | null): string | undefined {
  const normalizedValue = value
    ?.replace(/[^A-Za-z0-9 ]+/g, '')
    .replace(/ +/g, ' ')
    .trim();

  if (!normalizedValue) {
    return undefined;
  }

  const truncatedValue = normalizedValue.slice(0, DISPLAY_NAME_MAX_LENGTH);

  return truncatedValue.length >= DISPLAY_NAME_MIN_LENGTH ? truncatedValue : undefined;
}

/**
 * Sinh displayName khi provider không trả username/name.
 *
 * Quy tắc:
 * - Lấy phần trước ký tự @.
 * - Chỉ giữ A-Z, a-z, 0-9 và space.
 * - Collapse nhiều space thành một space và trim hai đầu.
 * - Giới hạn tối đa 25 ký tự.
 * - Nếu sau normalize ngắn hơn 3 ký tự, dùng "user" + 2-4 chữ số.
 */
export function generateDisplayNameFromEmail(email?: string | null): string | undefined {
  const normalizedEmail = email?.trim().toLowerCase();

  if (!normalizedEmail) {
    return undefined;
  }

  const localPart = normalizedEmail.split('@', 1)[0];
  const normalizedLocalPart = normalizeProviderDisplayName(localPart);

  return normalizedLocalPart ?? generateFallbackDisplayName();
}

function generateFallbackDisplayName(): string {
  const digitCount = randomInt(2, 5);
  const min = 10 ** (digitCount - 1);
  const max = 10 ** digitCount;
  const suffix = randomInt(min, max);

  return `${GENERATED_DISPLAY_NAME_PREFIX}${suffix}`.slice(0, DISPLAY_NAME_MAX_LENGTH);
}
