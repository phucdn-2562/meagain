import { ErrorDetailDto } from '@common/dto/error-detail.dto';
import { ErrorDto } from '@common/dto/error.dto';
import { ERROR_RES } from '@core/constants/exception';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
  UnprocessableEntityException,
  ValidationError,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { STATUS_CODES } from 'http';
import { MongooseError } from 'mongoose';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private debug: boolean = false;
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  constructor(private readonly configService: ConfigService<Record<string, any>>) {
    this.debug = this.configService.getOrThrow('app.debug', { infer: true });
  }

  catch(exception: any, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    let error: ErrorDto;

    if (exception instanceof UnprocessableEntityException) {
      error = this.handleUnprocessableEntityException(exception);
    } else if (exception instanceof HttpException) {
      error = this.handleHttpException(exception);
    } else if (exception instanceof MongooseError) {
      error = this.handleMongooseError(exception);
    } else {
      error = this.handleError(exception);
    }

    if (this.debug && false) {
      error.stack = exception.stack;
      error.trace = exception;

      this.logger.debug(error);
    }

    response.status(error.statusCode).json(error);
  }

  /**
   * Handles UnprocessableEntityException:
   * Check the request payload
   * Validate the input
   * @param exception UnprocessableEntityException
   * @returns ErrorDto
   */
  private handleUnprocessableEntityException(exception: UnprocessableEntityException): ErrorDto {
    const r = exception.getResponse() as any;
    const statusCode = exception.getStatus();

    // Check if it's a validation error array or custom error object
    if (Array.isArray(r.message)) {
      // Standard validation errors from class-validator
      const errorRes: ErrorDto = {
        timestamp: new Date().toISOString(),
        status: false,
        statusCode,
        error: STATUS_CODES[statusCode] ?? 'Unknown Error',
        message: 'Validation failed',
        details: this.extractValidationErrorDetails(r.message) as ErrorDetailDto[],
      };

      return errorRes;
    }

    // Custom error object (with errorType, message, etc.)
    return {
      timestamp: new Date().toISOString(),
      status: false,
      statusCode,
      error: STATUS_CODES[statusCode],
      message: r.message || 'Validation failed',
      ...(r.errorType && { errorType: r.errorType }),
      ...((r.errorCode ?? r.error_code ?? r.code) && {
        errorCode: String(r.errorCode ?? r.error_code ?? r.code),
      }),
    };
  }

  /**
   * Handles HttpException
   * @param exception HttpException
   * @returns ErrorDto
   */
  private handleHttpException(exception: HttpException): ErrorDto {
    const statusCode = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    let message: string;
    let errorCode: string | undefined;
    let errorType: string | undefined;
    let requiredAction: string | undefined;

    if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      const responseObj = exceptionResponse as any;
      errorCode = responseObj.errorCode ?? responseObj.error_code ?? responseObj.code;
      errorType = responseObj.errorType ?? responseObj.error_type;
      requiredAction = responseObj.requiredAction;

      if (errorCode && ERROR_RES[errorCode]) {
        message = ERROR_RES[errorCode];
      } else {
        message = responseObj.message || errorCode || exception.message;
      }
    } else {
      message = ERROR_RES[exception.message] || exception.message;
      errorCode = exception.message;
    }

    return {
      timestamp: new Date().toISOString(),
      status: false,
      statusCode,
      error: STATUS_CODES[statusCode] ?? 'Unknown Error',
      message,
      ...(errorCode && { errorCode: String(errorCode) }),
      ...(errorType && { errorType }),
      ...(requiredAction && { requiredAction }),
    };
  }

  /**
   * Handles MongooseError
   * @param error MongooseError
   * @returns ErrorDto
   */
  private handleMongooseError(error: MongooseError): ErrorDto {
    const statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    const errorRes = {
      timestamp: new Date().toISOString(),
      status: false,
      statusCode,
      error: STATUS_CODES[statusCode] ?? 'Unknown Error',
      message: error.message,
    } as unknown as ErrorDto;

    this.logger.debug(error);

    return errorRes;
  }

  /**
   * Handles generic errors
   * @param error Error
   * @returns ErrorDto
   */
  private handleError(error: Error): ErrorDto {
    const statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    const errorRes = {
      timestamp: new Date().toISOString(),
      status: false,
      statusCode,
      error: STATUS_CODES[statusCode] ?? 'Unknown Error',
      message: error?.message || 'An unexpected error occurred',
    };

    return errorRes;
  }

  /**
   * Extracts error details from ValidationError[]
   * @param errors ValidationError[]
   * @returns ErrorDetailDto[]
   */
  private extractValidationErrorDetails(errors: ValidationError[]): ErrorDetailDto[] {
    const extractErrors = (error: ValidationError, parentProperty: string = ''): ErrorDetailDto[] => {
      const propertyPath = parentProperty ? `${parentProperty}.${error.property}` : error.property;

      const currentErrors: ErrorDetailDto[] = Object.entries(error.constraints || {}).map(([code, message]) => ({
        property: propertyPath,
        code,
        message,
      }));

      const childErrors: ErrorDetailDto[] =
        error.children?.flatMap((childError) => extractErrors(childError, propertyPath)) || [];

      return [...currentErrors, ...childErrors];
    };

    return errors.flatMap((error) => extractErrors(error));
  }
}
