import { Inject, Injectable } from '@nestjs/common';
import type { WebhookEventType } from './integrations-api.constants.js';
import { WebhookDispatcherService } from './services/webhook-dispatcher.service.js';

@Injectable()
export class IntegrationsApiPublicApi {
  constructor(
    @Inject(WebhookDispatcherService)
    private readonly dispatcherService: WebhookDispatcherService,
  ) {}

  /**
   * Dispatches an outgoing webhook domain event to all registered endpoints for the tenant.
   */
  async dispatchWebhookEvent(
    tenantId: string,
    eventType: WebhookEventType,
    data: Record<string, any>,
  ): Promise<number> {
    return this.dispatcherService.dispatchEvent(tenantId, eventType, data);
  }

  /**
   * Verifies an incoming webhook signature against the replay window and shared secret.
   */
  verifyWebhookSignature(
    signatureHeader: string,
    payloadJson: string,
    secret: string,
  ): boolean {
    return this.dispatcherService.verifySignature(signatureHeader, payloadJson, secret);
  }
}
