import { Module } from '@nestjs/common';
import { AccessModule } from '../../core/access/access.module.js';
import { DatabaseModule } from '../../core/database/database.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { GuardiansModule } from '../guardians/guardians.module.js';
import { TeachersModule } from '../teachers/teachers.module.js';
import { StudentAccessPolicy } from './student.policy.js';
import { StudentsController } from './students.controller.js';
import { StudentsService } from './students.service.js';

@Module({
  imports: [DatabaseModule, SecurityModule, AccessModule, TeachersModule, GuardiansModule],
  controllers: [StudentsController],
  providers: [
    StudentsService,
    StudentAccessPolicy,
    {
      provide: 'StudentsPublicService',
      useExisting: StudentsService,
    },
  ],
  exports: [StudentsService, StudentAccessPolicy, 'StudentsPublicService'],
})
export class StudentsModule {}
