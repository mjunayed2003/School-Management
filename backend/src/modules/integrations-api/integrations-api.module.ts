import { Module } from '@nestjs/common';
import { AuditModule } from '../../core/audit/audit.module.js';
import { DatabaseModule } from '../../core/database/database.module.js';
import { ApiKeysController } from './controllers/api-keys.controller.js';
import { PublicResourcesController } from './controllers/public-resources.controller.js';
import { WebhooksController } from './controllers/webhooks.controller.js';
import { ApiKeyGuard } from './guards/api-key.guard.js';
import { RestrictedDataInterceptor } from './guards/restricted-data.interceptor.js';
import { IntegrationsApiPublicApi } from './integrations-api.public-api.js';
import { ApiKeyAuthService } from './services/api-key-auth.service.js';
import { SsrfProtectionService } from './services/ssrf-protection.service.js';
import { WebhookDispatcherService } from './services/webhook-dispatcher.service.js';

@Module({
  imports: [DatabaseModule, AuditModule],
  controllers: [ApiKeysController, WebhooksController, PublicResourcesController],
  providers: [
    ApiKeyAuthService,
    SsrfProtectionService,
    WebhookDispatcherService,
    ApiKeyGuard,
    RestrictedDataInterceptor,
    IntegrationsApiPublicApi,
  ],
  exports: [
    ApiKeyAuthService,
    SsrfProtectionService,
    WebhookDispatcherService,
    IntegrationsApiPublicApi,
  ],
})
export class IntegrationsApiModule {}
