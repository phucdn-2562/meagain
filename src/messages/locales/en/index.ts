import { namespace } from '../namespace.util';
import auth from './auth.json';
import mailbox from './mailbox.json';
import common from './common.json';
import validation from './validation.json';
import users from './users.json';
import devices from './devices.json';
import media from './media.json';

// Keep the exact namespace keys used by MessagesService and API errors.
export const en = {
  ...namespace('auth', auth),
  ...namespace('mailbox', mailbox),
  ...namespace('common', common),
  ...namespace('validation', validation),
  ...namespace('users', users),
  ...namespace('devices', devices),
  ...namespace('media', media),
};
