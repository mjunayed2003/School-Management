import { Module } from '@nestjs/common';
import { AuditLogsModule } from '../audit/audit.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { AcademicStructureController } from './academic-structure.controller.js';
import { AcademicStructurePublicApi } from './academic-structure.public-api.js';
import { AcademicPermissionGuard } from './guards/academic-permission.guard.js';
import { AcademicStructureService } from './services/academic-structure.service.js';
import { AcademicTemplateService } from './services/template.service.js';

@Module({
  imports: [AuthModule, AuditLogsModule],
  controllers: [AcademicStructureController],
  providers: [
    AcademicStructureService,
    AcademicTemplateService,
    AcademicPermissionGuard,
    AcademicStructurePublicApi,
  ],
  exports: [AcademicStructureService, AcademicTemplateService, AcademicStructurePublicApi],
})
export class AcademicStructureModule {}
