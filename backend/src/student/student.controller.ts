import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { StudentService } from './student.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { SubscriptionFeatureGuard } from '../common/guards/subscription-feature.guard.js';
import { RequireFeature } from '../common/decorators/require-feature.decorator.js';
import {
  CurrentSchoolId,
  CurrentUser,
} from '../common/decorators/current-user.decorator.js';

import {
  createStudentSchema,
  updateStudentSchema,
  createDocumentSchema,
  createDisciplinaryRecordSchema,
  bulkImportStudentsSchema,
} from './schemas/student.schema.js';
import type {
  CreateStudentDto,
  UpdateStudentDto,
  CreateDocumentDto,
  CreateDisciplinaryRecordDto,
  BulkImportStudentsDto,
} from './schemas/student.schema.js';

import { promoteStudentsSchema } from './schemas/promotion.schema.js';
import type { PromoteStudentsDto } from './schemas/promotion.schema.js';

@Controller('api/v1/students')
@UseGuards(JwtAuthGuard, SubscriptionFeatureGuard)
@RequireFeature('CORE_ACADEMIC')
export class StudentController {
  constructor(private readonly studentService: StudentService) {}

  @Get()
  async listStudents(
    @CurrentSchoolId() schoolId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('classId') classId?: string,
    @Query('sectionId') sectionId?: string,
    @Query('sessionId') sessionId?: string,
    @Query('status') status?: string,
  ) {
    return this.studentService.listStudents(schoolId, {
      page,
      limit,
      search,
      classId,
      sectionId,
      sessionId,
      status,
    });
  }

  @Post()
  async createStudent(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: createStudentSchema }) dto: CreateStudentDto,
  ) {
    return this.studentService.createStudent(schoolId, dto);
  }

  @Post('bulk-import')
  async bulkImport(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: bulkImportStudentsSchema }) dto: BulkImportStudentsDto,
  ) {
    return this.studentService.bulkImport(schoolId, dto);
  }

  @Post('promote')
  async promoteStudents(
    @CurrentSchoolId() schoolId: string,
    @Body({ schema: promoteStudentsSchema }) dto: PromoteStudentsDto,
  ) {
    return this.studentService.promoteStudents(schoolId, dto);
  }

  @Get(':id')
  async getStudentProfile(
    @CurrentSchoolId() schoolId: string,
    @Param('id') id: string,
  ) {
    return this.studentService.getStudentProfile(schoolId, id);
  }

  @Patch(':id')
  async updateStudent(
    @CurrentSchoolId() schoolId: string,
    @Param('id') id: string,
    @Body({ schema: updateStudentSchema }) dto: UpdateStudentDto,
  ) {
    return this.studentService.updateStudent(schoolId, id, dto);
  }

  @Post(':id/documents')
  async addDocument(
    @CurrentSchoolId() schoolId: string,
    @Param('id') id: string,
    @Body({ schema: createDocumentSchema }) dto: CreateDocumentDto,
  ) {
    return this.studentService.addDocument(schoolId, id, dto);
  }

  @Delete(':id/documents/:docId')
  async deleteDocument(
    @CurrentSchoolId() schoolId: string,
    @Param('docId') docId: string,
  ) {
    return this.studentService.deleteDocument(schoolId, docId);
  }

  @Post(':id/disciplinary-records')
  async addDisciplinaryRecord(
    @CurrentSchoolId() schoolId: string,
    @Param('id') id: string,
    @CurrentUser('userId') reportedById: string,
    @Body({ schema: createDisciplinaryRecordSchema })
    dto: CreateDisciplinaryRecordDto,
  ) {
    return this.studentService.addDisciplinaryRecord(
      schoolId,
      id,
      dto,
      reportedById,
    );
  }
}

