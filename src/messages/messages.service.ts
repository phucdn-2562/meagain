import { Injectable } from '@nestjs/common';
import { en } from './locales';

@Injectable()
export class MessagesService {
  translate(key: string, params: Record<string, string | number> = {}): string {
    const template = en[key] ?? key;

    return template.replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (_, param: string) =>
      params[param] === undefined ? `{${param}}` : String(params[param]),
    );
  }
}
