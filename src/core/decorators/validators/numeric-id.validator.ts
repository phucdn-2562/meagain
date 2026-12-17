import { NUMERIC_ID_FORMAT } from '@/core/constants/app.constant';
import { ArgumentMetadata, BadRequestException, PipeTransform } from '@nestjs/common';

export class ValidateNumericId implements PipeTransform<string> {
  transform(value: string, _metadata: ArgumentMetadata): string {
    if (NUMERIC_ID_FORMAT.test(value)) {
      return value;
    }

    throw new BadRequestException('Id must be a numeric string');
  }
}
