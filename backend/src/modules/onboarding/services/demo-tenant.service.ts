import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { ONBOARDING_AUDIT_ACTIONS } from '../onboarding.constants.js';
import { OnboardingEventBusService } from '../events/onboarding-event-bus.service.js';
import { DemoTenantResetEvent } from '../events/onboarding.events.js';

@Injectable()
export class DemoTenantService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(OnboardingEventBusService)
    private readonly eventBus: OnboardingEventBusService,
  ) {}

  /**
   * Asserts whether a tenant is marked as a demo sandbox.
   */
  async isDemoTenant(tenantId: string): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: { isDemo: true },
      });
      return tenant?.isDemo ?? false;
    });
  }

  /**
   * Safety guard to prevent real outbound SMS from demo sandboxes.
   * Throws ForbiddenException if a real SMS gateway invocation is attempted.
   */
  async assertSmsDispatchAllowed(tenantId: string, isRealGateway = true): Promise<void> {
    const isDemo = await this.isDemoTenant(tenantId);
    if (isDemo && isRealGateway) {
      throw new ForbiddenException(
        'Real SMS dispatch is strictly blocked for demo/sandbox tenants. Only simulated or fake delivery is permitted.',
      );
    }
  }

  /**
   * Safety guard to prevent real payment charges on demo sandboxes.
   * Throws ForbiddenException if a real payment gateway invocation is attempted.
   */
  async assertPaymentChargeAllowed(tenantId: string, isLivePaymentGateway = true): Promise<void> {
    const isDemo = await this.isDemoTenant(tenantId);
    if (isDemo && isLivePaymentGateway) {
      throw new ForbiddenException(
        'Real payment gateway transactions are strictly blocked for demo/sandbox tenants. Only mock transactions are permitted.',
      );
    }
  }

  /**
   * Auto-resets a demo tenant: wipes dynamic records and re-seeds clean dummy dataset.
   * Strictly guarded: will refuse to run on any tenant where isDemo !== true.
   */
  async resetDemoTenant(tenantId: string, actorUserId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
      });

      if (!tenant) {
        throw new NotFoundException('Tenant not found');
      }

      if (!tenant.isDemo) {
        throw new ForbiddenException(
          'Security Violation: Reset operation can only be executed on demo/sandbox tenants (is_demo = true). Real production tenants cannot be reset.',
        );
      }

      // 1. Clean dynamic demo records (in dependency order)
      await tx.studentLedgerEntry.deleteMany({ where: { tenantId } });
      await tx.invoiceLine.deleteMany({ where: { tenantId } });
      await tx.invoice.deleteMany({ where: { tenantId } });
      await tx.studentAttendanceRecord.deleteMany({ where: { tenantId } });
      await tx.staffAttendanceRecord.deleteMany({ where: { tenantId } });
      await tx.studentEnrollment.deleteMany({ where: { tenantId } });
      await tx.student.deleteMany({ where: { tenantId } });
      await tx.guardian.deleteMany({ where: { tenantId } });
      await tx.sectionSubjectTeacher.deleteMany({ where: { tenantId } });
      await tx.teacher.deleteMany({ where: { tenantId } });
      await tx.section.deleteMany({ where: { tenantId } });
      await tx.subject.deleteMany({ where: { tenantId } });
      await tx.level.deleteMany({ where: { tenantId } });
      await tx.shift.deleteMany({ where: { tenantId } });
      await tx.academicYear.deleteMany({ where: { tenantId } });

      // 2. Re-seed clean standardized demo academic year
      const year = await tx.academicYear.create({
        data: {
          tenantId,
          name: 'Academic Year 2026 (Demo)',
          startDate: new Date('2026-01-01'),
          endDate: new Date('2026-12-31'),
          status: 'ACTIVE',
        },
      });

      // 3. Re-seed default Shift
      const shift = await tx.shift.create({
        data: {
          tenantId,
          name: 'Morning Shift (Demo)',
          startTime: '08:00',
          endTime: '13:00',
        },
      });

      // 4. Re-seed sample levels & sections
      const class6 = await tx.level.create({
        data: {
          tenantId,
          name: 'Class 6 (Demo)',
          nameBn: 'ষষ্ঠ শ্রেণি',
          code: 'CLS-6',
          orderIndex: 6,
        },
      });

      const sectionA = await tx.section.create({
        data: {
          tenantId,
          levelId: class6.id,
          shiftId: shift.id,
          academicYearId: year.id,
          name: 'Section A (Padma)',
          capacity: 40,
        },
      });

      // 5. Re-seed demo dummy students
      const demoStudents = [
        { code: 'DEMO-STU-001', nameEn: 'Rahim Uddin', nameBn: 'রহিম উদ্দিন', roll: '1' },
        { code: 'DEMO-STU-002', nameEn: 'Fatima Begum', nameBn: 'ফাতিমা বেগম', roll: '2' },
        { code: 'DEMO-STU-003', nameEn: 'Tanvir Hossain', nameBn: 'তানভীর হোসেন', roll: '3' },
      ];

      for (const ds of demoStudents) {
        const student = await tx.student.create({
          data: {
            tenantId,
            studentCode: ds.code,
            nameEn: ds.nameEn,
            nameBn: ds.nameBn,
            gender: 'MALE',
            dateOfBirth: new Date('2014-05-10'),
            birthRegNo: '20141234567890123',
            birthRegNoBidx: 'mock_bidx',
            status: 'ACTIVE',
          },
        });

        await tx.studentEnrollment.create({
          data: {
            tenantId,
            studentId: student.id,
            sectionId: sectionA.id,
            levelId: class6.id,
            academicYearId: year.id,
            rollNumber: ds.roll,
            status: 'ACTIVE',
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: actorUserId,
        action: ONBOARDING_AUDIT_ACTIONS.DEMO_RESET,
        entityType: 'tenants',
        entityId: tenantId,
        newValues: { resetAt: new Date(), isDemo: true, reseededStudents: demoStudents.length },
      });

      this.eventBus.emitDemoReset(new DemoTenantResetEvent(tenantId, actorUserId));

      return {
        success: true,
        tenantId,
        isDemo: true,
        message: 'Demo sandbox successfully reset and re-seeded with standardized demo dataset.',
        seededAcademicYearId: year.id,
        seededStudentsCount: demoStudents.length,
      };
    });
  }

  /**
   * Lists all isolated demo sandbox tenants for Super Admin console.
   */
  async listDemoTenants(actorId: string, limit = 50) {
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));

    return this.tenantDb.runPlatform(
      { reason: 'Platform: List isolated demo sandbox tenants', actorId },
      async (tx) => {
        const demos = await tx.tenant.findMany({
          where: { isDemo: true, deletedAt: null },
          take: safeLimit,
          orderBy: { updatedAt: 'desc' },
          select: {
            id: true,
            name: true,
            nameBn: true,
            subdomain: true,
            institutionType: true,
            updatedAt: true,
            _count: {
              select: {
                students: true,
              },
            },
          },
        });

        return demos.map((d) => ({
          tenantId: d.id,
          nameBn: d.nameBn || d.name,
          subdomain: d.subdomain,
          type: d.institutionType,
          lastResetAt: d.updatedAt.toISOString(),
          studentsCount: d._count.students,
          isIsolatedSandbox: true,
        }));
      },
    );
  }
}
