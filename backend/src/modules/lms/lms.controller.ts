import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { RequiresFeature } from '../../core/feature-flags/requires-feature.decorator.js';
import { APP_FEATURES } from '../../core/feature-flags/feature-flags.types.js';
import { RequiresFeatureGuard } from '../../core/feature-flags/requires-feature.guard.js';
import { LmsPublishStatus } from '@prisma/client';
import { LmsPermissionGuard, RequireLmsPermission } from './guards/lms-permission.guard.js';
import { LmsCourseService } from './services/lms-course.service.js';
import { LmsLessonService } from './services/lms-lesson.service.js';
import { LmsMaterialService } from './services/lms-material.service.js';
import { LmsAssignmentService } from './services/lms-assignment.service.js';
import { LmsLiveService } from './services/lms-live.service.js';
import { LmsProgressService } from './services/lms-progress.service.js';
import { LmsDiscussionService } from './services/lms-discussion.service.js';
import { CreateCourseDto, UpdateCourseDto, CourseQueryDto } from './dto/course.dto.js';
import {
  CreateModuleDto,
  UpdateModuleDto,
  CreateLessonDto,
  UpdateLessonDto,
} from './dto/lesson.dto.js';
import { UploadLessonAttachmentDto } from './dto/attachment.dto.js';
import {
  CreateAssignmentDto,
  UpdateAssignmentDto,
  SubmitAssignmentDto,
  GradeSubmissionDto,
} from './dto/assignment.dto.js';
import { CreateLiveSessionDto, RecordLiveSessionAttendanceDto } from './dto/live-session.dto.js';
import {
  CreateDiscussionQuestionDto,
  CreateDiscussionReplyDto,
  ReportDiscussionDto,
  ModerateDiscussionDto,
} from './dto/discussion.dto.js';

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

@Controller('lms')
@UseGuards(JwtAuthGuard, RequiresFeatureGuard, LmsPermissionGuard)
@RequiresFeature(APP_FEATURES.LMS)
export class LmsController {
  constructor(
    @Inject(LmsCourseService)
    private readonly courseService: LmsCourseService,
    @Inject(LmsLessonService)
    private readonly lessonService: LmsLessonService,
    @Inject(LmsMaterialService)
    private readonly materialService: LmsMaterialService,
    @Inject(LmsAssignmentService)
    private readonly assignmentService: LmsAssignmentService,
    @Inject(LmsLiveService)
    private readonly liveService: LmsLiveService,
    @Inject(LmsProgressService)
    private readonly progressService: LmsProgressService,
    @Inject(LmsDiscussionService)
    private readonly discussionService: LmsDiscussionService,
  ) {}

  // ============================================================================
  // COURSES
  // ============================================================================

  @Post('courses')
  @RequireLmsPermission('lms.teach')
  async createCourse(@Req() req: RequestWithPrincipal, @Body() dto: CreateCourseDto) {
    const principal = req.user!;
    return this.courseService.createCourse(principal.tenantId, dto, principal);
  }

  @Get('courses')
  @RequireLmsPermission('lms.read')
  async listCourses(@Req() req: RequestWithPrincipal, @Query() query: CourseQueryDto) {
    const principal = req.user!;
    return this.courseService.listCourses(principal.tenantId, query, principal);
  }

  @Get('courses/:id')
  @RequireLmsPermission('lms.read')
  async getCourse(@Req() req: RequestWithPrincipal, @Param('id') courseId: string) {
    const principal = req.user!;
    return this.courseService.getCourse(principal.tenantId, courseId, principal);
  }

  @Put('courses/:id')
  @RequireLmsPermission('lms.teach')
  async updateCourse(
    @Req() req: RequestWithPrincipal,
    @Param('id') courseId: string,
    @Body() dto: UpdateCourseDto,
  ) {
    const principal = req.user!;
    return this.courseService.updateCourse(principal.tenantId, courseId, dto, principal);
  }

  @Post('courses/:id/publish')
  @RequireLmsPermission('lms.teach')
  async publishCourse(@Req() req: RequestWithPrincipal, @Param('id') courseId: string) {
    const principal = req.user!;
    return this.courseService.setPublishStatus(
      principal.tenantId,
      courseId,
      LmsPublishStatus.PUBLISHED,
      principal,
    );
  }

  // ============================================================================
  // MODULES & LESSONS
  // ============================================================================

  @Post('courses/:courseId/modules')
  @RequireLmsPermission('lms.teach')
  async createModule(
    @Req() req: RequestWithPrincipal,
    @Param('courseId') courseId: string,
    @Body() dto: CreateModuleDto,
  ) {
    const principal = req.user!;
    return this.lessonService.createModule(principal.tenantId, courseId, dto, principal);
  }

  @Put('modules/:id')
  @RequireLmsPermission('lms.teach')
  async updateModule(
    @Req() req: RequestWithPrincipal,
    @Param('id') moduleId: string,
    @Body() dto: UpdateModuleDto,
  ) {
    const principal = req.user!;
    return this.lessonService.updateModule(principal.tenantId, moduleId, dto, principal);
  }

