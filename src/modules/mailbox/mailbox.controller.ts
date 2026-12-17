import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { MailboxService } from './mailbox.service';

@ApiTags('Mailbox')
@Controller('mailbox')
export class MailboxController {
  constructor(private readonly mailboxService: MailboxService) {}
}
