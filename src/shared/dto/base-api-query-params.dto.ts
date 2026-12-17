import { NumberField, StringField } from '@/core/decorators/field.decorators';
import { randomUUID } from 'crypto';
import { DateTime } from 'luxon';

export class BaseApiQueryParamsDto {
  @NumberField({
    description: 'generate timestamp in seconds',
    example: Math.floor(DateTime.now().toSeconds()),
  })
  timestamp: number;

  @StringField({
    description: 'random and unique character string for the request ',
    example: randomUUID(),
  })
  nonce: string;

  @StringField({ description: 'Signature for current request' })
  sign: string;
}
