import {
  CopyObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { R2Config } from '@config/r2-config.type';
import { formatStorageUrl } from '@/core/helper';
import { BadRequestException, Injectable, InternalServerErrorException, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosRequestConfig } from 'axios';
import { randomUUID } from 'crypto';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { DateTime } from 'luxon';
import * as mime from 'mime-types';
import { promises as fs } from 'fs';
import * as path from 'path';

@Injectable()
export class R2Service implements OnModuleInit {
  private readonly logger = new Logger(R2Service.name);
  private readonly tempObjectCheckMaxAttempts = 6;
  private readonly tempObjectCheckIntervalMs = 500;
  private proxyUrl = '';
  private client: S3Client;
  private config: R2Config;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    this.config = this.configService.getOrThrow<R2Config>('r2');
    this.proxyUrl = this.configService.get<string>('proxy.url') || process.env.PROXY_URL || '';
    if (this.proxyUrl) {
      this.logger.log(`External image proxy enabled.`);
    }

    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${this.config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: this.config.accessKeyId,
        secretAccessKey: this.config.secretAccessKey,
      },
    });
    this.logger.log(`R2 client initialized — bucket: ${this.config.bucketName}`);
  }

  /**
   * Generate a temporary storage key.
   * Pattern: {folder}/temp/{userId}/{YYYY}/{MM}/{DD}/{filename}
   * e.g. avatars/temp/user-id/2026/05/20/avatar.jpg
   *
   * Files under {folder}/temp/ will be swept by Cloudflare R2 Lifecycle Rule
   * (prefix: videos/temp/) after 24 hours if never confirmed.
   */
  private generateTempStorageKey(originalFileName: string, folder: string, userId: string): string {
    const now = DateTime.now().setZone('Asia/Ho_Chi_Minh');
    const year = now.toFormat('yyyy');
    const month = now.toFormat('MM');
    const day = now.toFormat('dd');
    const normalizedFileName = originalFileName.replace(/\\/g, '/');
    const originalBaseName = path.basename(normalizedFileName).trim();

    if (folder === 'avatars') {
      return `${folder}/temp/${userId}/${year}/${month}/${day}/${originalBaseName || 'avatar.jpg'}`;
    }

    const ext = path.extname(originalFileName).toLowerCase() || '.jpg';

    return `${folder}/temp/${userId}/${year}/${month}/${day}/${randomUUID()}${ext}`;
  }

  /**
   * Convert a temp key to its permanent counterpart by stripping "/temp".
   * videos/temp/2026/05/uuid.jpg  →  videos/2026/05/uuid.jpg
   */
  private toPermanentKey(tempKey: string): string {
    return tempKey.replace('/temp/', '/');
  }

  /**
   * Accept either raw key (`videos/temp/...`) or full public URL and
   * normalize to an R2 object key.
   */
  private normalizeTempKey(input: string): string {
    const raw = (input || '').trim();
    if (!raw) return raw;

    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      try {
        const parsed = new URL(raw);

        return decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
      } catch {
        return raw;
      }
    }

    return decodeURIComponent(raw.replace(/^\/+/, ''));
  }

  private async waitForTempObject(tempKey: string): Promise<boolean> {
    for (let i = 1; i <= this.tempObjectCheckMaxAttempts; i += 1) {
      try {
        await this.client.send(
          new HeadObjectCommand({
            Bucket: this.config.bucketName,
            Key: tempKey,
          }),
        );

        return true;
      } catch (err: any) {
        const code = err?.name || err?.Code || err?.code;
        const httpStatus = err?.$metadata?.httpStatusCode;
        const isNotFound = code === 'NotFound' || code === 'NoSuchKey' || httpStatus === 404;
        if (!isNotFound) {
          throw err;
        }

        if (i < this.tempObjectCheckMaxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, this.tempObjectCheckIntervalMs));
        }
      }
    }

    return false;
  }

  async generatePresignedUploadUrl(
    originalFileName: string,
    contentType: string,
    folder: string,
    userId: string,
  ): Promise<{
    uploadUrl: string;
    publicUrl: string;
    tempPublicUrl: string;
    tempKey: string;
  }> {
    const tempKey = this.generateTempStorageKey(originalFileName, folder, userId);
    this.logger.log(`Generating presigned URL — user: ${userId}, tempKey: ${tempKey}`);

    const command = new PutObjectCommand({
      Bucket: this.config.bucketName,
      Key: tempKey,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(this.client, command, {
      expiresIn: this.config.presignedUrlExpiresIn,
      signableHeaders: new Set(['content-type']),
    });

    // Return the future permanent publicUrl for client preview. MeAgain stores
    // the storage path after confirmUpload(), not this full URL.
    const permanentKey = this.toPermanentKey(tempKey);
    const publicUrl = `${this.config.publicBaseUrl}/${permanentKey}`;
    const tempPublicUrl = `${this.config.publicBaseUrl}/${tempKey}`;

    this.logger.log(
      `Presigned URL generated — expires: ${this.config.presignedUrlExpiresIn}s, publicUrl: ${publicUrl}`,
    );

    return { uploadUrl, publicUrl, tempPublicUrl, tempKey };
  }

  /**
   * Promote an image from temp to permanent storage.
   * Call this when the user successfully saves a Recipe/Avatar.
   *
   * 1. CopyObject: temp key → permanent key
   * 2. DeleteObject: temp key
   *
   * Returns the permanent storage path.
   */
  async confirmUpload(tempKey: string): Promise<string> {
    const normalizedTempKey = this.normalizeTempKey(tempKey);
    if (!normalizedTempKey.includes('/temp/')) {
      this.logger.warn(`Skipping confirmUpload because key is not temporary: ${normalizedTempKey}`);

      return this.toStoragePath(normalizedTempKey);
    }

    const permanentKey = this.toPermanentKey(normalizedTempKey);
    this.logger.log(`Confirming upload — copying ${normalizedTempKey} → ${permanentKey}`);
    const objectExists = await this.waitForTempObject(normalizedTempKey);
    if (!objectExists) {
      this.logger.warn(`Temp object not found for confirmUpload: ${normalizedTempKey}`);
      throw new BadRequestException('Image upload is not completed yet. Please wait a moment and try again.');
    }

    await this.client.send(
      new CopyObjectCommand({
        Bucket: this.config.bucketName,
        CopySource: encodeURI(`${this.config.bucketName}/${normalizedTempKey}`),
        Key: permanentKey,
      }),
    );

    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.config.bucketName,
        Key: normalizedTempKey,
      }),
    );

    const storagePath = this.toStoragePath(permanentKey);
    this.logger.log(`Upload confirmed — permanent storagePath: ${storagePath}`);

    return storagePath;
  }

  /**
   * Delete a managed R2 object by its full public URL or storage path.
   * Silently skips URLs not owned by this bucket to avoid accidental cross-bucket deletes.
   */
  async deleteObjectByUrl(publicUrl: string): Promise<void> {
    const key = this.toObjectKey(publicUrl);
    if (!key) {
      this.logger.warn(`Skipping delete — URL not managed by this bucket: ${publicUrl}`);

      return;
    }

    this.logger.log(`Deleting R2 object — key: ${key}`);
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.config.bucketName,
        Key: key,
      }),
    );
  }

  async copyManagedObjectToRecipeStorage(
    reference: string | null | undefined,
    userId: string,
  ): Promise<string | null | undefined> {
    if (!reference) return reference;

    const managedStoragePath = this.getManagedStoragePath(reference);

    // External URL or legacy path not managed by this R2 bucket:
    // preserve the original reference and do not attempt CopyObject.
    if (!managedStoragePath) {
      this.logger.log(`Reusing unmanaged file without R2 copy: ${reference}`);

      return reference;
    }

    // System/library assets are immutable shared assets.
    // Every copied recipe keeps the same canonical /system/... path.
    if (managedStoragePath.startsWith('/system/')) {
      this.logger.log(`Reusing shared system file: ${managedStoragePath}`);

      return managedStoragePath;
    }

    // Only user-owned recipe assets are cloned.
    if (!managedStoragePath.startsWith('/videos/')) {
      this.logger.warn(`Skipping unsupported managed file path: ${managedStoragePath}`);

      return managedStoragePath;
    }

    const sourceKey = managedStoragePath.replace(/^\/+/, '');

    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.config.bucketName,
          Key: sourceKey,
        }),
      );
    } catch (error: any) {
      const code = error?.name || error?.Code || error?.code;
      const httpStatus = error?.$metadata?.httpStatusCode;
      const isNotFound = code === 'NotFound' || code === 'NoSuchKey' || httpStatus === 404;

      if (!isNotFound) {
        throw error;
      }

      this.logger.warn(`Cannot clone shared file because source object does not exist: ${sourceKey}`);
      throw new BadRequestException({
        code: 'SHARED_RECIPE_IMAGE_NOT_FOUND',
        message: 'The shared file is no longer available.',
      });
    }

    const ext = this.getExtensionFromKey(sourceKey);
    const now = DateTime.now().setZone('Asia/Ho_Chi_Minh');
    const targetKey =
      `videos/${userId}/${now.toFormat('yyyy')}/` +
      `${now.toFormat('MM')}/${now.toFormat('dd')}/` +
      `${randomUUID()}${ext}`;

    await this.client.send(
      new CopyObjectCommand({
        Bucket: this.config.bucketName,
        CopySource: encodeURI(`${this.config.bucketName}/${sourceKey}`),
        Key: targetKey,
      }),
    );

    this.logger.log(`R2 object copied — ${sourceKey} → ${targetKey}`);

    return this.toStoragePath(targetKey);
  }

  isManagedPublicUrl(publicUrl: string): boolean {
    return Boolean(this.config.publicBaseUrl && publicUrl?.startsWith(this.config.publicBaseUrl));
  }

  getPublicUrl(reference?: string | null): string {
    return formatStorageUrl(reference, this.config.publicBaseUrl);
  }

  toStoragePath(reference: string): string {
    const raw = (reference || '').trim();
    if (!raw) return raw;

    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      try {
        const parsed = new URL(raw);

        return `/${decodeURIComponent(parsed.pathname.replace(/^\/+/, ''))}`;
      } catch {
        return raw;
      }
    }

    return `/${decodeURIComponent(raw.replace(/^\/+/, ''))}`;
  }

  getManagedStoragePath(reference?: string): string | null {
    const raw = (reference || '').trim();
    if (!raw) return null;

    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      return this.isManagedPublicUrl(raw) ? this.toStoragePath(raw) : null;
    }

    const path = this.toStoragePath(raw);

    return path.startsWith('/videos/') || path.startsWith('/system/') ? path : null;
  }

  private toObjectKey(reference: string): string | null {
    const raw = (reference || '').trim();
    if (!raw) return null;

    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      if (!this.isManagedPublicUrl(raw)) return null;

      return this.toStoragePath(raw).replace(/^\/+/, '');
    }

    return this.toStoragePath(raw).replace(/^\/+/, '');
  }

  private getExternalImageReferer(externalUrl: string): string | undefined {
    try {
      const parsedUrl = new URL(externalUrl);
      if (parsedUrl.hostname.includes('instagram') || parsedUrl.hostname.includes('fbcdn.net')) {
        return 'https://www.instagram.com/';
      }

      return `${parsedUrl.origin}/`;
    } catch {
      return undefined;
    }
  }

  private getExternalImageProxyAgent(): HttpsProxyAgent<string> | undefined {
    if (!this.proxyUrl) return undefined;

    try {
      return new HttpsProxyAgent(this.proxyUrl);
    } catch {
      this.logger.warn(`Invalid PROXY_URL, fetching image without proxy.`);

      return undefined;
    }
  }

  private getExternalImageRequestConfig(externalUrl: string): AxiosRequestConfig {
    const proxyAgent = this.getExternalImageProxyAgent();

    return {
      responseType: 'arraybuffer',
      timeout: 10_000,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        Referer: this.getExternalImageReferer(externalUrl),
      },
      httpsAgent: proxyAgent,
      proxy: false,
    };
  }

  /** Download an external image and upload it to permanent storage. */
  async uploadFromUrl(externalUrl: string, userId: string): Promise<string> {
    this.logger.log(`Uploading from external URL — user: ${userId}, url: ${externalUrl}`);

    const response = await axios
      .get<ArrayBuffer>(externalUrl, this.getExternalImageRequestConfig(externalUrl))
      .catch((err) => {
        this.logger.error(
          `Failed to fetch external image — url: ${externalUrl}, ${this.describeExternalImageFetchError(err)}`,
          err?.message,
        );
        throw new InternalServerErrorException('Failed to fetch image from external URL.');
      });

    const buffer = Buffer.from(response.data);
    const contentType: string = (response.headers['content-type'] as string) || 'image/jpeg';

    return this.uploadBufferToPermanentStorage(buffer, contentType, userId, externalUrl);
  }

  private describeExternalImageFetchError(err: any): string {
    const parts = [
      `proxy=${this.proxyUrl ? 'enabled' : 'disabled'}`,
      err?.code ? `code=${err.code}` : null,
      err?.response?.status ? `status=${err.response.status}` : null,
      err?.response?.headers?.['content-type'] ? `contentType=${err.response.headers['content-type']}` : null,
    ].filter(Boolean);

    const responseData = err?.response?.data;
    const bodyPreview = Buffer.isBuffer(responseData)
      ? responseData.toString('utf8', 0, 120)
      : typeof responseData === 'string'
        ? responseData.slice(0, 120)
        : '';

    if (bodyPreview) {
      parts.push(`body=${JSON.stringify(bodyPreview)}`);
    }

    return parts.join(', ');
  }

  /**
   * Upload a local image file to permanent storage using the same recipe path pattern.
   */
  async uploadFromLocalFile(localPathOrUrl: string, userId: string): Promise<string> {
    const localPath = await this.resolveLocalFilePath(localPathOrUrl);
    if (!localPath) {
      throw new BadRequestException(`Local image file not found: ${localPathOrUrl}`);
    }

    const buffer = await fs.readFile(localPath);
    const contentType = (mime.lookup(localPath) as string) || 'image/jpeg';

    return this.uploadBufferToPermanentStorage(buffer, contentType, userId, localPath);
  }

  private async uploadBufferToPermanentStorage(
    buffer: Buffer,
    contentType: string,
    userId: string,
    sourceName: string,
  ): Promise<string> {
    const ext = this.getSafeImageExtension(contentType, sourceName);

    const now = DateTime.now().setZone('Asia/Ho_Chi_Minh');
    const key = `videos/${userId}/${now.toFormat('yyyy')}/${now.toFormat('MM')}/${now.toFormat('dd')}/${randomUUID()}.${ext}`;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucketName,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      }),
    );

    this.logger.log(`Image uploaded — key: ${key}, size: ${buffer.byteLength} bytes`);

    return this.toStoragePath(key);
  }

  private getSafeImageExtension(contentType: string, sourceName: string): string {
    const normalizedContentType = contentType.split(';')[0].trim().toLowerCase();
    const contentTypeExtension = mime.extension(normalizedContentType);
    if (
      normalizedContentType.startsWith('image/') &&
      typeof contentTypeExtension === 'string' &&
      /^[a-z0-9]{1,10}$/.test(contentTypeExtension)
    ) {
      return contentTypeExtension;
    }

    let pathname = sourceName;
    try {
      pathname = new URL(sourceName).pathname;
    } catch {
      // Local file paths are handled as-is.
    }

    const sourceExtension = path.extname(pathname).toLowerCase().replace(/^\./, '');
    const sourceMimeType = mime.lookup(sourceExtension);
    if (
      /^[a-z0-9]{1,10}$/.test(sourceExtension) &&
      typeof sourceMimeType === 'string' &&
      sourceMimeType.startsWith('image/')
    ) {
      return sourceExtension;
    }

    return 'jpg';
  }

  private getExtensionFromKey(key: string): string {
    const ext = path.extname(key).toLowerCase();

    return ext || '.jpg';
  }

  private async resolveLocalFilePath(input: string): Promise<string | null> {
    const raw = (input || '').trim();
    if (!raw) return null;

    const candidates = new Set<string>();

    if (path.isAbsolute(raw)) {
      candidates.add(raw);
    } else {
      candidates.add(path.join(process.cwd(), raw));
      candidates.add(path.join(process.cwd(), 'storage', raw));

      const storageRelative = raw.replace(/^\/+/, '');
      candidates.add(path.join(process.cwd(), storageRelative));
      candidates.add(path.join(process.cwd(), 'storage', storageRelative));
    }

    if (raw.startsWith('/storage/')) {
      candidates.add(path.join(process.cwd(), 'storage', raw.replace(/^\/storage\//, '')));
    } else if (raw.startsWith('storage/')) {
      candidates.add(path.join(process.cwd(), raw));
    } else {
      candidates.add(path.join(process.cwd(), 'storage', 'recipes', raw));
    }

    for (const candidate of candidates) {
      if (candidate && (await this.safeExists(candidate))) {
        return candidate;
      }
    }

    return null;
  }

  private async safeExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);

      return true;
    } catch {
      return false;
    }
  }
}
