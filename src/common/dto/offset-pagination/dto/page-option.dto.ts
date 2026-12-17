import { Order } from '@common/dto/offset-pagination/constant/order.constant';
import { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT } from '@common/dto/offset-pagination/constant/pagination.constant';
import { StringFieldOptional } from '@core/decorators/field.decorators';
import { Trim } from '@core/decorators/transform.decorators';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';

export class PageOptionsDto {
  @ApiPropertyOptional({ enum: Order, default: Order.DESC })
  @IsEnum(Order)
  @IsOptional()
  readonly order?: Order = Order.DESC;

  @ApiPropertyOptional({
    minimum: 1,
    default: DEFAULT_PAGE,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = DEFAULT_PAGE;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_LIMIT,
    default: DEFAULT_LIMIT,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_LIMIT)
  @IsOptional()
  readonly limit?: number = DEFAULT_LIMIT;

  @StringFieldOptional()
  @Trim()
  readonly keyword?: string;
}
