import { DateFieldOptional, StringField } from '@core/decorators/field.decorators';
import { Expose } from 'class-transformer';

@Expose()
export class BaseResDto {
  @StringField()
  @Expose()
  _id: string;

  @DateFieldOptional()
  @Expose()
  createdAt?: Date;

  @DateFieldOptional()
  @Expose()
  updatedAt?: Date;

  @DateFieldOptional({ default: null })
  @Expose()
  deletedAt?: Date;
}
