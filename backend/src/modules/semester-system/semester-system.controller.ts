import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RequiresFeatureGuard } from '../../core/feature-flags/requires-feature.guard.js';
import { RequiresFeature } from '../../core/feature-flags/requires-feature.decorator.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  RequireSemesterSystemPermission,
  SemesterSystemPermissionGuard,
} from './guards/semester-system-permission.guard.js';
import { ProgramsService } from './services/programs.service.js';
import { CurriculumService } from './services/curriculum.service.js';
import { CourseOfferingService } from './services/course-offering.service.js';
import { SemesterResultsService } from './services/semester-results.service.js';
import { TranscriptPdfService } from './services/transcript-pdf.service.js';
import {
  AddCoursePrerequisiteDto,
  CreateAcademicProgramDto,
  CreateCurriculumCourseDto,
  CreateCurriculumDto,
  CreateDepartmentDto,
} from './dto/program-curriculum.dto.js';
import {
  CreateCourseOfferingDto,
  QueryCourseOfferingsDto,
  UpdateCourseOfferingDto,
} from './dto/course-offering.dto.js';
import {
  ApproveResultAmendmentDto,
  ComputeSemesterResultsDto,
  PublishSemesterResultsDto,
  RequestResultAmendmentDto,
} from './dto/semester-results.dto.js';
import { IssueTranscriptDto } from './dto/transcript.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller(['semester-system', 'api/v1/semester-system'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, RequiresFeatureGuard, SemesterSystemPermissionGuard)
@RequiresFeature('SEMESTER_SYSTEM')
export class SemesterSystemController {
  constructor(
    @Inject(ProgramsService)
    private readonly programsService: ProgramsService,
    @Inject(CurriculumService)
    private readonly curriculumService: CurriculumService,
    @Inject(CourseOfferingService)
    private readonly offeringService: CourseOfferingService,
    @Inject(SemesterResultsService)
    private readonly resultsService: SemesterResultsService,
    @Inject(TranscriptPdfService)
    private readonly transcriptService: TranscriptPdfService,
  ) {}

  // =========================================================================
  // Departments & Programs
  // =========================================================================

  @Post('departments')
  @RequireSemesterSystemPermission('program.manage')
  @HttpCode(HttpStatus.CREATED)
  async createDepartment(@Req() req: RequestWithPrincipal, @Body() dto: CreateDepartmentDto) {
    return this.programsService.createDepartment(req.user!.tenantId, dto);
  }

  @Get('departments')
  async listDepartments(@Req() req: RequestWithPrincipal) {
    return this.programsService.listDepartments(req.user!.tenantId);
  }

  @Post('programs')
  @RequireSemesterSystemPermission('program.manage')
  @HttpCode(HttpStatus.CREATED)
  async createProgram(@Req() req: RequestWithPrincipal, @Body() dto: CreateAcademicProgramDto) {
    return this.programsService.createProgram(req.user!.tenantId, dto);
  }

  @Get('programs')
  async listPrograms(@Req() req: RequestWithPrincipal) {
    return this.programsService.listPrograms(req.user!.tenantId);
  }

