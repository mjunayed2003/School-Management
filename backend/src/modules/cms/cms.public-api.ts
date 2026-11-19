import { Injectable } from '@nestjs/common';
import { CmsCacheService } from './services/cms-cache.service.js';
import { CmsDomainService } from './services/cms-domain.service.js';
import { CmsPublicService } from './services/cms-public.service.js';

export abstract class CmsPublicApi {
  abstract resolveTenantIdFromHost(hostHeader?: string): Promise<string>;
  abstract invalidateTenantCache(tenantId: string): void;
}

@Injectable()
export class CmsPublicApiImpl implements CmsPublicApi {
  constructor(
    private readonly publicService: CmsPublicService,
    private readonly cacheService: CmsCacheService,
    private readonly domainService: CmsDomainService,
  ) {}

  async resolveTenantIdFromHost(hostHeader?: string): Promise<string> {
    return this.publicService.resolveTenantIdFromHost(hostHeader);
  }

  invalidateTenantCache(tenantId: string): void {
    this.cacheService.invalidate(tenantId);
  }
}
