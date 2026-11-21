import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import type { StaffProfileSummary } from './hr.types.js';

export interface UnpaidLeaveSummary {
  staffProfileId: string;
  totalUnpaidDays: number;
  leaveApplications: Array<{
    id: string;
    startDate: string;
    endDate: string;
    totalDays: number;
  }>;
}

export interface HrPublicService {
  getUnpaidLeaveSummary(
    tenantId: string,
    staffProfileId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<UnpaidLeaveSummary>;

  getStaffProfileByTeacherId(
    tenantId: string,
    teacherId: string,
  ): Promise<StaffProfileSummary | null>;
}

@Injectable()
export class HrPublicServiceImpl implements HrPublicService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async getUnpaidLeaveSummary(
    tenantId: string,
    staffProfileId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<UnpaidLeaveSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // Find all approved leave applications for unpaid leave types intersecting the date range
      const applications = await tx.hrLeaveApplication.findMany({
        where: {
          tenantId,
          staffProfileId,
          status: 'APPROVED',
          leaveType: { isPaid: false },
          startDate: { lte: endDate },
          endDate: { gte: startDate },
        },
        include: { leaveType: true },
      });

      const totalUnpaidDays = applications.reduce((sum, app) => sum + app.totalDays, 0);

      return {
        staffProfileId,
        totalUnpaidDays,
        leaveApplications: applications.map((app) => ({
          id: app.id,
          startDate: app.startDate.toISOString().split('T')[0]!,
          endDate: app.endDate.toISOString().split('T')[0]!,
          totalDays: app.totalDays,
        })),
      };
    });
  }

  async getStaffProfileByTeacherId(
    tenantId: string,
    teacherId: string,
  ): Promise<StaffProfileSummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const profile = await tx.hrStaffProfile.findFirst({
        where: { tenantId, teacherId },
      });
      if (!profile) return null;

      return {
        id: profile.id,
        tenantId: profile.tenantId,
        userId: profile.userId,
        teacherId: profile.teacherId,
        employeeId: profile.employeeId,
        employmentType: profile.employmentType,
        department: profile.department,
        designation: profile.designation,
        joiningDate: profile.joiningDate.toISOString().split('T')[0]!,
        confirmationDate: profile.confirmationDate
          ? profile.confirmationDate.toISOString().split('T')[0]
          : null,
        status: profile.status,
        workEmail: profile.workEmail,
        workPhone: profile.workPhone,
        createdAt: profile.createdAt.toISOString(),
        updatedAt: profile.updatedAt.toISOString(),
      };
    });
  }
}
