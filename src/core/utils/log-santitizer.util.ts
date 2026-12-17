const SENSITIVE_FIELD_PATTERNS = [
  // Authentication & Authorization
  /password/i,
  /passwd/i,
  /pwd/i,
  /secret/i,
  /token/i,
  /apikey/i,
  /api[_-]?key/i,
  /access[_-]?token/i,
  /refresh[_-]?token/i,
  /auth/i,
  /authorization/i,
  /session/i,
  /sessionid/i,
  /jwt/i,
  /bearer/i,
  /credential/i,

  // Personal Identifiable Information (PII)
  /email/i,
  /ssn/i,
  /social[_-]?security/i,
  /phone/i,
  /mobile/i,
  /address/i,
  /passport/i,
  /license/i,
  /dob/i,
  /birthdate/i,
  /birth[_-]?date/i,

  // Financial
  /credit[_-]?card/i,
  /card[_-]?number/i,
  /cvv/i,
  /cvc/i,
  /card[_-]?holder/i,
  /account[_-]?number/i,
  /routing[_-]?number/i,
  /iban/i,
  /swift/i,
  /pin/i,

  // Security
  /otp/i,
  /2fa/i,
  /mfa/i,
  /verification[_-]?code/i,
  /reset[_-]?code/i,
  /private[_-]?key/i,
  /encryption[_-]?key/i,
  /salt/i,
  /hash/i,
];

const SENSITIVE_HEADER_KEYS = new Set([
  'authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'x-access-token',
  'x-refresh-token',
  'x-auth-token',
  'proxy-authorization',
  'x-auth',
  'x-token',
  'x-session',
]);

const HEADER_WHITELIST = new Set([
  'host',
  'x-request-id',
  'x-forwarded-for',
  'x-real-ip',
  'user-agent',
  'content-type',
  'content-length',
  'accept',
  'origin',
  'referer',
  'x-device-id',
]);

/**
 * Check if a field name matches sensitive patterns
 */
function isSensitiveField(fieldName: string): boolean {
  return SENSITIVE_FIELD_PATTERNS.some((pattern) => pattern.test(fieldName));
}

/**
 * Truncate long strings to prevent log bloat
 */
function truncateString(value: any, maxLength = 500): any {
  if (value === null || value === undefined) return value;

  if (typeof value === 'boolean' || typeof value === 'number') return value;

  const str = String(value);

  if (str.length <= maxLength) return str;

  return str.substring(0, maxLength) + `...[+${str.length - maxLength}]`;
}

export function sanitizeObject(obj: any, maxDepth = 3, currentDepth = 0, seen = new WeakSet()): any {
  if (obj === null || obj === undefined) return obj;

  // Prevent deep recursion
  if (currentDepth >= maxDepth) {
    return typeof obj === 'object' ? '[max depth reached]' : truncateString(obj, 100);
  }

  // Handle primitives
  if (typeof obj !== 'object') {
    return truncateString(obj, 500);
  }

  // Detect circular references
  if (seen.has(obj)) {
    return '[circular reference]';
  }

  seen.add(obj);

  // Handle Date objects
  if (obj instanceof Date) {
    return obj.toISOString();
  }

  // Handle arrays
  if (Array.isArray(obj)) {
    return summarizeArray(obj, maxDepth, currentDepth, seen);
  }

  // Handle objects
  const sanitized: Record<string, any> = {};
  const keys = Object.keys(obj);
  const maxKeys = 30; // Reduced limit for production

  for (let i = 0; i < Math.min(keys.length, maxKeys); i++) {
    const key = keys[i];
    const value = obj[key];

    // Redact sensitive fields
    if (isSensitiveField(key)) {
      sanitized[key] = '**REDACTED**';
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeObject(value, maxDepth, currentDepth + 1, seen);
    } else {
      sanitized[key] = truncateString(value, 500);
    }
  }

  if (keys.length > maxKeys) {
    sanitized['_truncated'] = `${keys.length - maxKeys} more keys omitted`;
  }

  return sanitized;
}

/**
 * Sanitize HTTP headers using whitelist approach (production-grade)
 * Only logs headers that are safe and useful for operations
 */
export function sanitizeHeaders(headers: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!headers) return undefined;

  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(headers)) {
    const lowerKey = key.toLowerCase();

    if (HEADER_WHITELIST.has(lowerKey)) {
      sanitized[key] = value;
    } else if (SENSITIVE_HEADER_KEYS.has(lowerKey)) {
      continue;
    }
  }

  return sanitized;
}

/**
 * Sanitize request body with comprehensive redaction
 */
export function sanitizeBody(body: unknown, maxDepth = 3): unknown {
  if (!body || typeof body !== 'object') return body;

  return sanitizeObject(body, maxDepth);
}

/**
 * Summarize array to prevent logging thousands of items
 */
function summarizeArray(arr: any[], maxDepth = 3, currentDepth = 0, seen = new WeakSet()): any {
  const maxItems = 3; // Reduced for production

  if (arr.length === 0) {
    return [];
  }

  if (arr.length <= maxItems) {
    return arr.map((item) =>
      typeof item === 'object' && item !== null
        ? sanitizeObject(item, maxDepth, currentDepth + 1, seen)
        : truncateString(item, 200),
    );
  }

  return {
    _arrayLength: arr.length,
    _sample: arr
      .slice(0, maxItems)
      .map((item) =>
        typeof item === 'object' && item !== null
          ? sanitizeObject(item, maxDepth, currentDepth + 1, seen)
          : truncateString(item, 200),
      ),
  };
}

/**
 * Create response summary (for API responses)
 * Production-stable: predictable structure, controlled depth
 */
export function createResponseSummary(responseBody: any): any {
  if (!responseBody) return null;

  // Handle primitives
  if (typeof responseBody !== 'object') {
    return truncateString(responseBody, 200);
  }

  if ('data' in responseBody || 'statusCode' in responseBody) {
    const summary: any = {
      status: responseBody.status,
      statusCode: responseBody.statusCode,
    };

    if (responseBody.metaData) {
      summary.metaData = responseBody.metaData;
    } else if (responseBody.meta) {
      summary.meta = responseBody.meta;
    }

    const data = responseBody.data;
    if (Array.isArray(data)) {
      summary.data = {
        _type: 'array',
        _count: data.length,
        _sample: data.length > 0 ? truncateString(JSON.stringify(data[0]), 100) : null,
      };
    } else if (data && typeof data === 'object') {
      const keys = Object.keys(data);
      summary.data = {
        _type: 'object',
        _keys: keys.slice(0, 10),
        ...(keys.length > 10 ? { _moreKeys: keys.length - 10 } : {}),
      };
    } else {
      summary.data = truncateString(data, 100);
    }

    return summary;
  }

  const keys = Object.keys(responseBody);

  return {
    _type: 'object',
    _keys: keys.slice(0, 10),
    _keyCount: keys.length,
  };
}

/**
 * Truncate error stack trace
 */
export function truncateStack(stack: string | undefined, maxLines = 10): string | undefined {
  if (!stack) return undefined;

  const lines = stack.split('\n');
  if (lines.length <= maxLines) return stack;

  return lines.slice(0, maxLines).join('\n') + `\n... [${lines.length - maxLines} more lines truncated]`;
}

/**
 * Mask user ID for privacy (optional: use if needed)
 * Example: "user_12345" -> "user_***45"
 */
export function maskUserId(userId: string | undefined): string {
  if (!userId || userId === 'anonymous') return 'anonymous';

  if (userId.length <= 6) return '***';

  return userId.substring(0, 3) + '***' + userId.substring(userId.length - 2);
}
