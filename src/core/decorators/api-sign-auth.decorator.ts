import { ErrorDto } from '@common/dto/error.dto';
import { ApiPaginatedResponse } from '@core/decorators/swagger.decorator';
import { applyDecorators, HttpCode, HttpStatus, Type } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { STATUS_CODES } from 'http';
import { Public } from './public.decorator';

type PaginationType = 'offset' | 'cursor';

interface IApiSignedAuthOptions<T extends Type<any>> {
  type?: T;
  summary?: string;
  description?: string;
  errorResponses?: HttpStatus[];
  statusCode?: HttpStatus;
  isPaginated?: boolean;
  isArray?: boolean;
  paginationType?: PaginationType;
  isPublic?: boolean;
}

export const ApiSignedAuth = (options: IApiSignedAuthOptions<Type<any>> = {}): MethodDecorator => {
  const isPublic = options.isPublic ?? false;
  const defaultErrorResponses = isPublic
    ? [HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.UNPROCESSABLE_ENTITY, HttpStatus.INTERNAL_SERVER_ERROR]
    : [
        HttpStatus.BAD_REQUEST,
        HttpStatus.UNAUTHORIZED,
        HttpStatus.FORBIDDEN,
        HttpStatus.NOT_FOUND,
        HttpStatus.UNPROCESSABLE_ENTITY,
        HttpStatus.INTERNAL_SERVER_ERROR,
      ];

  const authDecorators = isPublic
    ? [Public()]
    : [
        ApiBearerAuth(),
        ApiQuery({
          name: 'nonce',
          required: true,
          description: 'Nonce included in the HMAC signature payload',
          type: String,
        }),
        ApiQuery({
          name: 'timestamp',
          required: true,
          description: 'Unix timestamp in seconds',
          type: String,
        }),
        ApiQuery({
          name: 'sign',
          required: true,
          description: 'HMAC-SHA256 signature',
          type: String,
        }),
      ];

  const isPaginated = options.isPaginated ?? false;
  const ok = {
    type: options.type,
    description: options.description ?? 'OK',
    isArray: options.isArray ?? false,
    paginationType: options.paginationType ?? 'offset',
  };

  const errorResponses = (options.errorResponses ?? defaultErrorResponses).map((statusCode) =>
    ApiResponse({
      status: statusCode,
      type: ErrorDto,
      description: STATUS_CODES[statusCode],
    }),
  );

  return applyDecorators(
    ...authDecorators,
    ApiOperation({ summary: options.summary }),
    HttpCode(options.statusCode ?? HttpStatus.OK),
    isPaginated ? ApiPaginatedResponse(ok as any) : ApiResponse({ ...ok, status: options.statusCode ?? HttpStatus.OK }),
    ...errorResponses,
  );
};