  @Get('programs/:id')
  async getProgramById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.programsService.getProgramById(req.user!.tenantId, id);
  }

  // =========================================================================
  // Curriculums & Courses
  // =========================================================================

  @Post('curriculums')
  @RequireSemesterSystemPermission('program.manage')
  @HttpCode(HttpStatus.CREATED)
  async createCurriculum(@Req() req: RequestWithPrincipal, @Body() dto: CreateCurriculumDto) {
    return this.curriculumService.createCurriculum(req.user!.tenantId, dto);
  }

  @Get('curriculums/:id')
  async getCurriculumById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.curriculumService.getCurriculumById(req.user!.tenantId, id);
  }

  @Post('curriculums/courses')
  @RequireSemesterSystemPermission('course.manage')
  @HttpCode(HttpStatus.CREATED)
  async addCourse(@Req() req: RequestWithPrincipal, @Body() dto: CreateCurriculumCourseDto) {
    return this.curriculumService.addCourseToCurriculum(req.user!.tenantId, dto);
  }

  @Post('curriculums/courses/prerequisites')
  @RequireSemesterSystemPermission('course.manage')
  @HttpCode(HttpStatus.CREATED)
  async addPrerequisite(@Req() req: RequestWithPrincipal, @Body() dto: AddCoursePrerequisiteDto) {
    return this.curriculumService.addCoursePrerequisite(req.user!.tenantId, dto);
  }

  // =========================================================================
  // Course Offerings
  // =========================================================================

  @Post('offerings')
  @RequireSemesterSystemPermission('course.manage')
  @HttpCode(HttpStatus.CREATED)
  async createOffering(@Req() req: RequestWithPrincipal, @Body() dto: CreateCourseOfferingDto) {
    return this.offeringService.createCourseOffering(req.user!.tenantId, dto);
  }

  @Get('offerings')
  async listOfferings(@Req() req: RequestWithPrincipal, @Query() query: QueryCourseOfferingsDto) {
    return this.offeringService.listCourseOfferings(req.user!.tenantId, query);
  }

  @Put('offerings/:id')
  @RequireSemesterSystemPermission('course.manage')
  async updateOffering(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateCourseOfferingDto,
  ) {
    return this.offeringService.updateCourseOffering(req.user!.tenantId, id, dto);
  }

  // =========================================================================
  // Semester Results & Amendments
  // =========================================================================

  @Post('results/compute')
  @RequireSemesterSystemPermission('course.manage')
  @HttpCode(HttpStatus.OK)
  async computeResults(@Req() req: RequestWithPrincipal, @Body() dto: ComputeSemesterResultsDto) {
    return this.resultsService.computeSemesterResults(req.user!.tenantId, dto);
  }

  @Post('results/publish')
  @RequireSemesterSystemPermission('semester.results.publish')
  @HttpCode(HttpStatus.OK)
  async publishResults(@Req() req: RequestWithPrincipal, @Body() dto: PublishSemesterResultsDto) {
    return this.resultsService.publishSemesterResults(req.user!.tenantId, dto, req.user!.userId);
  }

  @Post('results/amendments/request')
  @RequireSemesterSystemPermission('course.manage')
  @HttpCode(HttpStatus.CREATED)
  async requestAmendment(@Req() req: RequestWithPrincipal, @Body() dto: RequestResultAmendmentDto) {
    return this.resultsService.requestResultAmendment(req.user!.tenantId, dto, req.user!.userId);
  }

  @Post('results/amendments/approve')
  @RequireSemesterSystemPermission('semester.results.publish')
  @HttpCode(HttpStatus.OK)
  async approveAmendment(@Req() req: RequestWithPrincipal, @Body() dto: ApproveResultAmendmentDto) {
    return this.resultsService.approveResultAmendment(req.user!.tenantId, dto, req.user!.userId);
  }

  // =========================================================================
  // Transcripts & Grade Sheets (PDF)
  // =========================================================================

  @Post('transcripts/issue')
  @RequireSemesterSystemPermission('transcript.issue')
  @HttpCode(HttpStatus.CREATED)
  async issueTranscript(@Req() req: RequestWithPrincipal, @Body() dto: IssueTranscriptDto) {
    return this.transcriptService.issueTranscript(req.user!.tenantId, dto, req.user!.userId);
  }

  @Get('transcripts/:id/pdf')
  @RequireSemesterSystemPermission('transcript.issue')
  async downloadTranscriptPdf(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const pdfBuffer = await this.transcriptService.generateTranscriptPdf(req.user!.tenantId, id);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="transcript-${id}.pdf"`);
    res.send(pdfBuffer);
  }

  @Get('gradesheets/pdf')
  async downloadGradeSheetPdf(
    @Req() req: RequestWithPrincipal,
    @Query('studentId') studentId: string,
    @Query('termCode') termCode: string,
    @Res() res: Response,
  ) {
    const pdfBuffer = await this.transcriptService.generateGradeSheetPdf(
      req.user!.tenantId,
      studentId,
      termCode,
      req.user!,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="gradesheet-${termCode}.pdf"`);
    res.send(pdfBuffer);
  }

  @Get('transcripts/verify/:token')
  async verifyTranscript(@Req() req: RequestWithPrincipal, @Param('token') token: string) {
    return this.transcriptService.verifyTranscript(req.user!.tenantId, token);
  }
}
