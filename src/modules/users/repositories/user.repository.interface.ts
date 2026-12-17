import { BaseRepositoryInterface } from '@/shared/database/repositories/base.interface.repository';
import { UserDocument } from '../schemas/user.schema';

export interface UserRepositoryInterface extends BaseRepositoryInterface<UserDocument> {}
