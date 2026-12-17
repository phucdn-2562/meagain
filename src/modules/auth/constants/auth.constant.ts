export const ACCESS_TOKEN_BLACKLIST_PREFIX = 'auth:blacklist:access';
export const LOGOUT_ALL_DEVICES_PREFIX = 'auth:logout-all:user';

export const getAccessTokenBlacklistKey = (jti: string): string => `${ACCESS_TOKEN_BLACKLIST_PREFIX}:${jti}`;

export const getLogoutAllDevicesKey = (userId: string): string => `${LOGOUT_ALL_DEVICES_PREFIX}:${userId}`;
