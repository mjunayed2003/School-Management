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
import type { RegisterLibraryMemberDto } from '../dto/member.dto.js';
import type { LibraryMember } from '@prisma/client';

@Injectable()
export class LibraryMemberService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async registerMember(
    tenantId: string,
    dto: RegisterLibraryMemberDto,
    principal: AuthenticatedPrincipal,
  ): Promise<LibraryMember> {
    return this.tenantDb.run(tenantId, async (tx) => {
      let cardNumber = dto.cardNumber;

      if (dto.memberType === 'STUDENT') {
        if (!dto.studentId)
          throw new BadRequestException('studentId is required for student members');
        const student = await tx.student.findFirst({
          where: { tenantId, id: dto.studentId },
        });
        if (!student) throw new NotFoundException(`Student ${dto.studentId} not found`);

        const existing = await tx.libraryMember.findFirst({
          where: { tenantId, studentId: dto.studentId },
        });
        if (existing)
          throw new ConflictException('Student is already registered as a library member');

        if (!cardNumber) {
          cardNumber = `LIB-S-${student.studentCode}`;
        }
      } else if (dto.memberType === 'STAFF') {
        if (!dto.teacherId)
          throw new BadRequestException('teacherId is required for staff members');
        const teacher = await tx.teacher.findFirst({
          where: { tenantId, id: dto.teacherId },
        });
        if (!teacher) throw new NotFoundException(`Staff ${dto.teacherId} not found`);

        const existing = await tx.libraryMember.findFirst({
          where: { tenantId, teacherId: dto.teacherId },
        });
        if (existing)
          throw new ConflictException('Staff member is already registered as a library member');

        if (!cardNumber) {
          cardNumber = `LIB-T-${dto.teacherId.slice(0, 6).toUpperCase()}`;
        }
      } else {
        if (!cardNumber) {
          cardNumber = `LIB-EXT-${Date.now().toString().slice(-6)}`;
        }
      }

      // Check card number uniqueness
      const existingCard = await tx.libraryMember.findUnique({
        where: { tenantId_cardNumber: { tenantId, cardNumber } },
      });
      if (existingCard) {
        throw new ConflictException(`Card number ${cardNumber} is already assigned`);
      }

      // Set member type limits
      const isStaff = dto.memberType === 'STAFF';
      const maxBooks = dto.maxBooksAllowed ?? (isStaff ? 5 : 2);
      const durationDays = dto.issueDurationDays ?? (isStaff ? 30 : 14);

      const member = await tx.libraryMember.create({
        data: {
          tenantId,
          memberType: dto.memberType,
          studentId: dto.studentId ?? null,
          teacherId: dto.teacherId ?? null,
          cardNumber,
          maxBooksAllowed: maxBooks,
          issueDurationDays: durationDays,
          status: 'ACTIVE',
          issuedBooksCount: 0,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LIBRARY_MEMBER_REGISTERED',
        entityType: 'LIBRARY_MEMBER',
        entityId: member.id,
        newValues: {
          memberType: member.memberType,
          cardNumber: member.cardNumber,
          maxBooks,
        },
      });

      return member;
    });
  }

  async getMember(tenantId: string, memberId: string): Promise<LibraryMember> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const member = await tx.libraryMember.findFirst({
        where: { tenantId, id: memberId },
        include: {
          student: true,
          teacher: true,
          issues: {
            where: { status: 'ISSUED' },
            include: { book: true, copy: true },
          },
        },
      });

      if (!member) {
        throw new NotFoundException(`Member ${memberId} not found`);
      }

      return member;
    });
  }

  async listMembers(tenantId: string): Promise<LibraryMember[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.libraryMember.findMany({
        where: { tenantId },
        include: { student: true, teacher: true },
        orderBy: { createdAt: 'desc' },
      });
    });
  }
}
