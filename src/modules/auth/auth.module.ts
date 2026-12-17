import { JwtAccessGuard } from '@/core/guards/jwt-access.guard';
import { JwtRefreshGuard } from '@/core/guards/jwt-refresh.guard';
import { RedisModule } from '@/libs/redis/cache.module';
import { Device, DeviceSchema } from '@/modules/devices/schemas/device.schema';
import {
  EmailOtpChallenge,
  EmailOtpChallengeSchema,
} from '@/modules/email-otp-challenges/schemas/email-otp-challenge.schema';
import { User, UserSchema } from '@/modules/users/schemas/user.schema';
import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DeviceModule } from '../devices/device.module';
import { MailboxModule } from '../mailbox/mailbox.module';
import { UserModule } from '../users/user.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AppleAuthService } from './services/apple-auth.service';
import { AppleIdentityTokenService } from './services/apple-identity-token.service';
import { AppleNonceService } from './services/apple-nonce.service';
import { AuthTokenIssuerService } from './services/auth-token-issuer.service';
import { EmailAuthService } from './services/email-auth.service';
import { GoogleAuthService } from './services/google-auth.service';
import { GoogleIdentityTokenService } from './services/google-identity-token.service';
import { ProviderAccountLinkerService } from './services/provider-account-linker.service';

@Module({
  imports: [
    HttpModule,
    MongooseModule.forFeature([
      { name: EmailOtpChallenge.name, schema: EmailOtpChallengeSchema },
      { name: User.name, schema: UserSchema },
      { name: Device.name, schema: DeviceSchema },
    ]),
    DeviceModule,
    UserModule,
    MailboxModule,
    RedisModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AppleAuthService,
    AppleIdentityTokenService,
    AppleNonceService,
    EmailAuthService,
    GoogleAuthService,
    GoogleIdentityTokenService,
    ProviderAccountLinkerService,
    AuthTokenIssuerService,
    JwtAccessGuard,
    JwtRefreshGuard,
  ],
  exports: [AuthService, JwtAccessGuard, JwtRefreshGuard],
})
export class AuthModule {}
