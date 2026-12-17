import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DeviceModule } from '../devices/device.module';
import { User, UserSchema } from './schemas/user.schema';
import { UserRepository } from './repositories/user.repository';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { MediaModule } from '../media/media.module';
@Module({
  imports: [MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]), DeviceModule, MediaModule],
  providers: [UserService, { provide: 'UserRepositoryInterface', useClass: UserRepository }],
  controllers: [UserController],
  exports: [UserService, 'UserRepositoryInterface'],
})
export class UserModule {}
