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
  applyTemplateSchema,
  assignSectionTeacherSchema,
  createPlanUpgradeRequestSchema,
  createAcademicYearSchema,
  createDepartmentSchema,
  createLevelSchema,
  createLevelSubjectSchema,
  createSectionSchema,
  createShiftSchema,
  createSubjectSchema,
  createSubjectGroupSchema,
  createTermSchema,
  updateAcademicYearSchema,
  updateLevelSchema,
  updateSectionSchema,
  updateSubjectSchema,
} from './dto/academic.dto.js';
import {
  AcademicPermissionGuard,
  RequireAcademicPermission,
} from './guards/academic-permission.guard.js';
import { AcademicStructureService } from './services/academic-structure.service.js';
import { AcademicTemplateService } from './services/template.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('academic-structure')
@UseGuards(JwtAuthGuard, TenantAuthGuard, AcademicPermissionGuard)
export class AcademicStructureController {
  constructor(
    @Inject(AcademicStructureService)
    private readonly academicService: AcademicStructureService,
    @Inject(AcademicTemplateService)
    private readonly templateService: AcademicTemplateService,
  ) {}

  // ============================================================================
  // TEMPLATES
  // ============================================================================

  @Get('templates/preview/:institutionType')
  @RequireAcademicPermission('read')
  @RateLimit({ max: 60, ttlMs: 60000 })
  previewTemplate(@Param('institutionType') institutionType: string) {
    return this.templateService.previewTemplate(institutionType);
  }

