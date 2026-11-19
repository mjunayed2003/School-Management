import { Inject, Injectable } from '@nestjs/common';
import { MessagingService } from './services/messaging.service.js';

export interface MessagingPublicService {
  cleanupExpiredMessages(tenantId: string): Promise<{ deletedCount: number }>;
}

@Injectable()
export class MessagingPublicServiceImpl implements MessagingPublicService {
  constructor(
    @Inject(MessagingService)
    private readonly messagingService: MessagingService,
  ) {}

  async cleanupExpiredMessages(tenantId: string): Promise<{ deletedCount: number }> {
    return this.messagingService.cleanupExpiredMessages(tenantId);
  }
}
