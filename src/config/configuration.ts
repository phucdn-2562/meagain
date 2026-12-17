import { Environment } from '@/core/constants/app.constant';
import * as process from 'process';
import { DEFAULT_REDIS_PREFIX, validateRedisPrefix } from '@/libs/redis/utils/redis-key.util';

export default () => ({
  app: {
    nodeEnv: process.env.NODE_ENV || Environment.DEVELOPMENT,
    name: process.env.APP_NAME,
    url: process.env.APP_URL,
    remoteUrl: process.env.APP_REMOTE_URL || null,
    port: parseInt(process.env.APP_PORT as string, 10) || 3000,
    debug: process.env.APP_DEBUG === 'true',
    apiPrefix: process.env.API_PREFIX || 'api',
    corsOrigin: process.env.APP_CORS_ORIGIN || '*',
    timeZone: process.env.TZ,
  },
  database: {
    scheme: process.env.DATABASE_SCHEME || 'mongodb',
    host: process.env.DATABASE_HOST || 'localhost',
    username: process.env.DATABASE_USER_NAME,
    password: process.env.DATABASE_USER_PASSWORD,
    port: parseInt(process.env.DATABASE_PORT as string, 10) || 27017,
    databaseName: process.env.DATABASE_NAME,
    options: process.env.DATABASE_OPTIONS,
    mongoUri: process.env.MONGODB_URI,
  },
  redis: {
    prefix: validateRedisPrefix(process.env.REDIS_PREFIX || DEFAULT_REDIS_PREFIX),
    host: process.env.REDIS_HOST,
    port: parseInt(process.env.REDIS_PORT as string, 10) ?? 6379,
    password: process.env.REDIS_PASSWORD,
  },
  apple: {
    clientIds: (process.env.APPLE_CLIENT_IDS || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
    issuer: process.env.APPLE_ISSUER || 'https://appleid.apple.com',
    jwksUrl: process.env.APPLE_JWKS_URL || 'https://appleid.apple.com/auth/keys',
  },
  google: {
    clientIds: (process.env.GOOGLE_CLIENT_IDS || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
  },
  mailbox: {
    smtp: {
      host: process.env.MAIL_HOST,
      port: parseInt(process.env.MAIL_PORT as string, 10) || 587,
      secure: process.env.MAIL_SECURE === 'true',
      requireTLS: process.env.MAIL_REQUIRE_TLS === 'true',
      ignoreTLS: process.env.MAIL_IGNORE_TLS === 'true',
      user: process.env.MAIL_USER,
      password: process.env.MAIL_PASSWORD,
      fromEmail: process.env.MAIL_FROM_EMAIL || process.env.MAIL_DEFAULT_EMAIL,
      fromName: process.env.MAIL_FROM_NAME || process.env.MAIL_DEFAULT_NAME || 'MeAgain',
      testingStoreIos: process.env.MAIL_TESTING_STORE_IOS,
      testingStoreIosOtp: process.env.MAIL_TESTING_STORE_IOS_OTP,
    },
    app: {
      name: process.env.APP_NAME || 'MeAgain',
      supportEmail: process.env.APP_SUPPORT_EMAIL,
      termsUrl: process.env.APP_TERMS_URL,
      privacyUrl: process.env.APP_PRIVACY_URL,
    },
  },
  proxy: {
    url: process.env.PROXY_URL || '',
  },
  r2: {
    accountId: process.env.R2_ACCOUNT_ID,
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    bucketName: process.env.R2_BUCKET_NAME || 'meagain-bucket',
    publicBaseUrl: process.env.R2_PUBLIC_BASE_URL,
    presignedUrlExpiresIn: parseInt(process.env.R2_PRESIGNED_URL_EXPIRES_IN as string, 10) || 3600,
  },
});
