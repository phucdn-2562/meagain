import { ApiSignedAuth } from '@core/decorators/api-sign-auth.decorator';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { Body, Controller, Get, HttpStatus, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { VirtualBackgroundDto } from './dto/virtual-background.dto';
import { GetUploadUrlDto } from './dto/get-upload-url.dto';
import { UploadUrlResDto } from './dto/upload-url-res.dto';
import { MediaService } from './media.service';

@ApiTags('Media')
@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Get('virtual-backgrounds')
  @ApiSignedAuth({
    summary: 'Get built-in virtual backgrounds',
    description: 'Static backgrounds hosted on R2. The none option has imageUrl=null.',
    type: VirtualBackgroundDto,
    isArray: true,
  })
  getVirtualBackgrounds(): VirtualBackgroundDto[] {
    return this.mediaService.getVirtualBackgrounds();
  }

  @Post('upload-url')
  @ApiSignedAuth({
    summary: 'Get presigned URL for uploading file to R2',
    description: 'Generates a presigned PUT URL to Cloudflare R2. ' + 'Upload folders are specific to MeAgain.',
    type: UploadUrlResDto,
    statusCode: HttpStatus.CREATED,
  })
  async getUploadUrl(@CurrentUser('userId') userId: string, @Body() dto: GetUploadUrlDto): Promise<UploadUrlResDto> {
    return this.mediaService.getUploadUrl(userId, dto);
  }
}
