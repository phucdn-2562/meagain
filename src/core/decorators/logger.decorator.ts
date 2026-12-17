import { Inject } from '@nestjs/common';
import { WINSTON_LOGGER } from '../constants/logger.constants';

/**
 * Decorator inject Winston logger
 */
export const InjectLogger = () => Inject(WINSTON_LOGGER);
