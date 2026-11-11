import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdmissionService } from './admission.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { SubscriptionFeatureGuard } from '../common/guards/subscription-feature.guard.js';
import { RequireFeature } from '../common/decorators/require-feature.decorator.js';
import { CurrentSchoolId } from '../common/decorators/current-user.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';

import {
  createCircularSchema,
  submitApplicationSchema,
  payApplicationFeeSchema,
  enterMarksSchema,
  processMeritListSchema,
  convertApplicationSchema,
} from './schemas/admission.schema.js';
import type {
  CreateCircularDto,
  SubmitApplicationDto,
  PayApplicationFeeDto,
  EnterMarksDto,
  ProcessMeritListDto,
  ConvertApplicationDto,
} from './schemas/admission.schema.js';

@Controller('api/v1/admissions')
export class AdmissionController {
  constructor(private readonly admissionService: AdmissionService) {}

  // 1. Circulars (Admin)
  @UseGuards(JwtAuthGuard, SubscriptionFeatureGuard)
  @RequireFeature('CORE_ACADEMIC')
  @Post('circulars')
  async createCircular(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: createCircularSchema }) dto: CreateCircularDto,
  ) {
    return this.admissionService.createCircular(schoolId, dto);
  }

  @UseGuards(JwtAuthGuard, SubscriptionFeatureGuard)
  @RequireFeature('CORE_ACADEMIC')
  @Get('circulars')
  async listCircularsAdmin(@CurrentSchoolId() schoolId: string) {
    return this.admissionService.listCirculars(schoolId, false);
  }

  // 2. Public Endpoints
  @Public()
  @Get('public/circulars')
  async listPublicCirculars(@Query('schoolId') schoolId: string) {
    return this.admissionService.listCirculars(schoolId, true);
  }

  @Public()
  @Post('public/applications')
  async submitApplication(
    @Query('schoolId') schoolId: string,
    @Body({ schema: submitApplicationSchema }) dto: SubmitApplicationDto,
  ) {
    return this.admissionService.submitApplication(schoolId, dto);
  }

  @Public()
  @Post('public/applications/:id/pay')
  @HttpCode(HttpStatus.OK)
  async payApplicationFee(
    @Query('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body({ schema: payApplicationFeeSchema }) dto: PayApplicationFeeDto,
  ) {
    return this.admissionService.payApplicationFee(schoolId, id, dto);
  }

  // 3. Exam Marks & Merit List (Admin)
  @UseGuards(JwtAuthGuard, SubscriptionFeatureGuard)
  @RequireFeature('CORE_ACADEMIC')
  @Post('circulars/:id/marks-entry')
  async enterMarks(
    @CurrentSchoolId() schoolId: string,
    @Param('id') circularId: string,
    @Body({ schema: enterMarksSchema }) dto: EnterMarksDto,
  ) {
    return this.admissionService.enterMarks(schoolId, circularId, dto);
  }

  @UseGuards(JwtAuthGuard, SubscriptionFeatureGuard)
  @RequireFeature('CORE_ACADEMIC')
  @Post('circulars/:id/process-merit-list')
  async processMeritList(
    @CurrentSchoolId() schoolId: string,
    @Param('id') circularId: string,
    @Body({ schema: processMeritListSchema }) dto: ProcessMeritListDto,
  ) {
    return this.admissionService.processMeritList(schoolId, circularId, dto);
  }

  // 4. One-Click Convert to Student
  @UseGuards(JwtAuthGuard, SubscriptionFeatureGuard)
  @RequireFeature('CORE_ACADEMIC')
  @Post('applications/:id/convert')
  async convertToStudent(
    @CurrentSchoolId() schoolId: string,
    @Param('id') applicationId: string,
    @Body({ schema: convertApplicationSchema }) dto: ConvertApplicationDto,
  ) {
    return this.admissionService.convertApplicantToStudent(
      schoolId,
      applicationId,
      dto,
    );
  }
}
