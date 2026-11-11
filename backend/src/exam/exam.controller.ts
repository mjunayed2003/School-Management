import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ExamService } from './exam.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RbacGuard } from '../common/guards/rbac.guard.js';
import { RequirePermission } from '../common/decorators/require-permission.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type {
  CreateExamTermDto,
  CreateGradeScaleDto,
  CreateExamScheduleDto,
  SetMarkDistributionDto,
  EnterExamMarksDto,
  ProcessExamResultDto,
  GenerateSeatPlanDto,
} from './schemas/exam.schema.js';

@Controller('exam')
@UseGuards(JwtAuthGuard, RbacGuard)
export class ExamController {
  constructor(private readonly examService: ExamService) {}

  // 1. Terms
  @Post('terms')
  @RequirePermission('exam', 'create')
  async createTerm(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateExamTermDto,
  ) {
    return this.examService.createTerm(schoolId, dto);
  }

  @Get('terms')
  @RequirePermission('exam', 'view')
  async listTerms(
    @CurrentUser('schoolId') schoolId: string,
    @Query('sessionId') sessionId?: string,
  ) {
    return this.examService.listTerms(schoolId, sessionId);
  }

  @Patch('terms/:id/lock')
  @RequirePermission('exam', 'edit')
  async lockTermMarks(
    @CurrentUser('schoolId') schoolId: string,
    @Param('id') termId: string,
    @Body('isMarksLocked') isMarksLocked: boolean,
  ) {
    return this.examService.lockTermMarks(schoolId, termId, isMarksLocked);
  }

  // 2. Grade Scales
  @Post('grade-scales')
  @RequirePermission('exam', 'create')
  async configureGradeScale(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateGradeScaleDto,
  ) {
    return this.examService.configureGradeScale(schoolId, dto);
  }

  @Get('grade-scales')
  @RequirePermission('exam', 'view')
  async listGradeScales(@CurrentUser('schoolId') schoolId: string) {
    return this.examService.listGradeScales(schoolId);
  }

  // 3. Exam Schedule
  @Post('schedules')
  @RequirePermission('exam', 'create')
  async createSchedule(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateExamScheduleDto,
  ) {
    return this.examService.createSchedule(schoolId, dto);
  }

  // 4. Mark Distributions
  @Post('distributions')
  @RequirePermission('exam', 'create')
  async setMarkDistribution(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: SetMarkDistributionDto,
  ) {
    return this.examService.setMarkDistribution(schoolId, dto);
  }

  // 5. Marks Entry
  @Post('marks')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('exam', 'create')
  async enterExamMarks(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: EnterExamMarksDto,
  ) {
    return this.examService.enterExamMarks(schoolId, userId, dto);
  }

  // 6. Process Class Results
  @Post('process-results')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('exam', 'create')
  async processClassResults(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: ProcessExamResultDto,
  ) {
    return this.examService.processClassResults(schoolId, dto);
  }

  // 7. Tabulation Sheet (Broadsheet)
  @Get('tabulation-sheet')
  @RequirePermission('exam', 'view')
  async getTabulationSheet(
    @CurrentUser('schoolId') schoolId: string,
    @Query('termId') termId: string,
    @Query('classId') classId: string,
    @Query('sectionId') sectionId: string,
  ) {
    return this.examService.getTabulationSheet(schoolId, termId, classId, sectionId);
  }

  // 8. Student Marksheet / Report Card
  @Get('report-card')
  @RequirePermission('exam', 'view')
  async getStudentReportCard(
    @CurrentUser('schoolId') schoolId: string,
    @Query('termId') termId: string,
    @Query('studentId') studentId: string,
  ) {
    return this.examService.getStudentReportCard(schoolId, termId, studentId);
  }

  // 9. Exam Seat Plan
  @Post('seat-plan')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('exam', 'create')
  async generateSeatPlan(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: GenerateSeatPlanDto,
  ) {
    return this.examService.generateSeatPlan(schoolId, dto);
  }
}

