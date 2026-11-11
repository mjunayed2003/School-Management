import { Module } from '@nestjs/common';
import { AcademicController } from './academic.controller.js';
import { AcademicService } from './academic.service.js';
import { RoutineController } from './routine.controller.js';
import { RoutineService } from './routine.service.js';
import { SyllabusController } from './syllabus.controller.js';
import { SyllabusService } from './syllabus.service.js';

@Module({
  controllers: [
    AcademicController,
    RoutineController,
    SyllabusController,
  ],
  providers: [
    AcademicService,
    RoutineService,
    SyllabusService,
  ],
  exports: [
    AcademicService,
    RoutineService,
    SyllabusService,
  ],
})
export class AcademicModule {}

