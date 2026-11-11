import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { StudentService } from './student.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { SubscriptionFeatureGuard } from '../common/guards/subscription-feature.guard.js';
import { RequireFeature } from '../common/decorators/require-feature.decorator.js';
import { CurrentSchoolId } from '../common/decorators/current-user.decorator.js';

import {
  createCertificateTemplateSchema,
  generateBatchCertificateSchema,
} from './schemas/certificate.schema.js';
import type {
  CreateCertificateTemplateDto,
  GenerateBatchCertificateDto,
} from './schemas/certificate.schema.js';

@Controller('api/v1/certificates')
@UseGuards(JwtAuthGuard, SubscriptionFeatureGuard)
@RequireFeature('CORE_ACADEMIC')
export class CertificateController {
  constructor(private readonly studentService: StudentService) {}

  @Post('templates')
  async createTemplate(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: createCertificateTemplateSchema })
    dto: CreateCertificateTemplateDto,
  ) {
    return this.studentService.createTemplate(schoolId, dto);
  }

  @Get('templates')
  async listTemplates(
    @CurrentSchoolId() schoolId: string,
    @Query('type') type?: string,
  ) {
    return this.studentService.listTemplates(schoolId, type);
  }

  @Post('generate-batch')
  async generateBatch(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: generateBatchCertificateSchema })
    dto: GenerateBatchCertificateDto,
  ) {
    return this.studentService.generateBatchCertificates(schoolId, dto);
  }
}

