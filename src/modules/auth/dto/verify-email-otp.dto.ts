import { IsUtf8ByteLength } from '@/core/decorators/validators/is-utf8-byte-length';
import { EMAIL_OTP_INVALID_MESSAGE, EMAIL_OTP_LENGTH } from '@/modules/mailbox/constant/email-otp.constant';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Matches } from 'class-validator';
import { normalizeEmailForOtp } from './send-email-otp.dto';

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const ASCII_REGEX = /^[\x00-\x7F]+$/;
const SINGLE_AT_REGEX = /^[^@]+@[^@]+$/;
const EMAIL_MAX_BYTES = 64;
const OTP_CODE_REGEX = new RegExp(`^\\d{${EMAIL_OTP_LENGTH}}$`);

export class VerifyEmailOtpDto {
  @ApiProperty({
    example: 'hotnguyen@gmail.com',
    maxLength: 64,
  })
  @Transform(({ value }) => normalizeEmailForOtp(value), { toClassOnly: true })
  @IsString({ message: EMAIL_OTP_INVALID_MESSAGE })
  @IsUtf8ByteLength(1, EMAIL_MAX_BYTES, {
    message: `Email must be between 1 and ${EMAIL_MAX_BYTES} bytes`,
  })
  @Matches(ASCII_REGEX, { message: EMAIL_OTP_INVALID_MESSAGE })
  @Matches(SINGLE_AT_REGEX, { message: EMAIL_OTP_INVALID_MESSAGE })
  @Matches(EMAIL_REGEX, { message: EMAIL_OTP_INVALID_MESSAGE })
  email: string;

  @ApiProperty({
    example: '1234',
    minLength: EMAIL_OTP_LENGTH,
    maxLength: EMAIL_OTP_LENGTH,
  })
  @IsString({ message: 'Please enter a valid code' })
  @Matches(OTP_CODE_REGEX, { message: 'Please enter a valid code' })
  code: string;
}