  @Post('templates/apply')
  @RequireAcademicPermission('manage')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ max: 20, ttlMs: 60000 })
  async applyTemplate(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = applyTemplateSchema.parse(body);
    const tenantId = req.user!.tenantId;
    const actorId = req.user!.userId;
    return this.templateService.applyTemplate(
      tenantId,
      dto.institutionType,
      actorId,
      dto.updateTenantType ?? false,
    );
  }

  // ============================================================================
  // PLAN UPGRADE / ACCESS REQUESTS
  // ============================================================================

  @Post('plan-requests')
  @RequireAcademicPermission('manage')
  @HttpCode(HttpStatus.CREATED)
  @RateLimit({ max: 10, ttlMs: 60000 })
  async submitPlanRequest(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = createPlanUpgradeRequestSchema.parse(body);
    return this.academicService.createPlanUpgradeRequest(req.user!.tenantId, req.user!.userId, dto);
  }

  @Get('plan-requests/my')
  @RequireAcademicPermission('read')
  @RateLimit({ max: 60, ttlMs: 60000 })
  async getMyPlanRequests(@Req() req: RequestWithPrincipal) {
    return this.academicService.getMyPlanUpgradeRequests(req.user!.tenantId);
  }

  // ============================================================================
  // ACADEMIC YEARS
  // ============================================================================

  @Post('years')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createAcademicYear(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = createAcademicYearSchema.parse(body);
    return this.academicService.createAcademicYear(req.user!.tenantId, dto, req.user!.userId);
  }

  @Get('years')
  @RequireAcademicPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listAcademicYears(@Req() req: RequestWithPrincipal) {
    return this.academicService.listAcademicYears(req.user!.tenantId);
  }

  @Get('years/active')
  @RequireAcademicPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async getActiveAcademicYear(@Req() req: RequestWithPrincipal) {
    return this.academicService.getActiveAcademicYear(req.user!.tenantId);
  }

  @Get('years/:id')
  @RequireAcademicPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async getAcademicYearById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.academicService.getAcademicYearById(req.user!.tenantId, id);
  }

  @Patch('years/:id')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async updateAcademicYear(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = updateAcademicYearSchema.parse(body);
    return this.academicService.updateAcademicYear(
      req.user!.tenantId,
      id,
      dto,
      req.user!.userId,
      true,
    );
  }

  // ============================================================================
  // TERMS
  // ============================================================================

  @Post('terms')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createTerm(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = createTermSchema.parse(body);
    return this.academicService.createTerm(req.user!.tenantId, dto, req.user!.userId);
  }

  @Get('terms')
  @RequireAcademicPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listTerms(
    @Req() req: RequestWithPrincipal,
    @Query('academicYearId') academicYearId?: string,
  ) {
    return this.academicService.listTerms(req.user!.tenantId, academicYearId);
  }

  // ============================================================================
  // LEVELS
  // ============================================================================

  @Post('levels')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createLevel(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = createLevelSchema.parse(body);
    return this.academicService.createLevel(req.user!.tenantId, dto, req.user!.userId);
  }

  @Get('levels')
  @RequireAcademicPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listLevels(@Req() req: RequestWithPrincipal) {
    return this.academicService.listLevels(req.user!.tenantId, req.user);
  }

  @Patch('levels/:id')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async updateLevel(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = updateLevelSchema.parse(body);
    return this.academicService.updateLevel(req.user!.tenantId, id, dto, req.user!.userId);
  }

  @Delete('levels/:id')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async deleteLevel(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.academicService.deleteLevel(req.user!.tenantId, id, req.user!.userId);
  }

  // ============================================================================
  // SHIFTS
  // ============================================================================

  @Post('shifts')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createShift(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = createShiftSchema.parse(body);
    return this.academicService.createShift(req.user!.tenantId, dto);
  }

  @Get('shifts')
  @RequireAcademicPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listShifts(@Req() req: RequestWithPrincipal) {
    return this.academicService.listShifts(req.user!.tenantId);
  }

  // ============================================================================
  // DEPARTMENTS
  // ============================================================================

  @Post('departments')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createDepartment(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = createDepartmentSchema.parse(body);
    return this.academicService.createDepartment(req.user!.tenantId, dto);
  }

  @Get('departments')
  @RequireAcademicPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listDepartments(@Req() req: RequestWithPrincipal) {
    return this.academicService.listDepartments(req.user!.tenantId);
  }

  // ============================================================================
  // SUBJECT GROUPS
  // ============================================================================

  @Post('subject-groups')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createSubjectGroup(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = createSubjectGroupSchema.parse(body);
    return this.academicService.createSubjectGroup(req.user!.tenantId, dto);
  }

  @Get('subject-groups')
  @RequireAcademicPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listSubjectGroups(@Req() req: RequestWithPrincipal) {
    return this.academicService.listSubjectGroups(req.user!.tenantId);
  }

  // ============================================================================
  // SUBJECTS
  // ============================================================================

  @Post('subjects')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createSubject(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = createSubjectSchema.parse(body);
    return this.academicService.createSubject(req.user!.tenantId, dto, req.user!.userId);
  }

  @Get('subjects')
  @RequireAcademicPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listSubjects(@Req() req: RequestWithPrincipal) {
    return this.academicService.listSubjects(req.user!.tenantId);
  }

  @Delete('subjects/:id')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async deleteSubject(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.academicService.deleteSubject(req.user!.tenantId, id, req.user!.userId);
  }

  @Patch('subjects/:id')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async updateSubject(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = updateSubjectSchema.parse(body);
    return this.academicService.updateSubject(req.user!.tenantId, id, dto, req.user!.userId);
  }

  // ============================================================================
  // SECTIONS
  // ============================================================================

  @Post('sections')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createSection(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = createSectionSchema.parse(body);
    return this.academicService.createSection(req.user!.tenantId, dto, req.user!.userId);
  }

  @Get('sections')
  @RequireAcademicPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listSections(
    @Req() req: RequestWithPrincipal,
    @Query('levelId') levelId?: string,
    @Query('academicYearId') academicYearId?: string,
  ) {
    return this.academicService.listSections(req.user!.tenantId, levelId, academicYearId, req.user);
  }

  @Patch('sections/:id')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async updateSection(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = updateSectionSchema.parse(body);
    return this.academicService.updateSection(req.user!.tenantId, id, dto, req.user!.userId);
  }

  @Delete('sections/:id')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async deleteSection(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.academicService.deleteSection(req.user!.tenantId, id, req.user!.userId);
  }

  // ============================================================================
  // LEVEL SUBJECTS
  // ============================================================================

  @Post('level-subjects')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async assignLevelSubject(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = createLevelSubjectSchema.parse(body);
    return this.academicService.assignLevelSubject(req.user!.tenantId, dto);
  }

  @Get('level-subjects/:levelId')
  @RequireAcademicPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listLevelSubjects(@Req() req: RequestWithPrincipal, @Param('levelId') levelId: string) {
    return this.academicService.listLevelSubjects(req.user!.tenantId, levelId);
  }

  @Delete('level-subjects/:id')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async removeLevelSubject(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.academicService.removeLevelSubject(req.user!.tenantId, id);
  }

  // ============================================================================
  // TEACHER ASSIGNMENTS
  // ============================================================================

  @Get('teachers/:teacherId/assignments')
  @RequireAcademicPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listTeacherAssignments(
    @Req() req: RequestWithPrincipal,
    @Param('teacherId') teacherId: string,
  ) {
    return this.academicService.listTeacherAssignments(req.user!.tenantId, teacherId, req.user);
  }

  @Post('teachers/assign')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async assignSectionTeacher(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = assignSectionTeacherSchema.parse(body);
    return this.academicService.assignSectionTeacher(req.user!.tenantId, dto, req.user!.userId);
  }

  @Delete('teachers/assignments/:id')
  @RequireAcademicPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async removeSectionTeacherAssignment(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.academicService.removeSectionTeacherAssignment(
      req.user!.tenantId,
      id,
      req.user!.userId,
    );
  }
}
