import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { DeviceService } from '../devices/device.service';
import { R2Service } from '../media/r2.service';
import { BaseServiceAbstract } from '@/shared/services/base.abstract.service';
import type { UserRepositoryInterface } from './repositories/user.repository.interface';
import { UserDocument } from './schemas/user.schema';
import { UpdateUserProfileDto } from './dto/update-user-profile.dto';
@Injectable()
export class UserService extends BaseServiceAbstract<UserDocument> {
  constructor(
    @Inject('UserRepositoryInterface') private readonly repository: UserRepositoryInterface,
    private readonly deviceService: DeviceService,
    private readonly r2Service: R2Service,
  ) {
    super(repository);
  }
  async findOrCreateByDeviceId(deviceId: Types.ObjectId): Promise<UserDocument> {
    const device = await this.deviceService.findOneById(deviceId.toString());
    if (!device) throw new NotFoundException('Device not found');

    return this.repository.findOneAndUpdate(
      { deviceIds: deviceId, 'authProviders.0': { $exists: false }, deletedAt: null },
      { $setOnInsert: { deviceIds: [deviceId], authProviders: [], deletedAt: null } },
      { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true },
    );
  }
  async getUserIdByDeviceId(deviceId: string): Promise<Types.ObjectId | null> {
    const device = await this.deviceService.findOneByCondition({ deviceId }, {});
    if (!device) return null;
    const user = await this.repository.findOneByCondition(
      { deviceIds: device._id, 'authProviders.0': { $exists: false } },
      { _id: 1 },
    );

    return user?._id ?? null;
  }
  async getProfile(userId: string) {
    const user = await this.repository.findOneByCondition({ _id: new Types.ObjectId(userId) }, {});
    if (!user) throw new NotFoundException('User not found');

    return {
      userId,
      displayName: user.displayName ?? null,
      email: user.primaryEmail ?? null,
      avatarUrl: user.avatarUrl ? this.r2Service.getPublicUrl(user.avatarUrl) : null,
    };
  }
  async updateProfile(userId: string, dto: UpdateUserProfileDto) {
    const changes: any = {};
    if (dto.displayName !== undefined) changes.displayName = dto.displayName;
    if (dto.avatarUrl !== undefined) changes.avatarUrl = dto.avatarUrl;
    if (dto.removeAvatar) changes.avatarUrl = null;
    if (dto.tempKey) {
      const safePrefix = `avatars/temp/${userId}/`;
      if (!dto.tempKey.startsWith(safePrefix)) throw new NotFoundException('Invalid avatar key');
      changes.avatarUrl = await this.r2Service.confirmUpload(dto.tempKey);
    }

    await this.repository.findByIdAndUpdate(userId, changes, { returnDocument: 'after' });

    return this.getProfile(userId);
  }
}
