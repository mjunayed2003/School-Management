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
  type CreateTeacherDto,
  createTeacherSchema,
  type TeacherQueryDto,
  teacherQuerySchema,
  type UpdateTeacherDto,
  updateTeacherSchema,
} from './dto/teacher.dto.js';
import {
  RequireTeacherPermission,
  TeacherPermissionGuard,
} from './guards/teacher-permission.guard.js';
import { TeachersService } from './teachers.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('teachers')
@UseGuards(JwtAuthGuard, TenantAuthGuard, TeacherPermissionGuard)
export class TeachersController {
  constructor(
    @Inject(TeachersService)
    private readonly teachersService: TeachersService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequireTeacherPermission('manage')
  @RateLimit({ ttlMs: 60000, max: 30 })
  async createTeacher(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createTeacherSchema.parse(body) as CreateTeacherDto;
    return this.teachersService.createTeacher(principal.tenantId, dto, principal);
  }

  @Get()
  @RequireTeacherPermission('read')
  @RateLimit({ ttlMs: 60000, max: 100 })
  async listTeachers(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const parsedQuery = teacherQuerySchema.parse(query) as TeacherQueryDto;
    return this.teachersService.listTeachers(principal.tenantId, parsedQuery, principal);
  }

  @Get(':id')
  @RequireTeacherPermission('read')
  @RateLimit({ ttlMs: 60000, max: 100 })
  async getTeacher(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.teachersService.getTeacher(principal.tenantId, id, principal);
  }

  @Patch(':id')
  @RequireTeacherPermission('manage')
  @RateLimit({ ttlMs: 60000, max: 30 })
  async updateTeacher(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = updateTeacherSchema.parse(body) as UpdateTeacherDto;
    return this.teachersService.updateTeacher(principal.tenantId, id, dto, principal);
  }

  @Delete(':id')
  @RequireTeacherPermission('manage')
  @RateLimit({ ttlMs: 60000, max: 20 })
  async deleteTeacher(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.teachersService.deleteTeacher(principal.tenantId, id, principal);
  }
}
