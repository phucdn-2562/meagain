import { InjectModel } from '@nestjs/mongoose';
import { BaseRepositoryAbstract } from '@shared/database/repositories/base.abstract.repository';
import { Model } from 'mongoose';
import { User, UserDocument } from '../schemas/user.schema';
import type { UserRepositoryInterface } from './user.repository.interface';

export class UserRepository extends BaseRepositoryAbstract<UserDocument> implements UserRepositoryInterface {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {
    super(userModel);
  }
}
