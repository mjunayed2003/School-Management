import {
  type CanActivate,
  Controller,
  Delete,
  type ExecutionContext,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Injectable,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { TenantAuthGuard } from '../../tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../tenancy/tenant-context.interface.js';
import { StudentExampleService } from './student-example.service.js';
import type { StudentQueryFilter } from './student-example.types.js';

@Injectable()
export class ExampleJwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{ user?: AuthenticatedPrincipal }>();
    return Boolean(req.user);
  }
}

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('students')
@UseGuards(ExampleJwtAuthGuard, TenantAuthGuard)
export class StudentExampleController {
  constructor(
    @Inject(StudentExampleService)
    private readonly studentService: StudentExampleService,
  ) {}

  @Get(':id')
  async getStudentById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const student = await this.studentService.getStudentById(req.user!, id);
    return {
      success: true,
      data: student,
    };
  }

  @Get()
  async listStudents(
    @Req() req: RequestWithPrincipal,
    @Query('classId') classId?: string,
    @Query('sectionId') sectionId?: string,
  ) {
    const filter: Partial<StudentQueryFilter> = {};
    if (classId) filter.classId = classId;
    if (sectionId) filter.sectionId = sectionId;
    const students = await this.studentService.listStudents(req.user!, filter);
    return {
      success: true,
      data: students,
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async deleteStudent(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.studentService.deleteStudent(req.user!, id);
  }
}
