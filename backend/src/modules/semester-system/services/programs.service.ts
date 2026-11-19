import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import type {
  CreateAcademicProgramDto,
  CreateDepartmentDto,
} from '../dto/program-curriculum.dto.js';

@Injectable()
export class ProgramsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async createDepartment(tenantId: string, dto: CreateDepartmentDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const existing = await tx.department.findUnique({
        where: {
          tenantId_code: {
            tenantId,
            code: dto.code.trim().toUpperCase(),
          },
        },
      });

      if (existing) {
        throw new ConflictException(`Department with code ${dto.code} already exists`);
      }

      return tx.department.create({
        data: {
          tenantId,
          code: dto.code.trim().toUpperCase(),
          name: dto.nameEn.trim(),
          nameBn: dto.nameBn.trim(),
        },
      });
    });
  }

  async listDepartments(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.department.findMany({
        where: { tenantId },
        orderBy: { code: 'asc' },
      });
    });
  }

  async createProgram(tenantId: string, dto: CreateAcademicProgramDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const department = await tx.department.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: dto.departmentId,
          },
        },
      });

      if (!department) {
        throw new NotFoundException(`Department with ID ${dto.departmentId} not found`);
      }

      const existingCode = await tx.academicProgram.findUnique({
        where: {
          tenantId_code: {
            tenantId,
            code: dto.code.trim().toUpperCase(),
          },
        },
      });

      if (existingCode) {
        throw new ConflictException(`Academic program with code ${dto.code} already exists`);
      }

      return tx.academicProgram.create({
        data: {
          tenantId,
          departmentId: dto.departmentId,
          code: dto.code.trim().toUpperCase(),
          nameEn: dto.nameEn.trim(),
          nameBn: dto.nameBn.trim(),
          degreeType: dto.degreeType,
          totalCreditsRequired: dto.totalCreditsRequired,
          durationYears: dto.durationYears,
          totalSemesters: dto.totalSemesters,
          passingCgpa: dto.passingCgpa ?? 2.0,
          institutionType: dto.institutionType ?? 'COLLEGE',
        },
      });
    });
  }

  async getProgramById(tenantId: string, programId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const program = await tx.academicProgram.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: programId,
          },
        },
        include: {
          department: true,
          curriculums: true,
        },
      });

      if (!program) {
        throw new NotFoundException(`Academic program with ID ${programId} not found`);
      }

      return program;
    });
  }

  async listPrograms(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.academicProgram.findMany({
        where: { tenantId },
        include: { department: true },
        orderBy: { code: 'asc' },
      });
    });
  }
}
