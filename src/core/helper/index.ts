import * as crypto from 'crypto';
import { DateTime } from 'luxon';
import * as process from 'process';

export const getEnvFilePath = (): string => {
  const ENV = process.env.NODE_ENV;
  if (ENV === 'development') return '.env.development';
  if (ENV === 'production') return '.env.production';

  return '.env';
};

export const generateSHA256 = (input: string, secret: string): string => {
  return crypto.createHmac('sha256', secret).update(input).digest('hex');
};

export const generateSignRequest = (config: any) => {
  const ts = Math.floor(new Date().getTime() / 1000);
  const params = config.params;
  params.timestamp = ts;
  let input = config.url;
  const secret = config.headers['x-app-key'];
  delete config.headers['x-app-key'];

  const paramKeysFt = Object.keys(params).filter((key: string) => key !== 'sign' && key !== 'access_token');
  paramKeysFt.sort();

  paramKeysFt.forEach((key: string) => {
    input += key + params[`${key}`];
  });

  if (config.headers['Content-Type'] !== 'multipart/form-data' && config.data) {
    if (typeof config.data === 'string') {
      input += config.data;
    } else {
      input += JSON.stringify(config.data);
    }
  }

  input = secret + input + secret;

  config.params.sign = generateSHA256(input, secret);

  return config;
};

export const getLastMonthRangeDate = () => {
  return {
    from_date: DateTime.now()
      .minus({ months: 1 })
      .set({
        day: 1,
        hour: 0,
        minute: 0,
        second: 0,
        millisecond: 0,
      })
      .toLocaleString({ month: '2-digit', day: '2-digit', year: 'numeric' }),
    to_date: DateTime.now().minus({ months: 1 }).endOf('month').toLocaleString({
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
    }),
  };
};

export const convertCamelToSnake = (data: any): any => {
  if (Array.isArray(data)) {
    return data.map((item) => convertCamelToSnake(item));
  } else if (data instanceof Date) {
    return data;
  } else if (data !== null && typeof data === 'object') {
    const newObj = {};
    Object.keys(data).forEach((key) => {
      const snakeKey = camelToSnake(key);
      newObj[snakeKey] = convertCamelToSnake(data[key]);
    });

    return newObj;
  }

  return data;
};

export const camelToSnake = (key: string): string => {
  return key.replace(/([A-Z])/g, '_$1').toLowerCase();
};

export const renameKeys = (obj: object, keyMapping: { [key: string]: string }) => {
  if (Array.isArray(obj)) {
    return obj.map((item) => renameKeys(item, keyMapping));
  }

  return obj
    ? Object.keys(obj).reduce((acc, key) => {
        const newKey = keyMapping[key] || key;
        acc[newKey] = obj[key];

        return acc;
      }, {})
    : null;
};

export const generateDateRangesByMonth = (n: number = 12): { startDate: Date; endDate: Date }[] => {
  const result: { startDate: Date; endDate: Date }[] = [];
  const now = new Date();

  for (let i = 0; i < n; i++) {
    const startDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const endDate = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
    result.push({ startDate, endDate });
  }

  return result;
};

export const generateMonthByRangDate = (payload: { from_date: string; to_date: string }) => {
  const result: string[] = [];
  const pivotDate = new Date(payload.from_date);

  while (pivotDate.getTime() < new Date(payload.to_date).getTime()) {
    result.push(pivotDate.toISOString().slice(0, 7));
    pivotDate.setMonth(pivotDate.getMonth() + 1);
  }

  return result;
};

export const createFilename = (prefix: string) => {
  const date = new Date();

  return `${prefix}_${date.toISOString().slice(0, 10)}_${date.getTime()}`;
};

export const mergeParams = (target: Record<string, any>, sources?: Record<string, any>, whitelist?: string[]) => {
  if (!sources) return;

  const keysToMerge = whitelist ?? Object.keys(sources);

  for (const path of keysToMerge) {
    const keys = path.split('.');
    const value = getNestedValue(sources, keys);
    if (value !== undefined && value !== null) {
      setNestedValue(target, keys, value);
    }
  }
};

const getNestedValue = (obj: any, keys: string[]): any => {
  return keys.reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj);
};

const setNestedValue = (obj: any, keys: string[], value: any): void => {
  let current = obj;
  keys.forEach((key, index) => {
    if (index === keys.length - 1) {
      current[key] = value;
    } else {
      if (!current[key] || typeof current[key] !== 'object') {
        current[key] = {};
      }

      current = current[key];
    }
  });
};

export const arrayChunk = <T>(arr: T[], size: number): T[][] => {
  return Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, (i + 1) * size));
};

export const encrypt = (
  text: string,
  ENCRYPTION_KEY: string,
  IV_LENGTH: number = 16,
  ALGORITHM: string = 'aes-256-cbc',
): string => {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY, 'hex'), iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  return iv.toString('hex') + ':' + encrypted;
};

export const decrypt = (text: string, ENCRYPTION_KEY: string, ALGORITHM: string = 'aes-256-cbc'): string => {
  try {
    const parts = text.split(':');
    if (parts.length !== 2) {
      throw new Error('Invalid encrypted format.');
    }

    const iv = Buffer.from(parts.shift() as string, 'hex');
    const encryptedText = parts.join(':');

    const decipher = crypto.createDecipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY, 'hex'), iv);

    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch {
    throw new Error('Decryption failed.');
  }
};

export const formatStorageUrl = (path?: string | null, configuredPublicBaseUrl?: string): string => {
  if (!path) return '';
  const baseUrl = (configuredPublicBaseUrl ?? process.env.R2_PUBLIC_BASE_URL ?? 'http://localhost:8009').replace(
    /\/$/,
    '',
  );

  // External absolute URLs must not be modified. Managed R2 URLs are
  // normalized below so every object-key segment is safely URL-encoded.
  if (/^https?:\/\//i.test(path) && !path.startsWith(`${baseUrl}/`)) {
    return path;
  }

  let storagePath = path;
  if (/^https?:\/\//i.test(storagePath)) {
    try {
      storagePath = new URL(storagePath).pathname;
    } catch {
      return path;
    }
  }

  storagePath = storagePath.replace(/^\/+/, '');

  // Compatibility for objects uploaded before image extensions were
  // sanitized. Their TikTok x-signature was decoded before being saved in DB,
  // while the real R2 key still contains the literal %2f/%3d sequences.
  storagePath = storagePath.replace(
    /([&?]x-signature=)(.+)$/i,
    (_, prefix: string, signature: string) => `${prefix}${signature.replace(/\//g, '%2f').replace(/=/g, '%3d')}`,
  );

  const encodedPath = storagePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

  return `${baseUrl}/${encodedPath}`;
};
