import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RoutineService } from './routine.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { SubscriptionFeatureGuard } from '../common/guards/subscription-feature.guard.js';
import { RequireFeature } from '../common/decorators/require-feature.decorator.js';
import {
  CurrentSchoolId,
  CurrentUser,
} from '../common/decorators/current-user.decorator.js';
import {
  createRoutineSchema,
  checkRoutineConflictSchema,
} from './schemas/routine.schema.js';
import type {
  CreateRoutineDto,
  CheckRoutineConflictDto,
} from './schemas/routine.schema.js';

@Controller('api/v1/academic/routines')
@UseGuards(JwtAuthGuard, SubscriptionFeatureGuard)
@RequireFeature('CORE_ACADEMIC')
export class RoutineController {
  constructor(private readonly routineService: RoutineService) {}

  @Post()
  async createRoutine(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: createRoutineSchema }) dto: CreateRoutineDto,
  ) {
    return this.routineService.createRoutineItem(schoolId, dto);
  }

  @Post('check-conflict')
  @HttpCode(HttpStatus.OK)
  async checkConflict(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: checkRoutineConflictSchema }) dto: CheckRoutineConflictDto,
  ) {
    return this.routineService.checkConflicts(schoolId, dto);
  }

  @Get('grid')
  async getRoutineGrid(
    @CurrentSchoolId() schoolId: string,
    @Query('sessionId') sessionId: string,
    @Query('classId') classId: string,
    @Query('sectionId') sectionId: string,
  ) {
    return this.routineService.getSectionRoutineGrid(
      schoolId,
      sessionId,
      classId,
      sectionId,
    );
  }

  @Get('my-schedule')
  async getMySchedule(
    @CurrentSchoolId() schoolId: string,
    @CurrentUser('userId') teacherId: string,
    @Query('sessionId') sessionId: string,
  ) {
    return this.routineService.getTeacherSchedule(
      schoolId,
      sessionId,
      teacherId,
    );
  }

  @Delete(':id')
  async deleteRoutine(
    @CurrentSchoolId() schoolId: string,
    @Param('id') id: string,
  ) {
    return this.routineService.deleteRoutineItem(schoolId, id);
  }
}

