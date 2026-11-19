import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import type {
  CreateCourseOfferingDto,
  QueryCourseOfferingsDto,
  UpdateCourseOfferingDto,
} from '../dto/course-offering.dto.js';

@Injectable()
export class CourseOfferingService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async createCourseOffering(tenantId: string, dto: CreateCourseOfferingDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const course = await tx.curriculumCourse.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: dto.curriculumCourseId,
          },
        },
      });

      if (!course) {
        throw new NotFoundException(
          `Curriculum course with ID ${dto.curriculumCourseId} not found`,
        );
      }

      const existing = await tx.courseOffering.findUnique({
        where: {
          tenantId_academicYearId_termCode_curriculumCourseId_sectionName: {
            tenantId,
            academicYearId: dto.academicYearId,
            termCode: dto.termCode.trim().toUpperCase(),
            curriculumCourseId: dto.curriculumCourseId,
            sectionName: (dto.sectionName ?? 'A').trim().toUpperCase(),
          },
        },
      });

      if (existing) {
        throw new ConflictException(
          `Section ${dto.sectionName ?? 'A'} for course ${course.courseCode} in term ${dto.termCode} already exists`,
        );
      }

      return tx.courseOffering.create({
        data: {
          tenantId,
          academicYearId: dto.academicYearId,
          termCode: dto.termCode.trim().toUpperCase(),
          curriculumCourseId: dto.curriculumCourseId,
          sectionName: (dto.sectionName ?? 'A').trim().toUpperCase(),
          teacherId: dto.teacherId ?? null,
          capacity: dto.capacity ?? 40,
          enrolledCount: 0,
          status: 'OPEN',
        },
        include: {
          curriculumCourse: true,
        },
      });
    });
  }

  async updateCourseOffering(tenantId: string, offeringId: string, dto: UpdateCourseOfferingDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const offering = await tx.courseOffering.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: offeringId,
          },
        },
      });

      if (!offering) {
        throw new NotFoundException(`Course offering with ID ${offeringId} not found`);
      }

      if (dto.capacity !== undefined && dto.capacity < offering.enrolledCount) {
        throw new ConflictException(
          `Cannot reduce capacity to ${dto.capacity} below currently enrolled students count of ${offering.enrolledCount}`,
        );
      }

      return tx.courseOffering.update({
        where: {
          tenantId_id: {
            tenantId,
            id: offeringId,
          },
        },
        data: {
          teacherId: dto.teacherId !== undefined ? (dto.teacherId ?? null) : offering.teacherId,
          capacity: dto.capacity !== undefined ? dto.capacity : offering.capacity,
          status: dto.status !== undefined ? dto.status : offering.status,
        },
        include: {
          curriculumCourse: true,
        },
      });
    });
  }

  async listCourseOfferings(tenantId: string, query?: QueryCourseOfferingsDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.courseOffering.findMany({
        where: {
          tenantId,
          ...(query?.termCode ? { termCode: query.termCode.trim().toUpperCase() } : {}),
          ...(query?.curriculumCourseId ? { curriculumCourseId: query.curriculumCourseId } : {}),
          ...(query?.academicYearId ? { academicYearId: query.academicYearId } : {}),
        },
        include: {
          curriculumCourse: true,
        },
        orderBy: [{ termCode: 'desc' }, { sectionName: 'asc' }],
      });
    });
  }

  async getCourseOfferingById(tenantId: string, offeringId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const offering = await tx.courseOffering.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: offeringId,
          },
        },
        include: {
          curriculumCourse: {
            include: {
              prerequisites: true,
            },
          },
        },
      });

      if (!offering) {
        throw new NotFoundException(`Course offering with ID ${offeringId} not found`);
      }

      return offering;
    });
  }

  async reserveSeat(tenantId: string, offeringId: string, externalTx?: TenantTx) {
    const execute = async (tx: TenantTx) => {
      const updatedRows = await tx.$executeRaw(
        Prisma.sql`
          UPDATE "course_offerings"
          SET "enrolled_count" = "enrolled_count" + 1,
              "updated_at" = CURRENT_TIMESTAMP
          WHERE "id" = ${offeringId}::uuid
            AND "tenant_id" = ${tenantId}::uuid
            AND "enrolled_count" < "capacity"
            AND "status" = 'OPEN'
        `,
      );

      if (updatedRows === 0) {
        throw new ConflictException('Course offering section capacity reached or section closed');
      }

      return tx.courseOffering.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: offeringId,
          },
        },
      });
    };

    if (externalTx) {
      return execute(externalTx);
    }
    return this.tenantDb.run(tenantId, execute);
  }

  async releaseSeat(tenantId: string, offeringId: string, externalTx?: TenantTx) {
    const execute = async (tx: TenantTx) => {
      await tx.$executeRaw(
        Prisma.sql`
          UPDATE "course_offerings"
          SET "enrolled_count" = GREATEST("enrolled_count" - 1, 0),
              "updated_at" = CURRENT_TIMESTAMP
          WHERE "id" = ${offeringId}::uuid
            AND "tenant_id" = ${tenantId}::uuid
        `,
      );

      return tx.courseOffering.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: offeringId,
          },
        },
      });
    };

    if (externalTx) {
      return execute(externalTx);
    }
    return this.tenantDb.run(tenantId, execute);
  }
}
