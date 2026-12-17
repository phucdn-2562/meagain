import { IS_PUBLIC } from '@/core/constants/app.constant';
import { SetMetadata } from '@nestjs/common';

export const ApiPublic = () => SetMetadata(IS_PUBLIC, true);