  @Post('modules/:moduleId/lessons')
  @RequireLmsPermission('lms.teach')
  async createLesson(
    @Req() req: RequestWithPrincipal,
    @Param('moduleId') moduleId: string,
    @Body() dto: CreateLessonDto,
  ) {
    const principal = req.user!;
    return this.lessonService.createLesson(principal.tenantId, moduleId, dto, principal);
  }

  @Put('lessons/:id')
  @RequireLmsPermission('lms.teach')
  async updateLesson(
    @Req() req: RequestWithPrincipal,
    @Param('id') lessonId: string,
    @Body() dto: UpdateLessonDto,
  ) {
    const principal = req.user!;
    return this.lessonService.updateLesson(principal.tenantId, lessonId, dto, principal);
  }

  @Get('lessons/:id')
  @RequireLmsPermission('lms.read')
  async getLesson(@Req() req: RequestWithPrincipal, @Param('id') lessonId: string) {
    const principal = req.user!;
    return this.lessonService.getLesson(principal.tenantId, lessonId, principal);
  }

  // ============================================================================
  // ATTACHMENTS & MATERIALS
  // ============================================================================

  @Post('lessons/:id/attachments')
  @RequireLmsPermission('lms.teach')
  async uploadAttachment(
    @Req() req: RequestWithPrincipal,
    @Param('id') lessonId: string,
    @Body() dto: UploadLessonAttachmentDto,
  ) {
    const principal = req.user!;
    return this.materialService.uploadAttachment(principal.tenantId, lessonId, dto, principal);
  }

  @Get('attachments/:id/download-token')
  @RequireLmsPermission('lms.read')
  async getDownloadToken(@Req() req: RequestWithPrincipal, @Param('id') attachmentId: string) {
    const principal = req.user!;
    return this.materialService.generateDownloadToken(principal.tenantId, attachmentId, principal);
  }

  @Get('attachments/:id/download')
  async downloadAttachment(
    @Param('id') attachmentId: string,
    @Query('token') token: string,
    @Res() res: Response,
  ) {
    const { buffer, fileName, mimeType } = await this.materialService.verifyAndRetrieveAttachment(
      attachmentId,
      token,
    );

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Length', buffer.length);
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(buffer);
  }

  // ============================================================================
  // ASSIGNMENTS & SUBMISSIONS
  // ============================================================================

  @Post('courses/:courseId/assignments')
  @RequireLmsPermission('lms.teach')
  async createAssignment(
    @Req() req: RequestWithPrincipal,
    @Param('courseId') courseId: string,
    @Body() dto: CreateAssignmentDto,
  ) {
    const principal = req.user!;
    return this.assignmentService.createAssignment(principal.tenantId, courseId, dto, principal);
  }

  @Put('assignments/:id')
  @RequireLmsPermission('lms.teach')
  async updateAssignment(
    @Req() req: RequestWithPrincipal,
    @Param('id') assignmentId: string,
    @Body() dto: UpdateAssignmentDto,
  ) {
    const principal = req.user!;
    return this.assignmentService.updateAssignment(
      principal.tenantId,
      assignmentId,
      dto,
      principal,
    );
  }

  @Post('assignments/:id/publish')
  @RequireLmsPermission('lms.teach')
  async publishAssignment(@Req() req: RequestWithPrincipal, @Param('id') assignmentId: string) {
    const principal = req.user!;
    return this.assignmentService.publishAssignment(principal.tenantId, assignmentId, principal);
  }

  @Post('assignments/:id/release-grades')
  @RequireLmsPermission('lms.teach')
  async releaseGrades(@Req() req: RequestWithPrincipal, @Param('id') assignmentId: string) {
    const principal = req.user!;
    return this.assignmentService.releaseGrades(principal.tenantId, assignmentId, principal);
  }

