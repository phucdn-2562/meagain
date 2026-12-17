import { StringField, StringFieldOptional } from '@/core/decorators/field.decorators';

export class AppleLoginDto {
  /** JWT identityToken returned by AuthenticationServices. */
  @StringField()
  identityToken!: string;

  /** Raw nonce obtained from POST /auth/apple/nonce. */
  @StringField({ minLength: 20, maxLength: 256 })
  rawNonce!: string;

  /** Apple normally returns names only on the first authorization. */
  @StringFieldOptional({ maxLength: 100 })
  givenName?: string;

  @StringFieldOptional({ maxLength: 100 })
  familyName?: string;
}
