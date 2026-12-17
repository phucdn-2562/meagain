import { ApiSignedAuth } from '@/core/decorators/api-sign-auth.decorator';
import { CurrentDevice } from '@/core/decorators/current-device.decorator';
import { Body, Controller, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { UpdateFcmTokenDto } from './dto/update-fcm-token.dto';
import { DeviceService } from './device.service';

@ApiTags('Devices')
@Controller('devices')
export class DeviceController {
  constructor(private readonly deviceService: DeviceService) {}

  @Patch('fcm-token')
  @ApiSignedAuth({ summary: 'Register or refresh the current device FCM token' })
  async updateFcmToken(@CurrentDevice('_id') deviceObjectId: string, @Body() dto: UpdateFcmTokenDto) {
    await this.deviceService.updateFcmToken(deviceObjectId, dto.token);

    return { updated: true };
  }
}
