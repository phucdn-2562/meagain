import { IS_PUBLIC } from '@/core/constants/app.constant';
import { CustomDecorator, SetMetadata } from '@nestjs/common';

export const Public = (isPublic = true): CustomDecorator => SetMetadata(IS_PUBLIC, isPublic);
