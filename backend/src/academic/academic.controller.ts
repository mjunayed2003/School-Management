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
import { AcademicService } from './academic.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { SubscriptionFeatureGuard } from '../common/guards/subscription-feature.guard.js';
import { RequireFeature } from '../common/decorators/require-feature.decorator.js';
import { CurrentSchoolId } from '../common/decorators/current-user.decorator.js';

import { createSessionSchema } from './schemas/session.schema.js';
import type { CreateSessionDto } from './schemas/session.schema.js';
import { updateSessionSchema } from './schemas/session.schema.js';
import type { UpdateSessionDto } from './schemas/session.schema.js';

import {
  createShiftSchema,
  createClassSchema,
  createSectionSchema,
  updateSectionSchema,
  createGroupSchema,
} from './schemas/structure.schema.js';
import type {
  CreateShiftDto,
  CreateClassDto,
  CreateSectionDto,
  UpdateSectionDto,
  CreateGroupDto,
} from './schemas/structure.schema.js';

import {
  createSubjectSchema,
  assignClassSubjectSchema,
  assignStudentOptionalSubjectSchema,
} from './schemas/subject.schema.js';
import type {
  CreateSubjectDto,
  AssignClassSubjectDto,
  AssignStudentOptionalSubjectDto,
} from './schemas/subject.schema.js';

@Controller('api/v1/academic')
@UseGuards(JwtAuthGuard, SubscriptionFeatureGuard)
@RequireFeature('CORE_ACADEMIC')
export class AcademicController {
  constructor(private readonly academicService: AcademicService) {}

  // ==========================================
  // 1. Sessions
  // ==========================================
  @Post('sessions')
  async createSession(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: createSessionSchema }) dto: CreateSessionDto,
  ) {
    return this.academicService.createSession(schoolId, dto);
  }

  @Get('sessions')
  async listSessions(
    @CurrentSchoolId() schoolId: string,
    @Query('includeArchived') includeArchived?: string,
  ) {
    return this.academicService.listSessions(schoolId, includeArchived === 'true');
  }

  @Get('sessions/current')
  async getCurrentSession(@CurrentSchoolId() schoolId: string) {
    return this.academicService.getCurrentSession(schoolId);
  }

  @Patch('sessions/:id')
  async updateSession(
    @CurrentSchoolId() schoolId: string,
    @Param('id') id: string,
    @Body({ schema: updateSessionSchema }) dto: UpdateSessionDto,
  ) {
    return this.academicService.updateSession(schoolId, id, dto);
  }

  // ==========================================
  // 2. Shifts
  // ==========================================
  @Post('shifts')
  async createShift(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: createShiftSchema }) dto: CreateShiftDto,
  ) {
    return this.academicService.createShift(schoolId, dto);
  }

  @Get('shifts')
  async listShifts(@CurrentSchoolId() schoolId: string) {
    return this.academicService.listShifts(schoolId);
  }

  // ==========================================
  // 3. Classes & Sections
  // ==========================================
  @Post('classes')
  async createClass(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: createClassSchema }) dto: CreateClassDto,
  ) {
    return this.academicService.createClass(schoolId, dto);
  }

  @Get('classes')
  async listClasses(@CurrentSchoolId() schoolId: string) {
    return this.academicService.listClasses(schoolId);
  }

  @Post('sections')
  async createSection(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: createSectionSchema }) dto: CreateSectionDto,
  ) {
    return this.academicService.createSection(schoolId, dto);
  }

  @Patch('sections/:id')
  async updateSection(
    @CurrentSchoolId() schoolId: string,
    @Param('id') id: string,
    @Body({ schema: updateSectionSchema }) dto: UpdateSectionDto,
  ) {
    return this.academicService.updateSection(schoolId, id, dto);
  }

  // ==========================================
  // 4. Groups / Streams
  // ==========================================
  @Post('groups')
  async createGroup(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: createGroupSchema }) dto: CreateGroupDto,
  ) {
    return this.academicService.createGroup(schoolId, dto);
  }

  @Get('groups')
  async listGroups(@CurrentSchoolId() schoolId: string) {
    return this.academicService.listGroups(schoolId);
  }

  // ==========================================
  // 5. Subjects & Mapping
  // ==========================================
  @Post('subjects')
  async createSubject(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: createSubjectSchema }) dto: CreateSubjectDto,
  ) {
    return this.academicService.createSubject(schoolId, dto);
  }

  @Get('subjects')
  async listSubjects(@CurrentSchoolId() schoolId: string) {
    return this.academicService.listSubjects(schoolId);
  }

  @Post('class-subjects')
  async assignSubjectToClass(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: assignClassSubjectSchema }) dto: AssignClassSubjectDto,
  ) {
    return this.academicService.assignSubjectToClass(schoolId, dto);
  }

  @Post('student-optional-subjects')
  async assignStudentOptionalSubject(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: assignStudentOptionalSubjectSchema })
    dto: AssignStudentOptionalSubjectDto,
  ) {
    return this.academicService.assignStudentOptionalSubject(schoolId, dto);
  }
}

