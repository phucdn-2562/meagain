import { BaseRepositoryInterface } from '@/shared/database/repositories/base.interface.repository';
import { DeviceDocument } from '../schemas/device.schema';

export interface DeviceRepositoryInterface extends BaseRepositoryInterface<DeviceDocument> {}
