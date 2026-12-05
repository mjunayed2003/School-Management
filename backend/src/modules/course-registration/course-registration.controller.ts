import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Ip,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RequiresFeatureGuard } from '../../core/feature-flags/requires-feature.guard.js';
import { RequiresFeature } from '../../core/feature-flags/requires-feature.decorator.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  CourseRegistrationPermissionGuard,
  RequireRegistrationPermission,
} from './guards/course-registration-permission.guard.js';
import { CourseRegistrationService } from './services/course-registration.service.js';
import { RegistrationWindowService } from './services/registration-window.service.js';
import {
  CreateRegistrationWindowDto,
  DropCourseDto,
  RegisterCoursesDto,
} from './dto/course-registration.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller(['course-registration', 'api/v1/course-registration'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, RequiresFeatureGuard, CourseRegistrationPermissionGuard)
@RequiresFeature('SEMESTER_SYSTEM')
export class CourseRegistrationController {
  constructor(
    @Inject(CourseRegistrationService)
    private readonly registrationService: CourseRegistrationService,
    @Inject(RegistrationWindowService)
    private readonly windowService: RegistrationWindowService,
  ) {}

  @Post('windows')
  @RequireRegistrationPermission('registration.manage')
  @HttpCode(HttpStatus.CREATED)
  async createWindow(@Req() req: RequestWithPrincipal, @Body() dto: CreateRegistrationWindowDto) {
    return this.windowService.createRegistrationWindow(req.user!.tenantId, dto);
  }

  @Get('windows')
  async listWindows(@Req() req: RequestWithPrincipal) {
    return this.windowService.listWindows(req.user!.tenantId);
  }

  @Post('register')
  @RequireRegistrationPermission('registration.self')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Req() req: RequestWithPrincipal,
    @Body() dto: RegisterCoursesDto,
    @Ip() clientIp: string,
  ) {
    return this.registrationService.registerCourses(req.user!.tenantId, dto, req.user!, clientIp);
  }

  @Post('drop')
  @RequireRegistrationPermission('registration.self')
  @HttpCode(HttpStatus.OK)
  async drop(@Req() req: RequestWithPrincipal, @Body() dto: DropCourseDto, @Ip() clientIp: string) {
    return this.registrationService.dropCourse(req.user!.tenantId, dto, req.user!, clientIp);
  }

  @Get('student/:studentId')
  async listStudentRegistrations(
    @Req() req: RequestWithPrincipal,
    @Param('studentId') studentId: string,
    @Query('termCode') termCode?: string,
  ) {
    return this.registrationService.listStudentRegistrations(
      req.user!.tenantId,
      studentId,
      termCode,
    );
  }
}
