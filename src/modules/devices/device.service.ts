import type { BaseRepositoryInterface } from '@/shared/database/repositories/base.interface.repository';
import { BaseServiceAbstract } from '@/shared/services/base.abstract.service';
import { Inject, Injectable } from '@nestjs/common';
import { DeviceDocument } from './schemas/device.schema';

type FindOrCreateDeviceDto = {
  deviceId: string;
  deviceName?: string;
  deviceType?: string;
  timezone?: string;
  version?: string;
};

@Injectable()
export class DeviceService extends BaseServiceAbstract<DeviceDocument> {
  constructor(
    @Inject('DeviceRepositoryInterface')
    private readonly repository: BaseRepositoryInterface<DeviceDocument>,
  ) {
    super(repository);
  }

  async updateFcmToken(deviceObjectId: string, fcmToken: string): Promise<DeviceDocument> {
    return this.repository.findByIdAndUpdate(
      deviceObjectId,
      {
        fcmToken,
        fcmTokenUpdatedAt: new Date(),
      },
      { returnDocument: 'after' },
    );
  }

  async findByDeviceId(deviceId: string): Promise<DeviceDocument | null> {
    return this.repository.findOneByCondition({ deviceId }, {});
  }

  async clearFcmTokenIfMatches(deviceObjectId: string, fcmToken: string): Promise<void> {
    await this.repository.findOneAndUpdate(
      {
        _id: deviceObjectId,
        fcmToken,
      },
      {
        fcmToken: null,
        fcmTokenUpdatedAt: new Date(),
      },
    );
  }

  async createOrUpdate(dto: FindOrCreateDeviceDto): Promise<DeviceDocument> {
    const device = await this.repository.findOneByCondition({ deviceId: dto.deviceId }, {});

    if (device) {
      return this.repository.findByIdAndUpdate(
        device._id.toString(),
        {
          deviceName: dto.deviceName ?? device.deviceName,
          deviceType: dto.deviceType ?? device.deviceType,
          timezone: dto.timezone ?? device.timezone,
          version: dto.version ?? device.version,
        },
        { returnDocument: 'after' },
      );
    }

    return this.repository.create({
      deviceId: dto.deviceId,
      deviceName: dto.deviceName ?? dto.deviceId,
      deviceType: dto.deviceType,
      timezone: dto.timezone,
      version: dto.version,
    });
  }
}
