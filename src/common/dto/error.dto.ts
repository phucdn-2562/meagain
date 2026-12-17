import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';
import { ErrorDetailDto } from '@common/dto/error-detail.dto';

@Exclude()
export class ErrorDto {
  @ApiProperty({ example: new Date().toISOString() })
  timestamp: string;

  @ApiProperty()
  @Expose()
  status: boolean = false;

  @ApiProperty()
  @Expose()
  statusCode: number;

  @ApiProperty()
  error: string;

  @ApiPropertyOptional()
  @Expose()
  errorCode?: string;

  @ApiPropertyOptional()
  @Expose()
  requiredAction?: string;

  @ApiProperty()
  @Expose()
  message: string;

  @ApiPropertyOptional({ type: ErrorDetailDto, isArray: true })
  @Expose()
  details?: ErrorDetailDto[];

  errors?: any[];

  stack?: string;

  trace?: Error | unknown;
}
