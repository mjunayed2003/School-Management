import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SyllabusService } from './syllabus.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { SubscriptionFeatureGuard } from '../common/guards/subscription-feature.guard.js';
import { RequireFeature } from '../common/decorators/require-feature.decorator.js';
import {
  CurrentSchoolId,
  CurrentUser,
} from '../common/decorators/current-user.decorator.js';
import {
  createChapterSchema,
  createLessonPlanSchema,
  completeLessonPlanSchema,
} from './schemas/syllabus.schema.js';
import type {
  CreateChapterDto,
  CreateLessonPlanDto,
  CompleteLessonPlanDto,
} from './schemas/syllabus.schema.js';

@Controller('api/v1/academic/syllabus')
@UseGuards(JwtAuthGuard, SubscriptionFeatureGuard)
@RequireFeature('CORE_ACADEMIC')
export class SyllabusController {
  constructor(private readonly syllabusService: SyllabusService) {}

  @Post('chapters')
  async createChapter(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: createChapterSchema }) dto: CreateChapterDto,
  ) {
    return this.syllabusService.createChapter(schoolId, dto);
  }

  @Get('chapters')
  async listChapters(
    @CurrentSchoolId() schoolId: string,
    @Query('classId') classId?: string,
    @Query('subjectId') subjectId?: string,
  ) {
    return this.syllabusService.listChapters(schoolId, classId, subjectId);
  }

  @Post('lesson-plans')
  async createLessonPlan(
    @CurrentSchoolId() schoolId: string,
    @CurrentUser('userId') teacherId: string,
    @Body({ schema: createLessonPlanSchema }) dto: CreateLessonPlanDto,
  ) {
    return this.syllabusService.createLessonPlan(schoolId, teacherId, dto);
  }

  @Patch('lesson-plans/:id/complete')
  async completeLessonPlan(
    @CurrentSchoolId() schoolId: string,
    @Param('id') id: string,
    @Body({ schema: completeLessonPlanSchema }) dto: CompleteLessonPlanDto,
  ) {
    return this.syllabusService.completeLessonPlan(schoolId, id, dto);
  }

  @Get('progress-dashboard')
  async getProgressDashboard(
    @CurrentSchoolId() schoolId: string,
    @Query('classId') classId?: string,
    @Query('subjectId') subjectId?: string,
  ) {
    return this.syllabusService.getProgressDashboard(
      schoolId,
      classId,
      subjectId,
    );
  }
}

