import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { isValidObjectId } from '../utils/mongo.util';

@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isValidObjectId(value)) {
      throw new BadRequestException('Invalid MongoDB ObjectId');
    }

    return value;
  }
}
