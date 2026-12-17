import { Expose } from 'class-transformer';
import { NumberFieldOptional, StringField, StringFieldOptional } from '@core/decorators/field.decorators';

@Expose()
export class UploadFileResDto {
  @StringField()
  @Expose()
  url: string;

  @StringField()
  @Expose()
  originalName: string;

  @StringField()
  @Expose()
  fileName: string;

  @StringField()
  @Expose()
  fileUrl: string;

  @StringFieldOptional()
  @Expose()
  fileResizeUrl: string;

  @NumberFieldOptional()
  @Expose()
  fileSize: number;

  @StringFieldOptional()
  @Expose()
  mimetype: string;
}
