export type AccessTokenPayload = {
  userId: string;
  deviceObjectId: string;
  deviceId: string;
  jti: string;
  iat?: number;
  exp?: number;
  deviceType?: string;
  timezone?: string;
};

export type RefreshTokenPayload = {
  userId: string;
  deviceObjectId: string;
  deviceId: string;
  jti: string;
};

export type AuthResponse = {
  accessToken: string;
  refreshToken: string;
};
