import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import { I18nService } from '../../core/i18n/i18n.service.js';
import { ArabicTextUtil } from './utils/arabic-text.util.js';

@Injectable()
export class MadrasaPublicApi {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(I18nService)
    private readonly i18nService: I18nService,
  ) {}

  /**
   * Checks if a student is currently an active resident in the hostel.
   */
  async isStudentResident(tenantId: string, studentId: string): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const activeAlloc = await tx.hostelBedAllocation.findFirst({
        where: {
          tenantId,
          studentId,
          status: 'ACTIVE',
          vacatedAt: null,
        },
      });
      return !!activeAlloc;
    });
  }

  /**
   * Retrieves a student's active hostel bed and room details.
   */
  async getStudentHostelDetails(tenantId: string, studentId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const activeAlloc = await tx.hostelBedAllocation.findFirst({
        where: {
          tenantId,
          studentId,
          status: 'ACTIVE',
          vacatedAt: null,
        },
        include: {
          bed: {
            include: {
              room: {
                include: {
                  building: true,
                },
              },
            },
          },
        },
      });

      if (!activeAlloc) return null;

      return {
        allocationId: activeAlloc.id,
        bedNumber: activeAlloc.bed.bedNumber,
        roomNumber: activeAlloc.bed.room.roomNumber,
        buildingName: activeAlloc.bed.room.building.nameBn,
        monthlyFeeMinor: activeAlloc.bed.room.monthlyFeeMinor,
        allocatedAt: activeAlloc.allocatedAt.toISOString(),
      };
    });
  }

  /**
   * Retrieves summary of a student's Hifz memorization progress.
   */
  async getStudentHifzSummary(tenantId: string, studentId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const latestRecord = await tx.madrasaHifzRecord.findFirst({
        where: { tenantId, studentId },
        orderBy: { recordDate: 'desc' },
      });

      const milestoneCount = await tx.madrasaHifzMilestone.count({
        where: { tenantId, studentId },
      });

      return {
        currentPara: latestRecord?.sabaqPara ?? 1,
        latestRating: latestRecord?.sabaqRating ?? null,
        milestonesAchieved: milestoneCount,
        lastRecordDate: latestRecord?.recordDate.toISOString().split('T')[0] ?? null,
      };
    });
  }

  /**
   * Converts a Gregorian date into tabular Hijri representation.
   */
  getHijriDate(date: Date | string) {
    return this.i18nService.gregorianToHijri(date);
  }

  /**
   * Normalizes Arabic text while preserving diacritics.
   */
  normalizeArabic(text: string) {
    return ArabicTextUtil.normalizePreservingDiacritics(text);
  }
}
