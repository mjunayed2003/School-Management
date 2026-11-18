import { Inject, Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { KgDiaryService } from './services/kg-diary.service.js';
import { KgMediaService } from './services/kg-media.service.js';
import { KgPickupService } from './services/kg-pickup.service.js';
import type { DailyDiarySummary } from './kg.types.js';

export interface KgPublicService {
  hasActiveMediaConsent(tenantId: string, studentId: string): Promise<boolean>;
  listDiaryEntriesForStudent(
    tenantId: string,
    studentId: string,
    entryDate?: string,
  ): Promise<DailyDiarySummary[]>;
}

@Injectable()
export class KgPublicServiceImpl implements KgPublicService {
  constructor(
    @Inject(KgMediaService)
    private readonly mediaService: KgMediaService,
    @Inject(KgDiaryService)
    private readonly diaryService: KgDiaryService,
    @Inject(KgPickupService)
    private readonly pickupService: KgPickupService,
  ) {}

  async hasActiveMediaConsent(tenantId: string, studentId: string): Promise<boolean> {
    return this.mediaService.hasActiveMediaConsent(tenantId, studentId);
  }

  async listDiaryEntriesForStudent(
    tenantId: string,
    studentId: string,
    entryDate?: string,
  ): Promise<DailyDiarySummary[]> {
    const filter: { studentId: string; entryDate?: string } = { studentId };
    if (entryDate) filter.entryDate = entryDate;

    return this.diaryService.listDiaryEntries(tenantId, filter, {
      tenantId,
      role: 'SUPER_ADMIN',
    } as AuthenticatedPrincipal);
  }
}
