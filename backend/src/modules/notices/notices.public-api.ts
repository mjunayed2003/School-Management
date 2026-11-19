import { Inject, Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { NoticesService } from './services/notices.service.js';
import type { NoticeSummary } from './notices.types.js';

export interface NoticesPublicService {
  getNoticeById(
    tenantId: string,
    noticeId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<NoticeSummary>;

  listActiveNoticesForUser(
    tenantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<NoticeSummary[]>;
}

@Injectable()
export class NoticesPublicServiceImpl implements NoticesPublicService {
  constructor(
    @Inject(NoticesService)
    private readonly noticesService: NoticesService,
  ) {}

  async getNoticeById(
    tenantId: string,
    noticeId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<NoticeSummary> {
    return this.noticesService.getNoticeById(tenantId, noticeId, principal);
  }

  async listActiveNoticesForUser(
    tenantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<NoticeSummary[]> {
    const res = await this.noticesService.listNotices(tenantId, { limit: 50 }, principal);
    return res.data;
  }
}
