import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { formatStorageUrl } from '@/core/helper';
import { VIRTUAL_BACKGROUNDS } from './constants/virtual-backgrounds.constant';
import { VirtualBackgroundDto } from './dto/virtual-background.dto';
import { GetUploadUrlDto } from './dto/get-upload-url.dto';
import { UploadUrlResDto } from './dto/upload-url-res.dto';
import { R2Service } from './r2.service';

@Injectable()
export class MediaService {
  constructor(
    private readonly r2Service: R2Service,
    private readonly configService: ConfigService,
  ) {}

  getVirtualBackgrounds(): VirtualBackgroundDto[] {
    const publicBaseUrl = this.configService.get<string>('r2.publicBaseUrl');

    return VIRTUAL_BACKGROUNDS.map(({ id, name, imagePath }) => ({
      id,
      name,
      imageUrl: imagePath ? formatStorageUrl(imagePath, publicBaseUrl) : null,
    }));
  }

  async getUploadUrl(userId: string, dto: GetUploadUrlDto): Promise<UploadUrlResDto> {
    const { uploadUrl, publicUrl, tempPublicUrl, tempKey } = await this.r2Service.generatePresignedUploadUrl(
      dto.fileName,
      dto.contentType,
      dto.folder,
      userId,
    );

    return { uploadUrl, publicUrl, tempPublicUrl, tempKey };
  }
}
