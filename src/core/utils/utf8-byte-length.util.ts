export function trimToUtf8ByteLength(value: unknown, maxBytes: number): string {
  if (maxBytes < 0) {
    throw new Error('maxBytes must be greater than or equal to 0');
  }

  const trimmedValue = String(value ?? '').trim();

  if (Buffer.byteLength(trimmedValue, 'utf8') <= maxBytes) {
    return trimmedValue;
  }

  let result = '';

  for (const char of trimmedValue) {
    const nextValue = result + char;

    if (Buffer.byteLength(nextValue, 'utf8') > maxBytes) {
      break;
    }

    result = nextValue;
  }

  return result.trim();
}

export function trimListToUtf8ByteLength(values: unknown, maxBytes: number): string[] {
  if (!Array.isArray(values)) {
    return [];
  }

  return values.map((value) => trimToUtf8ByteLength(value, maxBytes)).filter((value) => value.length > 0);
}
