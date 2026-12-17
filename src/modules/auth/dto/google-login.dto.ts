import { StringField, StringFieldOptional } from '@/core/decorators/field.decorators';

export class GoogleLoginDto {
  /** Google ID token returned by Google Sign-In / Google Identity Services. */
  @StringField()
  idToken!: string;

  /** Optional client fallback. Backend prefers values from the verified Google token. */
  @StringFieldOptional({ maxLength: 100 })
  displayName?: string;

  @StringFieldOptional({ maxLength: 1000 })
  avatarUrl?: string;
}
