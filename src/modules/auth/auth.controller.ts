import { ApiSignedAuth } from '@/core/decorators/api-sign-auth.decorator';
import { CurrentDevice } from '@/core/decorators/current-device.decorator';
import type { CurrentUserPayload } from '@/core/decorators/current-user.decorator';
import { CurrentUser } from '@/core/decorators/current-user.decorator';
import { Public } from '@/core/decorators/public.decorator';
import { JwtRefreshGuard } from '@/core/guards/jwt-refresh.guard';
import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { AppleLoginDto } from './dto/apple-login.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDeviceDto } from './dto/register-device.dto';
import { SendEmailOtpDto } from './dto/send-email-otp.dto';
import { VerifyEmailOtpDto } from './dto/verify-email-otp.dto';
import { AppleAuthService } from './services/apple-auth.service';
import { AppleNonceService } from './services/apple-nonce.service';
import { EmailAuthService } from './services/email-auth.service';
import { GoogleAuthService } from './services/google-auth.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly appleAuthService: AppleAuthService,
    private readonly appleNonceService: AppleNonceService,
    private readonly emailAuthService: EmailAuthService,
    private readonly googleAuthService: GoogleAuthService,
  ) {}

  @Post('register-device')
  @HttpCode(HttpStatus.OK)
  @Public()
  async registerDevice(@Body() dto: RegisterDeviceDto) {
    return this.authService.registerDevice(dto);
  }

  @Post('apple/nonce')
  @ApiSignedAuth({
    summary: 'Create Sign in with Apple nonce',
    description:
      'Returns a one-time raw nonce. The iOS client hashes it with SHA-256 and assigns the hash to ASAuthorizationAppleIDRequest.nonce.',
  })
  async createAppleNonce(@CurrentUser('sessionId') sessionId: string) {
    return this.appleNonceService.issue(sessionId);
  }

  @Post('apple/login')
  @ApiSignedAuth({
    summary: 'Login with Apple ID',
    description:
      'Verifies the Apple identity token, keeps only the latest authenticated device, and promotes the current anonymous user in place on first account creation.',
  })
  @ApiBody({ type: AppleLoginDto })
  async loginWithApple(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentDevice('_id') currentDeviceId: string,
    @Body() dto: AppleLoginDto,
  ) {
    return this.appleAuthService.login({
      dto,
      currentSessionId: currentUser.sessionId,
      currentUserId: currentUser.userId,
      currentDeviceId: currentDeviceId.toString(),
    });
  }

  @Post('google/login')
  @ApiSignedAuth({
    summary: 'Login with Google',
    description:
      'Verifies the Google ID token, keeps only the latest authenticated device, and promotes the current anonymous user in place on first account creation.',
  })
  @ApiBody({ type: GoogleLoginDto })
  async loginWithGoogle(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentDevice('_id') currentDeviceId: string,
    @Body() dto: GoogleLoginDto,
  ) {
    return this.googleAuthService.login({
      dto,
      currentSessionId: currentUser.sessionId,
      currentUserId: currentUser.userId,
      currentDeviceId: currentDeviceId.toString(),
    });
  }

  @Post('email/otp/send')
  @ApiSignedAuth({
    summary: 'Send email OTP',
    description: 'Sends a one-time password (OTP) to the specified email address for verification.',
    isPublic: true,
  })
  @ApiBody({ type: SendEmailOtpDto })
  async sendEmailOtp(@Body() dto: SendEmailOtpDto) {
    return this.emailAuthService.sendEmailOtp(dto);
  }

  @Post('email/otp/verify')
  @ApiSignedAuth({
    summary: 'Verify email OTP',
    description: 'Verifies the email OTP and signs the current guest session in with the resolved email account.',
  })
  @ApiBody({ type: VerifyEmailOtpDto })
  async verifyEmailOtp(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentDevice('_id') currentDeviceId: string,
    @Body() dto: VerifyEmailOtpDto,
  ) {
    return this.emailAuthService.verifyEmailOtp({
      dto,
      currentSessionId: currentUser.sessionId,
      currentUserId: currentUser.userId,
      currentDeviceId: currentDeviceId.toString(),
    });
  }

  @Post('logout')
  @ApiSignedAuth({
    summary: 'Logout',
    description: 'Returns the current device to its permanent anonymous user and rotates tokens.',
  })
  @HttpCode(HttpStatus.OK)
  async logout(@CurrentUser('sessionId') sessionId: string) {
    return this.authService.logout(sessionId);
  }

  @Post('refresh-token')
  @ApiSignedAuth({
    summary: 'Refresh token',
    isPublic: true,
  })
  @UseGuards(JwtRefreshGuard)
  @ApiBody({ type: RefreshTokenDto })
  @ApiBearerAuth()
  async refreshToken(@CurrentUser('sessionId') sessionId: string) {
    return this.authService.refreshToken(sessionId);
  }
}
