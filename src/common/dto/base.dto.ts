import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';

@Expose()
export class BaseDto {
  @ApiProperty()
  @Expose()
  _id: string;

  @ApiProperty({ type: Date })
  @Type(() => Date)
  @Expose()
  createdAt?: Date;

  @ApiProperty({ type: Date })
  @Type(() => Date)
  @Expose()
  updatedAt?: Date;

  @ApiPropertyOptional({ type: Date, default: null })
  @Type(() => Date)
  @Expose()
  deletedAt?: Date;
}
