/** sessionId is a legacy JWT field; it now equals Devices._id (no Sessions collection). */
import * as jwt from 'jsonwebtoken';
export type AccessTokenPayload = jwt.JwtPayload & {
  userId?: string;
  sessionId?: string;
  deviceId?: string;
};

export type RefreshTokenPayload = jwt.JwtPayload & {
  sessionId?: string;
};
