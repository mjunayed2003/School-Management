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
import { LmsService } from './lms.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RbacGuard } from '../common/guards/rbac.guard.js';
import { RequirePermission } from '../common/decorators/require-permission.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type {
  CreateHomeworkDto,
  SubmitHomeworkDto,
  GradeHomeworkSubmissionDto,
  CreateQuestionDto,
  CreateOnlineExamDto,
  SubmitOnlineExamDto,
  CreateEResourceDto,
} from './schemas/lms.schema.js';

@Controller('lms')
@UseGuards(JwtAuthGuard, RbacGuard)
export class LmsController {
  constructor(private readonly lmsService: LmsService) {}

  // 1. Digital Diary & Homework
  @Post('homework')
  @RequirePermission('homework', 'create')
  async createHomework(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') teacherId: string,
    @Body() dto: CreateHomeworkDto,
  ) {
    return this.lmsService.createHomework(schoolId, teacherId, dto);
  }

  @Get('homework')
  @RequirePermission('homework', 'view')
  async listHomework(
    @CurrentUser('schoolId') schoolId: string,
    @Query('classId') classId?: string,
    @Query('sectionId') sectionId?: string,
    @Query('subjectId') subjectId?: string,
  ) {
    return this.lmsService.listHomework(schoolId, { classId, sectionId, subjectId });
  }

  @Get('homework/:id')
  @RequirePermission('homework', 'view')
  async getHomeworkDetails(
    @CurrentUser('schoolId') schoolId: string,
    @Param('id') id: string,
  ) {
    return this.lmsService.getHomeworkDetails(schoolId, id);
  }

  @Post('homework/submit')
  @RequirePermission('homework', 'create')
  async submitHomework(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') studentId: string,
    @Body() dto: SubmitHomeworkDto,
  ) {
    return this.lmsService.submitHomework(schoolId, studentId, dto);
  }

  @Patch('homework/submissions/:id/grade')
  @RequirePermission('homework', 'edit')
  async gradeHomeworkSubmission(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') teacherId: string,
    @Param('id') submissionId: string,
    @Body() dto: GradeHomeworkSubmissionDto,
  ) {
    return this.lmsService.gradeHomeworkSubmission(schoolId, teacherId, submissionId, dto);
  }

  // 2. Question Bank
  @Post('questions')
  @RequirePermission('exam', 'create')
  async createQuestion(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateQuestionDto,
  ) {
    return this.lmsService.createQuestion(schoolId, dto);
  }

  @Get('questions')
  @RequirePermission('exam', 'view')
  async listQuestions(
    @CurrentUser('schoolId') schoolId: string,
    @Query('classId') classId?: string,
    @Query('subjectId') subjectId?: string,
  ) {
    return this.lmsService.listQuestions(schoolId, classId, subjectId);
  }

  // 3. Online CBT Exam
  @Post('online-exams')
  @RequirePermission('exam', 'create')
  async createOnlineExam(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateOnlineExamDto,
  ) {
    return this.lmsService.createOnlineExam(schoolId, dto);
  }

  @Post('online-exams/:id/start')
  @RequirePermission('exam', 'view')
  async startOnlineExam(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') studentId: string,
    @Param('id') examId: string,
  ) {
    return this.lmsService.startOnlineExam(schoolId, studentId, examId);
  }

  @Post('online-exams/submit')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('exam', 'create')
  async submitOnlineExam(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') studentId: string,
    @Body() dto: SubmitOnlineExamDto,
  ) {
    return this.lmsService.submitOnlineExam(schoolId, studentId, dto);
  }

  // 4. E-Resources
  @Post('resources')
  @RequirePermission('academic', 'create')
  async createEResource(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateEResourceDto,
  ) {
    return this.lmsService.createEResource(schoolId, dto);
  }

  @Get('resources')
  @RequirePermission('academic', 'view')
  async listEResources(
    @CurrentUser('schoolId') schoolId: string,
    @Query('classId') classId?: string,
    @Query('subjectId') subjectId?: string,
  ) {
    return this.lmsService.listEResources(schoolId, classId, subjectId);
  }
}

