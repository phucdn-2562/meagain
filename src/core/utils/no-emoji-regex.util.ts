export const NO_EMOJI_REGEX_SOURCE =
  '[\\u{1F000}-\\u{1FFFF}\\u{2600}-\\u{27FF}\\u{FE00}-\\u{FEFF}\\u{1F900}-\\u{1F9FF}]';

export function createNoEmojiRegex(): RegExp {
  return new RegExp(NO_EMOJI_REGEX_SOURCE, 'gu');
}

export function hasEmojiOrIcon(value: string): boolean {
  return createNoEmojiRegex().test(value);
}
