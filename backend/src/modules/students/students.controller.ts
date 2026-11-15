import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  type CreateStudentDto,
  createStudentSchema,
  type EnrollStudentDto,
  enrollStudentSchema,
  type StudentQueryDto,
  studentQuerySchema,
  type UpdateStudentDto,
  updateStudentSchema,
} from './dto/student.dto.js';
import {
  RequireStudentPermission,
  StudentPermissionGuard,
} from './guards/student-permission.guard.js';
import { StudentsService } from './students.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('students')
@UseGuards(JwtAuthGuard, TenantAuthGuard, StudentPermissionGuard)
export class StudentsController {
  constructor(
    @Inject(StudentsService)
    private readonly studentsService: StudentsService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequireStudentPermission('create')
  @RateLimit({ ttlMs: 60000, max: 30 })
  async createStudent(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createStudentSchema.parse(body) as CreateStudentDto;
    return this.studentsService.createStudent(principal.tenantId, dto, principal);
  }

  @Get()
  @RequireStudentPermission('read')
  @RateLimit({ ttlMs: 60000, max: 100 })
  async listStudents(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const parsedQuery = studentQuerySchema.parse(query) as StudentQueryDto;
    return this.studentsService.listStudents(principal.tenantId, parsedQuery, principal);
  }

  @Get(':id')
  @RequireStudentPermission('read')
  @RateLimit({ ttlMs: 60000, max: 100 })
  async getStudent(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.studentsService.getStudent(principal.tenantId, id, principal);
  }

  @Patch(':id')
  @RequireStudentPermission('update')
  @RateLimit({ ttlMs: 60000, max: 30 })
  async updateStudent(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = updateStudentSchema.parse(body) as UpdateStudentDto;
    return this.studentsService.updateStudent(principal.tenantId, id, dto, principal);
  }

  @Delete(':id')
  @RequireStudentPermission('delete')
  @RateLimit({ ttlMs: 60000, max: 20 })
  async deleteStudent(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.studentsService.deleteStudent(principal.tenantId, id, principal);
  }

  @Post(':id/enroll')
  @HttpCode(HttpStatus.CREATED)
  @RequireStudentPermission('update')
  @RateLimit({ ttlMs: 60000, max: 30 })
  async enrollStudent(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = enrollStudentSchema.parse(body) as EnrollStudentDto;
    return this.studentsService.enrollStudent(principal.tenantId, id, dto, principal);
  }

  @Get(':id/enrollments')
  @RequireStudentPermission('read')
  @RateLimit({ ttlMs: 60000, max: 50 })
  async getEnrollmentHistory(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.studentsService.getEnrollmentHistory(principal.tenantId, id, principal);
  }

  @Post(':id/reveal')
  @HttpCode(HttpStatus.OK)
  @RequireStudentPermission('read')
  @RateLimit({ ttlMs: 60000, max: 20 })
  async revealStudentPii(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: { fieldName: string; reason?: string },
  ) {
    const principal = req.user!;
    return this.studentsService.revealStudentPii(
      principal.tenantId,
      id,
      body.fieldName,
      principal,
      body.reason,
      req.ip,
      req.headers['user-agent'],
    );
  }
}
