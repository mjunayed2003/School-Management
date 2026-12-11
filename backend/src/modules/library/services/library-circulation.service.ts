import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  IssueBookDto,
  RenewBookDto,
  ReportLostBookDto,
  ReturnBookDto,
  SettleLibraryFineDto,
} from '../dto/issue.dto.js';
import type { LibraryIssue, LibraryIssueStatus, Prisma } from '@prisma/client';

const DEFAULT_DAILY_FINE_POISHA = 500n; // 5 BDT per day
const DEFAULT_LOST_PROCESSING_FEE_POISHA = 10000n; // 100 BDT

const STAFF_ISSUE_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'LIBRARIAN',
  'STAFF',
  'ACADEMIC_COORDINATOR',
]);

@Injectable()
export class LibraryCirculationService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Issues a book copy to a library member.
   * CONCURRENCY-SAFE: Atomically transitions copy status from AVAILABLE to ISSUED.
   * If two requests attempt to issue the same copy simultaneously, exactly one succeeds
   * and the second receives a ConflictException.
   */
  async issueBook(
    tenantId: string,
    dto: IssueBookDto,
    principal: AuthenticatedPrincipal,
  ): Promise<LibraryIssue> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify Member
      const member = await tx.libraryMember.findFirst({
        where: { tenantId, id: dto.memberId },
      });

      if (!member) {
        throw new NotFoundException(`Library member ${dto.memberId} not found`);
      }

      if (member.status !== 'ACTIVE') {
        throw new BadRequestException(`Library member is not active (status: ${member.status})`);
      }

      // Concurrency-Safe atomic check and increment of member loan limit
      if (typeof tx.libraryMember?.updateMany === 'function') {
        const memberUpdate = await tx.libraryMember.updateMany({
          where: {
            tenantId,
            id: dto.memberId,
            status: 'ACTIVE',
            issuedBooksCount: { lt: member.maxBooksAllowed },
          },
          data: {
            issuedBooksCount: { increment: 1 },
          },
        });

        if (memberUpdate.count === 0) {
          throw new BadRequestException(
            `Member ${member.cardNumber} has reached the maximum allowed limit of ${member.maxBooksAllowed} issued books`,
          );
        }
      } else {
        if (member.issuedBooksCount >= member.maxBooksAllowed) {
          throw new BadRequestException(
            `Member ${member.cardNumber} has reached the maximum allowed limit of ${member.maxBooksAllowed} issued books`,
          );
        }
        await tx.libraryMember.update({
          where: { tenantId_id: { tenantId, id: dto.memberId } },
          data: { issuedBooksCount: { increment: 1 } },
        });
      }

      // 2. Concurrency-Safe atomic update of copy status
      const updatedCopyCount = await tx.libraryCopy.updateMany({
        where: {
          tenantId,
          id: dto.copyId,
          status: 'AVAILABLE',
        },
        data: {
          status: 'ISSUED',
        },
      });

      if (updatedCopyCount.count === 0) {
        throw new ConflictException(
          'Book copy is not available for issue (it is already issued, reserved, or damaged)',
        );
      }

      const copy = await tx.libraryCopy.findUnique({
        where: { tenantId_id: { tenantId, id: dto.copyId } },
      });

      if (!copy) {
        throw new NotFoundException(`Copy ${dto.copyId} not found`);
      }

      // 3. Compute due date
      const now = new Date();
      const dueDate = new Date(now.getTime() + member.issueDurationDays * 24 * 3600 * 1000);

      // 4. Create Issue record
      const issue = await tx.libraryIssue.create({
        data: {
          tenantId,
          copyId: dto.copyId,
          bookId: copy.bookId,
          memberId: dto.memberId,
          issuedAt: now,
          dueDate,
          renewalCount: 0,
          status: 'ISSUED',
          issuedByUserId: principal.userId,
        },
      });

      // 5. Update book available copies
      await tx.libraryBook.update({
        where: { tenantId_id: { tenantId, id: copy.bookId } },
        data: { availableCopies: { decrement: 1 } },
      });

      // 6. Audit
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'BOOK_ISSUED',
        entityType: 'LIBRARY_ISSUE',
        entityId: issue.id,
        newValues: {
          copyId: dto.copyId,
          memberId: dto.memberId,
          dueDate: dueDate.toISOString(),
        },
      });

      return issue;
    });
  }

  /**
   * Returns an issued book copy, assessing any overdue fines.
   */
  async returnBook(
    tenantId: string,
    dto: ReturnBookDto,
    principal: AuthenticatedPrincipal,
  ): Promise<LibraryIssue> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const issue = await tx.libraryIssue.findFirst({
        where: { tenantId, id: dto.issueId },
        include: { copy: true, member: true },
      });

      if (!issue) {
        throw new NotFoundException(`Issue record ${dto.issueId} not found`);
      }

      if (issue.status !== 'ISSUED' && issue.status !== 'OVERDUE') {
        throw new BadRequestException(`Cannot return book in status ${issue.status}`);
      }

      const now = new Date();

      // Calculate fine if overdue
      const fineRule = await tx.libraryFineRule.findFirst({
        where: { tenantId },
      });

      const dailyRate = fineRule?.dailyFineMinorUnits ?? DEFAULT_DAILY_FINE_POISHA;
      const graceDays = fineRule?.gracePeriodDays ?? 0;

      let fineAmount = 0n;
      if (now > issue.dueDate) {
        const diffMs = now.getTime() - issue.dueDate.getTime();
        const overdueDays = Math.floor(diffMs / (24 * 3600 * 1000));
        const billableDays = Math.max(0, overdueDays - graceDays);
        fineAmount = BigInt(billableDays) * dailyRate;
      }

      // Update copy condition and status
      const isDamaged = dto.isDamaged ?? false;
      await tx.libraryCopy.update({
        where: { tenantId_id: { tenantId, id: issue.copyId } },
        data: {
          status: isDamaged ? 'DAMAGED' : 'AVAILABLE',
          ...(dto.damageNotes ? { damageNotes: dto.damageNotes } : {}),
        },
      });

      // Update issue record
      const updatedIssue = await tx.libraryIssue.update({
        where: { tenantId_id: { tenantId, id: dto.issueId } },
        data: {
          status: 'RETURNED',
          returnedAt: now,
          returnedByUserId: principal.userId,
          fineAmount,
          remarks: dto.damageNotes ?? null,
        },
      });

      // Decrement member's issued books count
      await tx.libraryMember.update({
        where: { tenantId_id: { tenantId, id: issue.memberId } },
        data: {
          issuedBooksCount: {
            decrement: issue.member.issuedBooksCount > 0 ? 1 : 0,
          },
        },
      });

      // Increment available copies for book if not damaged
      if (!isDamaged) {
        await tx.libraryBook.update({
          where: { tenantId_id: { tenantId, id: issue.bookId } },
          data: { availableCopies: { increment: 1 } },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'BOOK_RETURNED',
        entityType: 'LIBRARY_ISSUE',
        entityId: issue.id,
        newValues: {
          fineAmount: fineAmount.toString(),
          isDamaged,
        },
      });

      return updatedIssue;
    });
  }

  /**
   * Renews an issued book, extending its due date. Max 2 renewals allowed.
   */
  async renewBook(
    tenantId: string,
    dto: RenewBookDto,
    principal: AuthenticatedPrincipal,
  ): Promise<LibraryIssue> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const issue = await tx.libraryIssue.findFirst({
        where: { tenantId, id: dto.issueId },
        include: { member: true },
      });

      if (!issue) {
        throw new NotFoundException(`Issue record ${dto.issueId} not found`);
      }

      if (issue.status !== 'ISSUED') {
        throw new BadRequestException(`Cannot renew book with status ${issue.status}`);
      }

      if (issue.renewalCount >= 2) {
        throw new BadRequestException('Maximum renewal limit (2 times) reached for this loan');
      }

      const newDueDate = new Date(
        issue.dueDate.getTime() + issue.member.issueDurationDays * 24 * 3600 * 1000,
      );

      const updated = await tx.libraryIssue.update({
        where: { tenantId_id: { tenantId, id: dto.issueId } },
        data: {
          dueDate: newDueDate,
          renewalCount: { increment: 1 },
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'BOOK_RENEWED',
        entityType: 'LIBRARY_ISSUE',
        entityId: issue.id,
        newValues: {
          renewalCount: updated.renewalCount,
          newDueDate: newDueDate.toISOString(),
        },
      });

      return updated;
    });
  }

  /**
   * Reports an issued book copy as lost, assessing replacement cost and processing fee.
   */
  async reportLostBook(
    tenantId: string,
    dto: ReportLostBookDto,
    principal: AuthenticatedPrincipal,
  ): Promise<LibraryIssue> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const issue = await tx.libraryIssue.findFirst({
        where: { tenantId, id: dto.issueId },
        include: { book: true, member: true },
      });

      if (!issue) {
        throw new NotFoundException(`Issue record ${dto.issueId} not found`);
      }

      if (issue.status !== 'ISSUED' && issue.status !== 'OVERDUE') {
        throw new BadRequestException(`Cannot mark book lost in status ${issue.status}`);
      }

      const fineRule = await tx.libraryFineRule.findFirst({
        where: { tenantId },
      });
      const processingFee = fineRule?.lostProcessingFee ?? DEFAULT_LOST_PROCESSING_FEE_POISHA;
      const totalLostCharge = issue.book.price + processingFee;

      // Update copy
      await tx.libraryCopy.update({
        where: { tenantId_id: { tenantId, id: issue.copyId } },
        data: {
          status: 'LOST',
          lostAt: new Date(),
        },
      });

      // Update issue
      const updated = await tx.libraryIssue.update({
        where: { tenantId_id: { tenantId, id: dto.issueId } },
        data: {
          status: 'LOST',
          lostDamageCharge: totalLostCharge,
          remarks: dto.remarks ?? 'Reported lost by member',
        },
      });

      // Decrement member's issued books count
      await tx.libraryMember.update({
        where: { tenantId_id: { tenantId, id: issue.memberId } },
        data: {
          issuedBooksCount: {
            decrement: issue.member.issuedBooksCount > 0 ? 1 : 0,
          },
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'BOOK_REPORTED_LOST',
        entityType: 'LIBRARY_ISSUE',
        entityId: issue.id,
        newValues: {
          lostDamageCharge: totalLostCharge.toString(),
        },
      });

      return updated;
    });
  }

  /**
   * Settles or waives an assessed overdue fine or lost-book damage charge.
   */
  async settleFine(
    tenantId: string,
    dto: SettleLibraryFineDto,
    principal: AuthenticatedPrincipal,
  ): Promise<LibraryIssue> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const issue = await tx.libraryIssue.findFirst({
        where: { tenantId, id: dto.issueId },
      });

      if (!issue) {
        throw new NotFoundException(`Issue record ${dto.issueId} not found`);
      }

      const totalCharge = issue.fineAmount + issue.lostDamageCharge;
      if (totalCharge <= 0n) {
        throw new BadRequestException('No fine or damage charge is assessed on this issue');
      }

      if (issue.finePaid || issue.fineWaived) {
        throw new BadRequestException('Fine for this issue is already settled or waived');
      }

      const isWaive = dto.action === 'WAIVE';
      const updated = await tx.libraryIssue.update({
        where: { tenantId_id: { tenantId, id: dto.issueId } },
        data: {
          finePaid: !isWaive,
          fineWaived: isWaive,
          ...(dto.remarks ? { remarks: dto.remarks } : {}),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: isWaive ? 'LIBRARY_FINE_WAIVED' : 'LIBRARY_FINE_PAID',
        entityType: 'LIBRARY_ISSUE',
        entityId: issue.id,
        newValues: {
          action: dto.action,
          amountMinorUnits: totalCharge.toString(),
          remarks: dto.remarks ?? null,
        },
      });

      return updated;
    });
  }

  /**
   * Lists issues with full book, copy, and member profile context (paginated).
   * Non-librarian callers (e.g. student/teacher) are strictly scoped to their own membership.
   */
  async listIssues(
    tenantId: string,
    filter?: {
      memberId?: string | undefined;
      status?: string | undefined;
      q?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
    principal?: AuthenticatedPrincipal,
  ): Promise<{ data: LibraryIssue[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, filter?.page ?? 1);
    const limit = Math.min(100, Math.max(1, filter?.limit ?? 50));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.LibraryIssueWhereInput = { tenantId };

      if (principal && !STAFF_ISSUE_ROLES.has(principal.role)) {
        const ownMember = await tx.libraryMember.findFirst({
          where: {
            tenantId,
            OR: [
              { student: { userId: principal.userId } },
              { teacher: { userId: principal.userId } },
            ],
          },
          select: { id: true },
        });
        if (!ownMember) {
          return { data: [], total: 0, page, limit };
        }
        where.memberId = ownMember.id;
      } else if (filter?.memberId) {
        where.memberId = filter.memberId;
      }

      if (filter?.status) where.status = filter.status as LibraryIssueStatus;

      if (filter?.q?.trim()) {
        const search = filter.q.trim();
        where.OR = [
          { book: { title: { contains: search, mode: 'insensitive' } } },
          { copy: { barcode: { contains: search, mode: 'insensitive' } } },
          { member: { cardNumber: { contains: search, mode: 'insensitive' } } },
          { member: { student: { nameEn: { contains: search, mode: 'insensitive' } } } },
          { member: { teacher: { nameEn: { contains: search, mode: 'insensitive' } } } },
        ];
      }

      const [data, total] = await Promise.all([
        tx.libraryIssue.findMany({
          where,
          include: {
            book: { select: { id: true, title: true, titleBn: true, author: true } },
            copy: { select: { id: true, barcode: true, status: true, condition: true } },
            member: {
              include: {
                student: { select: { id: true, nameEn: true, nameBn: true, studentCode: true } },
                teacher: { select: { id: true, nameEn: true, nameBn: true, designation: true } },
              },
            },
          },
          orderBy: { issuedAt: 'desc' },
          skip,
          take: limit,
        }),
        tx.libraryIssue.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }
}
