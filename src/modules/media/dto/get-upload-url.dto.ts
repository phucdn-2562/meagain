import { EnumField, StringField } from '@core/decorators/field.decorators';
import { StorageFolder } from '../enum/storage-folder.enum';

export class GetUploadUrlDto {
  @StringField()
  fileName: string;

  @StringField()
  contentType: string;

  @EnumField(() => StorageFolder)
  folder: StorageFolder;
}
