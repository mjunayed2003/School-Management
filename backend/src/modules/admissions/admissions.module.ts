import { Module } from '@nestjs/common';
import { AccessModule } from '../../core/access/access.module.js';
import { DatabaseModule } from '../../core/database/database.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { FeeStructureModule } from '../fee-structure/fee-structure.module.js';
import { GuardiansModule } from '../guardians/guardians.module.js';
import { StudentsModule } from '../students/students.module.js';
import { TenantsModule } from '../tenants/tenants.module.js';
import { AdmissionsController } from './admissions.controller.js';
import { AdmissionPermissionGuard } from './guards/admission-permission.guard.js';
import { AdmissionsService } from './services/admissions.service.js';
import { AdmissionFileService } from './services/admission-file.service.js';
import { AntiBotService } from './services/anti-bot.service.js';
import { MeritEngineService } from './services/merit-engine.service.js';

@Module({
  imports: [
    DatabaseModule,
    SecurityModule,
    AccessModule,
    TenantsModule,
    StudentsModule,
    GuardiansModule,
    FeeStructureModule,
  ],
  controllers: [AdmissionsController],
  providers: [
    AdmissionsService,
    AdmissionFileService,
    AntiBotService,
    MeritEngineService,
    AdmissionPermissionGuard,
  ],
  exports: [AdmissionsService, AdmissionFileService, AntiBotService, MeritEngineService],
})
export class AdmissionsModule {}
