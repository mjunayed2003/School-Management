import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import {
  CreateExamSchema,
  CreateExamScheduleSchema,
  type CreateExamDto,
  type CreateExamScheduleDto,
} from '../dto/exams.dto.js';
import type { ExamComponentDistribution } from '../exams.types.js';

@Injectable()
export class ExamSetupService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async createExam(tenantId: string, dto: CreateExamDto, principal: AuthenticatedPrincipal) {
    const parsed = CreateExamSchema.parse(dto);
    const startDate = new Date(parsed.startDate);
    const endDate = new Date(parsed.endDate);

    if (endDate < startDate) {
      throw new BadRequestException('End date cannot be earlier than start date');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify academic year exists
      const year = await tx.academicYear.findUnique({
        where: { tenantId_id: { tenantId, id: parsed.academicYearId } },
      });
      if (!year) {
        throw new NotFoundException('Academic year not found');
      }

      // 2. Verify grading policy exists
      const policy = await tx.gradingPolicy.findUnique({
        where: { tenantId_id: { tenantId, id: parsed.gradingPolicyId } },
      });
      if (!policy) {
        throw new NotFoundException('Grading policy not found');
      }

      // 3. Create exam
      const exam = await tx.exam.create({
        data: {
          tenantId,
          academicYearId: parsed.academicYearId,
          termId: parsed.termId ?? null,
          name: parsed.name,
          examType: parsed.examType,
          startDate,
          endDate,
          gradingPolicyId: parsed.gradingPolicyId,
          status: 'DRAFT',
          description: parsed.description ?? null,
        },
      });

      // 4. Audit Log
      const lastAudit = await tx.auditLog.findFirst({
        where: { tenantId },
        orderBy: { sequenceNumber: 'desc' },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: principal.userId,
          action: 'EXAM_CREATED',
          entityType: 'Exam',
          entityId: exam.id,
          newValues: { name: exam.name, examType: exam.examType },
          ipAddress: '127.0.0.1',
          sequenceNumber: (lastAudit?.sequenceNumber ?? 0n) + 1n,
          hash: `audit-exam-${exam.id}-${Date.now()}`,
        },
      });

      return exam;
    });
  }

  async listExams(tenantId: string, academicYearId?: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.exam.findMany({
        where: {
          tenantId,
          ...(academicYearId ? { academicYearId } : {}),
        },
        include: {
          academicYear: true,
          term: true,
          gradingPolicy: true,
          _count: {
            select: {
              schedules: true,
              results: true,
            },
          },
        },
        orderBy: { startDate: 'desc' },
      });
    });
  }

  async getExamById(tenantId: string, examId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const exam = await tx.exam.findUnique({
        where: { tenantId_id: { tenantId, id: examId } },
        include: {
          academicYear: true,
          term: true,
          gradingPolicy: true,
          schedules: {
            include: {
              subject: true,
              level: true,
              section: true,
            },
            orderBy: [{ examDate: 'asc' }, { startTime: 'asc' }],
          },
        },
      });

      if (!exam) {
        throw new NotFoundException('Exam not found');
      }

      return exam;
    });
  }

  async createExamSchedule(
    tenantId: string,
    dto: CreateExamScheduleDto,
    principal: AuthenticatedPrincipal,
  ) {
    const parsed = CreateExamScheduleSchema.parse(dto);

    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify exam exists and is not already completed/published
      const exam = await tx.exam.findUnique({
        where: { tenantId_id: { tenantId, id: parsed.examId } },
      });
      if (!exam) {
        throw new NotFoundException('Exam not found');
      }

      if (exam.status === 'COMPLETED') {
        throw new BadRequestException(
          'Immutability violation: Cannot add schedules to a completed examination',
        );
      }

      const publishedCount = await tx.examResult.count({
        where: { tenantId, examId: parsed.examId, isPublished: true },
      });
      if (publishedCount > 0) {
        throw new BadRequestException(
          'Immutability violation: Cannot add schedules to an examination with already published results',
        );
      }

      // 2. Verify level & subject
      const level = await tx.level.findUnique({
        where: { tenantId_id: { tenantId, id: parsed.levelId } },
      });
      if (!level) {
        throw new NotFoundException('Level not found');
      }

      const subject = await tx.subject.findUnique({
        where: { tenantId_id: { tenantId, id: parsed.subjectId } },
      });
      if (!subject) {
        throw new NotFoundException('Subject not found');
      }

      if (parsed.sectionId) {
        const section = await tx.section.findUnique({
          where: { tenantId_id: { tenantId, id: parsed.sectionId } },
        });
        if (!section) {
          throw new NotFoundException('Section not found');
        }
      }

      // 3. Resolve marks distribution
      let distribution = parsed.marksDistribution;
      if (!distribution || distribution.length === 0) {
        // Attempt to load from LevelSubject
        const levelSub = await tx.levelSubject.findFirst({
          where: {
            tenantId,
            levelId: parsed.levelId,
            subjectId: parsed.subjectId,
          },
        });

        if (levelSub && levelSub.marksDistribution) {
          const parsedDist = levelSub.marksDistribution as unknown as ExamComponentDistribution[];
          if (Array.isArray(parsedDist) && parsedDist.length > 0) {
            distribution = parsedDist;
          }
        }
      }

      // Default single written component if none configured
      if (!distribution || distribution.length === 0) {
        distribution = [
          {
            id: 'theory',
            name: 'Theory / Written',
            maxMarks: parsed.maxMarks,
            passMarks: parsed.passMarks,
          },
        ];
      }

      // Validate total component maxMarks matches schedule maxMarks
      const totalCompMarks = distribution.reduce((sum, item) => sum + item.maxMarks, 0);
      if (totalCompMarks !== parsed.maxMarks) {
        throw new BadRequestException(
          `Sum of component max marks (${totalCompMarks / 100}) does not match schedule max marks (${parsed.maxMarks / 100})`,
        );
      }

      const schedule = await tx.examSchedule.create({
        data: {
          tenantId,
          examId: parsed.examId,
          levelId: parsed.levelId,
          sectionId: parsed.sectionId ?? null,
          subjectId: parsed.subjectId,
          examDate: new Date(parsed.examDate),
          startTime: parsed.startTime,
          endTime: parsed.endTime,
          roomNumber: parsed.roomNumber ?? null,
          maxMarks: parsed.maxMarks,
          passMarks: parsed.passMarks,
          marksDistribution: distribution as unknown as Prisma.InputJsonValue,
        },
      });

      // Audit Log
      const lastAudit = await tx.auditLog.findFirst({
        where: { tenantId },
        orderBy: { sequenceNumber: 'desc' },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: principal.userId,
          action: 'EXAM_SCHEDULE_CREATED',
          entityType: 'ExamSchedule',
          entityId: schedule.id,
          newValues: {
            examId: schedule.examId,
            subjectId: schedule.subjectId,
            date: parsed.examDate,
          },
          ipAddress: '127.0.0.1',
          sequenceNumber: (lastAudit?.sequenceNumber ?? 0n) + 1n,
          hash: `audit-schedule-${schedule.id}-${Date.now()}`,
        },
      });

      return schedule;
    });
  }

  async listExamSchedules(tenantId: string, examId: string, levelId?: string, sectionId?: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.examSchedule.findMany({
        where: {
          tenantId,
          examId,
          ...(levelId ? { levelId } : {}),
          ...(sectionId ? { sectionId } : {}),
        },
        include: {
          subject: true,
          level: true,
          section: true,
          submissions: true,
        },
        orderBy: [{ examDate: 'asc' }, { startTime: 'asc' }],
      });
    });
  }
}
