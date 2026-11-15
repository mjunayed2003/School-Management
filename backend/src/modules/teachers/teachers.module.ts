import { Module } from '@nestjs/common';
import { AccessModule } from '../../core/access/access.module.js';
import { DatabaseModule } from '../../core/database/database.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { TeacherAccessPolicy } from './teacher.policy.js';
import { TeachersController } from './teachers.controller.js';
import { TeachersService } from './teachers.service.js';

@Module({
  imports: [DatabaseModule, SecurityModule, AccessModule],
  controllers: [TeachersController],
  providers: [
    TeachersService,
    TeacherAccessPolicy,
    {
      provide: 'TeachersPublicService',
      useExisting: TeachersService,
    },
  ],
  exports: [TeachersService, TeacherAccessPolicy, 'TeachersPublicService'],
})
export class TeachersModule {}
