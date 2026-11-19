import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../core/database/tenant-db.service.js';

export interface LibraryMemberStatusSummary {
  memberId: string;
  cardNumber: string;
  status: string;
  issuedBooksCount: number;
  hasOverdueBooks: boolean;
  totalPendingFineMinorUnits: bigint;
}

export interface LibraryPublicService {
  getStudentLibraryStatus(
    tenantId: string,
    studentId: string,
  ): Promise<LibraryMemberStatusSummary | null>;

  getTeacherLibraryStatus(
    tenantId: string,
    teacherId: string,
  ): Promise<LibraryMemberStatusSummary | null>;
}

@Injectable()
export class LibraryPublicServiceImpl implements LibraryPublicService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async getStudentLibraryStatus(
    tenantId: string,
    studentId: string,
  ): Promise<LibraryMemberStatusSummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const member = await tx.libraryMember.findFirst({
        where: { tenantId, studentId },
        include: {
          issues: {
            where: { status: 'ISSUED' },
          },
        },
      });

      if (!member) return null;

      const now = new Date();
      const hasOverdue = member.issues.some((i) => i.dueDate < now);

      const unpaidIssues = await tx.libraryIssue.findMany({
        where: { tenantId, memberId: member.id, finePaid: false, fineWaived: false },
        select: { fineAmount: true, lostDamageCharge: true },
      });

      const totalPendingFine = unpaidIssues.reduce(
        (acc, item) => acc + item.fineAmount + item.lostDamageCharge,
        0n,
      );

      return {
        memberId: member.id,
        cardNumber: member.cardNumber,
        status: member.status,
        issuedBooksCount: member.issuedBooksCount,
        hasOverdueBooks: hasOverdue,
        totalPendingFineMinorUnits: totalPendingFine,
      };
    });
  }

  async getTeacherLibraryStatus(
    tenantId: string,
    teacherId: string,
  ): Promise<LibraryMemberStatusSummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const member = await tx.libraryMember.findFirst({
        where: { tenantId, teacherId },
        include: {
          issues: {
            where: { status: 'ISSUED' },
          },
        },
      });

      if (!member) return null;

      const now = new Date();
      const hasOverdue = member.issues.some((i) => i.dueDate < now);

      const unpaidIssues = await tx.libraryIssue.findMany({
        where: { tenantId, memberId: member.id, finePaid: false, fineWaived: false },
        select: { fineAmount: true, lostDamageCharge: true },
      });

      const totalPendingFine = unpaidIssues.reduce(
        (acc, item) => acc + item.fineAmount + item.lostDamageCharge,
        0n,
      );

      return {
        memberId: member.id,
        cardNumber: member.cardNumber,
        status: member.status,
        issuedBooksCount: member.issuedBooksCount,
        hasOverdueBooks: hasOverdue,
        totalPendingFineMinorUnits: totalPendingFine,
      };
    });
  }
}
