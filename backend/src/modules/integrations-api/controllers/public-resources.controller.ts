import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { Prisma, StudentAttendanceStatus } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import {
  createStudentResourceSchema,
  markAttendanceResourceSchema,
  paginationQuerySchema,
} from '../dto/resource-query.dto.js';
import { ApiKeyGuard, RequireApiKeyScope } from '../guards/api-key.guard.js';
import { RestrictedDataInterceptor } from '../guards/restricted-data.interceptor.js';
import { API_KEY_SCOPES, INTEGRATION_HEADERS } from '../integrations-api.constants.js';
import type { ApiKeyPrincipal, ApiResponse } from '../integrations-api.types.js';

interface RequestWithApiKey {
  user?: ApiKeyPrincipal;
  url: string;
  method: string;
}

@Controller(['integrations', 'api/v1/integrations'])
@UseGuards(ApiKeyGuard)
@UseInterceptors(RestrictedDataInterceptor)
export class PublicResourcesController {
  constructor(private readonly tenantDb: TenantDbService) {}

  /**
   * List Students (read:students)
   */
  @Get('students')
  @RequireApiKeyScope(API_KEY_SCOPES.STUDENTS_READ)
  async listStudents(
    @Query() query: unknown,
    @Req() req: RequestWithApiKey,
  ): Promise<ApiResponse<unknown[]>> {
    const validated = paginationQuerySchema.parse(query || {});
    const page = validated.page ?? 1;
    const limit = validated.limit ?? 20;
    const skip = (page - 1) * limit;

    const tenantId = req.user!.tenantId;
    const branchFilter = req.user!.branchId ? { branchId: req.user!.branchId } : {};

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.StudentWhereInput = {
        tenantId,
        ...branchFilter,
        ...(validated.search
          ? {
              OR: [
                { nameEn: { contains: validated.search, mode: 'insensitive' } },
                { studentCode: { contains: validated.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      };

      const [total, students] = await Promise.all([
        tx.student.count({ where }),
        tx.student.findMany({
          where,
          skip,
          take: limit,
          select: {
            id: true,
            studentCode: true,
            nameEn: true,
            nameBn: true,
            gender: true,
            dateOfBirth: true,
            status: true,
            branchId: true,
            currentRollNumber: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      return {
        success: true,
        data: students,
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    });
  }

  /**
   * Create Student (write:students) with Idempotency Key
   */
  @Post('students')
  @RequireApiKeyScope(API_KEY_SCOPES.STUDENTS_WRITE)
  async createStudent(
    @Body() body: unknown,
    @Headers(INTEGRATION_HEADERS.IDEMPOTENCY_KEY) idempotencyKey: string | undefined,
    @Req() req: RequestWithApiKey,
  ): Promise<ApiResponse<unknown>> {
    const validated = createStudentResourceSchema.parse(body);
    const tenantId = req.user!.tenantId;
    const branchId = req.user!.branchId || validated.branchId || null;

    return this.tenantDb.run(tenantId, async (tx) => {
      // Check idempotency if key provided
      if (idempotencyKey) {
        const existing = await tx.student.findFirst({
          where: { tenantId, studentCode: validated.studentCode },
        });
        if (existing) {
          return { success: true, data: existing };
        }
      }

      const student = await tx.student.create({
        data: {
          tenantId,
          branchId,
          nameEn: validated.nameEn,
          nameBn: validated.nameBn,
          studentCode: validated.studentCode,
          gender: validated.gender,
          dateOfBirth: new Date(validated.dateOfBirth),
          birthRegNo: 'encrypted_placeholder',
          birthRegNoBidx: 'mock_bidx',
          status: 'ACTIVE',
        },
        select: {
          id: true,
          studentCode: true,
          nameEn: true,
          nameBn: true,
          gender: true,
          status: true,
          branchId: true,
          createdAt: true,
        },
      });

      return {
        success: true,
        data: student,
      };
    });
  }

  /**
   * List Attendance (read:attendance)
   */
  @Get('attendance')
  @RequireApiKeyScope(API_KEY_SCOPES.ATTENDANCE_READ)
  async listAttendance(
    @Query() query: unknown,
    @Req() req: RequestWithApiKey,
  ): Promise<ApiResponse<unknown[]>> {
    const validated = paginationQuerySchema.parse(query || {});
    const page = validated.page ?? 1;
    const limit = validated.limit ?? 20;
    const skip = (page - 1) * limit;
    const tenantId = req.user!.tenantId;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.StudentAttendanceRecordWhereInput = {
        tenantId,
      };

      const [total, records] = await Promise.all([
        tx.studentAttendanceRecord.count({ where }),
        tx.studentAttendanceRecord.findMany({
          where,
          skip,
          take: limit,
          select: {
            id: true,
            studentId: true,
            status: true,
            markMethod: true,
            date: true,
            remarks: true,
            createdAt: true,
          },
          orderBy: { date: 'desc' },
        }),
      ]);

      return {
        success: true,
        data: records,
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    });
  }

  /**
   * Record Attendance (write:attendance)
   */
  @Post('attendance')
  @RequireApiKeyScope(API_KEY_SCOPES.ATTENDANCE_WRITE)
  async markAttendance(
    @Body() body: unknown,
    @Req() req: RequestWithApiKey,
  ): Promise<ApiResponse<unknown>> {
    const validated = markAttendanceResourceSchema.parse(body);
    const tenantId = req.user!.tenantId;

    return this.tenantDb.run(tenantId, async (tx) => {
      let sectionId = validated.sectionId;
      if (!sectionId) {
        const enrollment = await tx.studentEnrollment.findFirst({
          where: { tenantId, studentId: validated.studentId },
          select: { sectionId: true },
        });
        sectionId = enrollment?.sectionId || '00000000-0000-0000-0000-000000000000';
      }

      const record = await tx.studentAttendanceRecord.create({
        data: {
          tenantId,
          studentId: validated.studentId,
          sectionId,
          date: new Date(validated.date),
          status: validated.status as StudentAttendanceStatus,
          markMethod: 'MANUAL',
          remarks: validated.remarks ?? null,
        },
      });

      return {
        success: true,
        data: {
          id: record.id,
          studentId: record.studentId,
          status: record.status,
          date: record.date,
          createdAt: record.createdAt,
        },
      };
    });
  }

  /**
   * List Invoices (read:fees)
   */
  @Get('fees/invoices')
  @RequireApiKeyScope(API_KEY_SCOPES.FEES_READ)
  async listInvoices(
    @Query() query: unknown,
    @Req() req: RequestWithApiKey,
  ): Promise<ApiResponse<unknown[]>> {
    const validated = paginationQuerySchema.parse(query || {});
    const page = validated.page ?? 1;
    const limit = validated.limit ?? 20;
    const skip = (page - 1) * limit;
    const tenantId = req.user!.tenantId;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.InvoiceWhereInput = {
        tenantId,
      };

      const [total, invoices] = await Promise.all([
        tx.invoice.count({ where }),
        tx.invoice.findMany({
          where,
          skip,
          take: limit,
          select: {
            id: true,
            invoiceNumber: true,
            studentId: true,
            period: true,
            title: true,
            dueDate: true,
            totalGrossAmount: true,
            totalNetAmount: true,
            paidAmount: true,
            status: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      // Serialize bigints to string numbers
      const formatted = invoices.map((inv) => ({
        ...inv,
        totalGrossAmountPoisha: Number(inv.totalGrossAmount),
        totalNetAmountPoisha: Number(inv.totalNetAmount),
        paidAmountPoisha: Number(inv.paidAmount),
      }));

      return {
        success: true,
        data: formatted,
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    });
  }

  /**
   * List Exam Results (read:exams)
   */
  @Get('exams/results')
  @RequireApiKeyScope(API_KEY_SCOPES.EXAMS_READ)
  async listExamResults(
    @Query() query: unknown,
    @Req() req: RequestWithApiKey,
  ): Promise<ApiResponse<unknown[]>> {
    const validated = paginationQuerySchema.parse(query || {});
    const page = validated.page ?? 1;
    const limit = validated.limit ?? 20;
    const skip = (page - 1) * limit;
    const tenantId = req.user!.tenantId;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.ExamMarkWhereInput = {
        tenantId,
      };

      const [total, marks] = await Promise.all([
        tx.examMark.count({ where }),
        tx.examMark.findMany({
          where,
          skip,
          take: limit,
          select: {
            id: true,
            studentId: true,
            examId: true,
            subjectId: true,
            totalObtained: true,
            totalMax: true,
            letterGrade: true,
            gradePoint: true,
            isAbsent: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      return {
        success: true,
        data: marks,
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    });
  }
}
