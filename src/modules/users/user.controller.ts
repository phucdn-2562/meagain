import { Controller, Get, Patch, Body } from '@nestjs/common';
import { ApiSignedAuth } from '@/core/decorators/api-sign-auth.decorator';
import { CurrentUser } from '@/core/decorators/current-user.decorator';
import { UpdateUserProfileDto } from './dto/update-user-profile.dto';
import { UserService } from './user.service';
@Controller('users')
export class UserController {
  constructor(private readonly service: UserService) {}
  @Get('me/profile') @ApiSignedAuth({ summary: 'Get my profile' }) getMe(@CurrentUser('userId') id: string) {
    return this.service.getProfile(id);
  }
  @Patch('me/profile') @ApiSignedAuth({ summary: 'Update my profile' }) update(
    @CurrentUser('userId') id: string,
    @Body() dto: UpdateUserProfileDto,
  ) {
    return this.service.updateProfile(id, dto);
  }
}
