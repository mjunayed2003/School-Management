import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { GuardiansModule } from '../guardians/guardians.module.js';
import { StudentsModule } from '../students/students.module.js';
import { TeachersModule } from '../teachers/teachers.module.js';
import { DataImportController } from './data-import.controller.js';
import { DataImportService } from './data-import.service.js';
import { ImportPermissionGuard } from './guards/import-permission.guard.js';

@Module({
  imports: [DatabaseModule, SecurityModule, StudentsModule, TeachersModule, GuardiansModule],
  controllers: [DataImportController],
  providers: [DataImportService, ImportPermissionGuard],
  exports: [DataImportService],
})
export class DataImportModule {}
