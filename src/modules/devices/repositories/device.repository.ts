import { InjectModel } from '@nestjs/mongoose';
import { BaseRepositoryAbstract } from '@shared/database/repositories/base.abstract.repository';
import { Model } from 'mongoose';
import { Device, DeviceDocument } from '../schemas/device.schema';

export class DeviceRepository extends BaseRepositoryAbstract<DeviceDocument> {
  constructor(
    @InjectModel(Device.name)
    private readonly deviceModel: Model<DeviceDocument>,
  ) {
    super(deviceModel);
  }
}
