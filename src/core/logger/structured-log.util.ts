import { Logger } from '@nestjs/common';

type StructuredLogLevel = 'log' | 'warn' | 'error';
type StructuredLogValue = string | number | boolean | null | undefined;

/** Log one JSON event using only explicitly selected, non-sensitive fields. */
export function logStructured(
  logger: Logger,
  level: StructuredLogLevel,
  event: string,
  fields: Record<string, StructuredLogValue> = {},
): void {
  logger[level](JSON.stringify({ ...fields, event }));
}
