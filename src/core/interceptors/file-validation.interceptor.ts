import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  PayloadTooLargeException,
  Type,
  mixin,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage, Options } from 'multer';
import { randomUUID } from 'crypto';
import { mkdir, open, unlink } from 'fs/promises';
import { extname, resolve } from 'path';
import { Observable, finalize } from 'rxjs';
import type { Request } from 'express';

export interface AllowedUploadFileType {
  /** Lowercase extensions including the dot, for example: ['.pdf']. */
  extensions: string[];
  /** Exact MIME types accepted for the listed extensions. */
  mimeTypes: string[];
  /**
   * Optional content validation. Use this to inspect magic bytes or the
   * document container (for example DOCX must contain word/document.xml).
   */
  validateContent?: (filePath: string) => Promise<boolean>;
}

export interface FileValidationInterceptorOptions {
  fieldName?: string;
  maxFileSizeBytes: number;
  allowedTypes: AllowedUploadFileType[];
  destination?: string;
  required?: boolean;
  /** Optional upload-specific errors; default behavior remains unchanged. */
  errors?: {
    unreadable?: { errorCode: string; message: string };
    tooLarge?: { errorCode: string; message: string };
  };
}

type UploadedRequest = Request & { file?: Express.Multer.File };

const uploadError = (errorCode: string, message: string) => new BadRequestException({ errorCode, message });

async function removeTemporaryFile(file?: Express.Multer.File): Promise<void> {
  if (!file?.path) return;
  await unlink(file.path).catch(() => undefined);
}

/**
 * Creates a reusable Multer interceptor.
 *
 * The interceptor validates size, extension, MIME type and (when configured)
 * file content before the request reaches the controller. Files are written
 * to a generated temporary filename; never use the client filename as a path.
 *
 * The controller/service that consumes the file owns its lifecycle and must
 * remove file.path in a finally block after processing.
 */
export function createFileValidationInterceptor(options: FileValidationInterceptorOptions): Type<NestInterceptor> {
  if (!Number.isInteger(options.maxFileSizeBytes) || options.maxFileSizeBytes <= 0) {
    throw new Error('maxFileSizeBytes must be a positive integer');
  }

  if (!options.allowedTypes?.length) {
    throw new Error('At least one allowed file type must be configured');
  }

  const fieldName = options.fieldName ?? 'file';
  const destination = resolve(options.destination ?? 'storage/temp/uploads');
  const allowedTypes = options.allowedTypes.map((item) => ({
    extensions: item.extensions.map((value) => value.toLowerCase()),
    mimeTypes: item.mimeTypes.map((value) => value.toLowerCase()),
    validateContent: item.validateContent,
  }));

  const multerOptions: Options = {
    storage: diskStorage({
      destination: (_req, _file, callback) => {
        void mkdir(destination, { recursive: true }).then(
          () => callback(null, destination),
          (error: Error) => callback(error, destination),
        );
      },
      filename: (_req, file, callback) => {
        const extension = extname(file.originalname).toLowerCase();
        callback(null, `${randomUUID()}${extension}`);
      },
    }),
    limits: { fileSize: options.maxFileSizeBytes, files: 1 },
    fileFilter: (_req, file, callback) => {
      const extension = extname(file.originalname).toLowerCase();
      const mimeType = (file.mimetype || '').toLowerCase();
      const accepted = allowedTypes.some(
        (item) => item.extensions.includes(extension) && item.mimeTypes.includes(mimeType),
      );

      if (!accepted) {
        callback(
          uploadError(
            options.errors?.unreadable?.errorCode ?? 'UPLOAD_003',
            options.errors?.unreadable?.message ?? 'Unsupported file extension or MIME type.',
          ),
        );

        return;
      }

      callback(null, true);
    },
  };

  const MulterInterceptor = FileInterceptor(fieldName, multerOptions);

  @Injectable()
  class MixinFileValidationInterceptor extends MulterInterceptor implements NestInterceptor {
    async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
      const request = context.switchToHttp().getRequest<UploadedRequest>();

      try {
        const observable = await super.intercept(context, next);
        const file = request.file;

        if (!file) {
          if (options.required === false) return observable;
          throw uploadError('UPLOAD_001', 'A file is required.');
        }

        if (file.size <= 0) {
          await removeTemporaryFile(file);
          request.file = undefined;
          throw uploadError(
            options.errors?.unreadable?.errorCode ?? 'UPLOAD_005',
            options.errors?.unreadable?.message ?? 'The uploaded file is empty.',
          );
        }

        const extension = extname(file.originalname).toLowerCase();
        const mimeType = (file.mimetype || '').toLowerCase();
        const matchedType = allowedTypes.find(
          (item) => item.extensions.includes(extension) && item.mimeTypes.includes(mimeType),
        );

        if (!matchedType) {
          await removeTemporaryFile(file);
          request.file = undefined;
          throw uploadError(
            options.errors?.unreadable?.errorCode ?? 'UPLOAD_003',
            options.errors?.unreadable?.message ?? 'Unsupported file extension or MIME type.',
          );
        }

        if (matchedType.validateContent && !(await matchedType.validateContent(file.path))) {
          await removeTemporaryFile(file);
          request.file = undefined;
          throw uploadError(
            options.errors?.unreadable?.errorCode ?? 'UPLOAD_004',
            options.errors?.unreadable?.message ?? 'File content does not match its declared type.',
          );
        }

        return observable.pipe(
          finalize(() => {
            // Covers downstream DTO/pipe errors where the service never ran.
            void removeTemporaryFile(request.file);
            request.file = undefined;
          }),
        );
      } catch (error) {
        await removeTemporaryFile(request.file);
        request.file = undefined;

        // Multer emits this error when the configured file-size limit is hit.
        if (
          error instanceof PayloadTooLargeException ||
          (error && typeof error === 'object' && 'status' in error && (error as { status?: number }).status === 413)
        ) {
          throw uploadError(
            options.errors?.tooLarge?.errorCode ?? 'UPLOAD_002',
            options.errors?.tooLarge?.message ?? `File exceeds the ${options.maxFileSizeBytes} byte limit.`,
          );
        }

        throw error;
      }
    }
  }

  return mixin(MixinFileValidationInterceptor);
}

/**
 * Utility for content validators. Reads only the requested prefix and closes
 * the file handle even when reading fails.
 */
export async function readFilePrefix(filePath: string, length: number): Promise<Buffer> {
  const handle = await open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(length);
    const { bytesRead } = await handle.read(buffer, 0, length, 0);

    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}
