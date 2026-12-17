import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class VirtualBackgroundDto {
  @ApiProperty({ example: 'beach' })
  id: string;

  @ApiProperty({ example: 'Beach' })
  name: string;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'R2 public URL, or null when id is none.' })
  imageUrl: string | null;
}
