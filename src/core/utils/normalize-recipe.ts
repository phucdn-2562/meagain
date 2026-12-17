// utils/normalize-recipe-name.ts

import { createNoEmojiRegex } from './no-emoji-regex.util';
import { trimToUtf8ByteLength } from './utf8-byte-length.util';

const RECIPE_NAME_MAX_BYTES = 100;

function titleCaseUnicode(value: string): string {
  return value.toLocaleLowerCase('vi-VN').replace(/(^|\s)(\p{L})/gu, (_, prefix: string, char: string) => {
    return prefix + char.toLocaleUpperCase('vi-VN');
  });
}

export function normalizeRecipeName(raw: string | null | undefined): string | null {
  if (raw == null) return null;

  let name = raw;

  // 1. Decode HTML entities
  name = name
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&[a-zA-Z]+;/g, '');

  // 2. Strip HTML tags
  name = name.replace(/<[^>]*>/g, '');

  // 3. Remove emoji characters
  name = name.replace(createNoEmojiRegex(), '');

  // 4. Trim & collapse multiple spaces
  name = name.trim().replace(/\s+/g, ' ');

  // 5. Remove trailing punctuation clusters (e.g. "Best Cookies!!!")
  name = name.replace(/[!?.,;:…\-–—]+$/, '').trim();

  // 6. Capitalize first letter of every word
  name = titleCaseUnicode(name);

  // 7. Truncate to 100 UTF-8 bytes at word boundary
  if (Buffer.byteLength(name, 'utf8') > RECIPE_NAME_MAX_BYTES) {
    const byteSafeName = trimToUtf8ByteLength(name, RECIPE_NAME_MAX_BYTES);
    const wordBoundaryName = byteSafeName.replace(/\s+\S*$/, '').trim();

    name = wordBoundaryName || byteSafeName;
  }

  return name.length > 0 ? name : null;
}