  @Get('assignments')
  @RequireLmsPermission('lms.read')
  async listAssignments(
    @Req() req: RequestWithPrincipal,
    @Query('teacherId') teacherId?: string,
    @Query('courseId') courseId?: string,
    @Query('limit') limit?: string,
  ) {
    const principal = req.user!;
    const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 50));
    return this.assignmentService.listAssignments(
      principal.tenantId,
      {
        ...(teacherId ? { teacherId } : {}),
        ...(courseId ? { courseId } : {}),
        limit: parsedLimit,
      },
      principal,
    );
  }

  @Get('assignments/:id')
  @RequireLmsPermission('lms.read')
  async getAssignment(@Req() req: RequestWithPrincipal, @Param('id') assignmentId: string) {
    const principal = req.user!;
    return this.assignmentService.getAssignment(principal.tenantId, assignmentId, principal);
  }

  @Post('assignments/:id/submit')
  @RequireLmsPermission('lms.read')
  async submitAssignment(
    @Req() req: RequestWithPrincipal,
    @Param('id') assignmentId: string,
    @Body() dto: SubmitAssignmentDto,
  ) {
    const principal = req.user!;
    return this.assignmentService.submitAssignment(
      principal.tenantId,
      assignmentId,
      dto,
      principal,
    );
  }

  @Post('submissions/:id/grade')
  @RequireLmsPermission('lms.teach')
  async gradeSubmission(
    @Req() req: RequestWithPrincipal,
    @Param('id') submissionId: string,
    @Body() dto: GradeSubmissionDto,
  ) {
    const principal = req.user!;
    return this.assignmentService.gradeSubmission(principal.tenantId, submissionId, dto, principal);
  }

  // ============================================================================
  // LIVE VIRTUAL SESSIONS
  // ============================================================================

  @Post('courses/:courseId/live-sessions')
  @RequireLmsPermission('lms.teach')
  async createLiveSession(
    @Req() req: RequestWithPrincipal,
    @Param('courseId') courseId: string,
    @Body() dto: CreateLiveSessionDto,
  ) {
    const principal = req.user!;
    return this.liveService.createLiveSession(principal.tenantId, courseId, dto, principal);
  }

  @Get('live-sessions/:id')
  @RequireLmsPermission('lms.read')
  async getLiveSession(@Req() req: RequestWithPrincipal, @Param('id') sessionId: string) {
    const principal = req.user!;
    return this.liveService.getLiveSession(principal.tenantId, sessionId, principal);
  }

  @Post('live-sessions/:id/attendance')
  @RequireLmsPermission('lms.teach')
  async recordLiveAttendance(
    @Req() req: RequestWithPrincipal,
    @Param('id') sessionId: string,
    @Body() dto: RecordLiveSessionAttendanceDto,
  ) {
    const principal = req.user!;
    return this.liveService.recordAttendance(principal.tenantId, sessionId, dto, principal);
  }

  // ============================================================================
  // PROGRESS TRACKING & DASHBOARD
  // ============================================================================

  @Post('lessons/:id/progress')
  @RequireLmsPermission('lms.read')
  async markLessonCompleted(@Req() req: RequestWithPrincipal, @Param('id') lessonId: string) {
    const principal = req.user!;
    return this.progressService.markLessonCompleted(principal.tenantId, lessonId, principal);
  }

  @Get('courses/:courseId/progress')
  @RequireLmsPermission('lms.read')
  async getStudentProgress(
    @Req() req: RequestWithPrincipal,
    @Param('courseId') courseId: string,
    @Query('studentId') studentId?: string,
  ) {
    const principal = req.user!;
    return this.progressService.getStudentProgress(
      principal.tenantId,
      courseId,
      studentId,
      principal,
    );
  }

  @Get('courses/:courseId/progress-dashboard')
  @RequireLmsPermission('lms.teach')
  async getSectionProgressDashboard(
    @Req() req: RequestWithPrincipal,
    @Param('courseId') courseId: string,
  ) {
    const principal = req.user!;
    return this.progressService.getSectionProgressDashboard(
      principal.tenantId,
      courseId,
      principal,
    );
  }

  // ============================================================================
  // DISCUSSION Q&A
  // ============================================================================

  @Post('courses/:courseId/discussions')
  @RequireLmsPermission('lms.read')
  async askQuestion(
    @Req() req: RequestWithPrincipal,
    @Param('courseId') courseId: string,
    @Body() dto: CreateDiscussionQuestionDto,
  ) {
    const principal = req.user!;
    return this.discussionService.askQuestion(principal.tenantId, courseId, dto, principal);
  }

  @Get('courses/:courseId/discussions')
  @RequireLmsPermission('lms.read')
  async listQuestions(@Req() req: RequestWithPrincipal, @Param('courseId') courseId: string) {
    const principal = req.user!;
    return this.discussionService.listQuestions(principal.tenantId, courseId, principal);
  }

  @Post('discussions/:id/replies')
  @RequireLmsPermission('lms.read')
  async replyQuestion(
    @Req() req: RequestWithPrincipal,
    @Param('id') questionId: string,
    @Body() dto: CreateDiscussionReplyDto,
  ) {
    const principal = req.user!;
    return this.discussionService.replyQuestion(principal.tenantId, questionId, dto, principal);
  }

  @Post('discussions/:id/report')
  @RequireLmsPermission('lms.read')
  async reportQuestion(
    @Req() req: RequestWithPrincipal,
    @Param('id') questionId: string,
    @Body() dto: ReportDiscussionDto,
  ) {
    const principal = req.user!;
    return this.discussionService.reportDiscussion(
      principal.tenantId,
      dto,
      { questionId },
      principal,
    );
  }

  @Post('discussions/replies/:id/report')
  @RequireLmsPermission('lms.read')
  async reportReply(
    @Req() req: RequestWithPrincipal,
    @Param('id') replyId: string,
    @Body() dto: ReportDiscussionDto,
  ) {
    const principal = req.user!;
    return this.discussionService.reportDiscussion(principal.tenantId, dto, { replyId }, principal);
  }

  @Post('discussions/:id/moderate')
  @RequireLmsPermission('lms.teach')
  async moderateQuestion(
    @Req() req: RequestWithPrincipal,
    @Param('id') questionId: string,
    @Body() dto: ModerateDiscussionDto,
  ) {
    const principal = req.user!;
    return this.discussionService.moderateQuestion(principal.tenantId, questionId, dto, principal);
  }
}
