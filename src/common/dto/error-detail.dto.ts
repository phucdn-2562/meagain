import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ErrorDetailDto {
  @ApiPropertyOptional()
  property: string;

  @ApiPropertyOptional()
  code?: string;

  @ApiProperty()
  message: string;
}
