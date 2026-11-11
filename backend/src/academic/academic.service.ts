import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type {
  CreateSessionDto,
  UpdateSessionDto,
} from './schemas/session.schema.js';
import type {
  CreateShiftDto,
  CreateClassDto,
  CreateSectionDto,
  UpdateSectionDto,
  CreateGroupDto,
} from './schemas/structure.schema.js';
import type {
  CreateSubjectDto,
  AssignClassSubjectDto,
  AssignStudentOptionalSubjectDto,
} from './schemas/subject.schema.js';

@Injectable()
export class AcademicService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // 1. Academic Sessions
  // ==========================================
  async createSession(schoolId: string, dto: CreateSessionDto) {
    const existing = await this.prisma.raw.academicSession.findFirst({
      where: { schoolId, name: dto.name },
    });
    if (existing) {
      throw new ConflictException(`Academic session '${dto.name}' already exists`);
    }

    if (dto.isCurrent) {
      await this.prisma.raw.academicSession.updateMany({
        where: { schoolId, isCurrent: true },
        data: { isCurrent: false },
      });
    }

    return this.prisma.raw.academicSession.create({
      data: {
        schoolId,
        name: dto.name,
        startDate: new Date(dto.startDate),
        endDate: new Date(dto.endDate),
        isCurrent: dto.isCurrent ?? false,
      },
    });
  }

  async listSessions(schoolId: string, includeArchived = false) {
    const where: any = { schoolId };
    if (!includeArchived) {
      where.isArchived = false;
    }
    return this.prisma.raw.academicSession.findMany({
      where,
      orderBy: { startDate: 'desc' },
    });
  }

  async getCurrentSession(schoolId: string) {
    const session = await this.prisma.raw.academicSession.findFirst({
      where: { schoolId, isCurrent: true, isArchived: false },
    });
    if (!session) {
      // Fallback to latest unarchived session
      return this.prisma.raw.academicSession.findFirst({
        where: { schoolId, isArchived: false },
        orderBy: { startDate: 'desc' },
      });
    }
    return session;
  }

  async updateSession(schoolId: string, id: string, dto: UpdateSessionDto) {
    const session = await this.prisma.raw.academicSession.findFirst({
      where: { id, schoolId },
    });
    if (!session) throw new NotFoundException('Session not found');

    if (dto.isCurrent) {
      await this.prisma.raw.academicSession.updateMany({
        where: { schoolId, isCurrent: true },
        data: { isCurrent: false },
      });
    }

    const data: any = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.startDate !== undefined) data.startDate = new Date(dto.startDate);
    if (dto.endDate !== undefined) data.endDate = new Date(dto.endDate);
    if (dto.isCurrent !== undefined) data.isCurrent = dto.isCurrent;
    if (dto.isArchived !== undefined) data.isArchived = dto.isArchived;

    return this.prisma.raw.academicSession.update({
      where: { id },
      data,
    });
  }

  // ==========================================
  // 2. Shifts
  // ==========================================
  async createShift(schoolId: string, dto: CreateShiftDto) {
    const existing = await this.prisma.raw.shift.findFirst({
      where: { schoolId, name: dto.name },
    });
    if (existing) {
      throw new ConflictException(`Shift '${dto.name}' already exists`);
    }

    return this.prisma.raw.shift.create({
      data: {
        schoolId,
        name: dto.name,
        startTime: dto.startTime,
        endTime: dto.endTime,
      },
    });
  }

  async listShifts(schoolId: string) {
    return this.prisma.raw.shift.findMany({
      where: { schoolId, isActive: true },
      include: {
        _count: { select: { sections: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  // ==========================================
  // 3. Classes & Sections
  // ==========================================
  async createClass(schoolId: string, dto: CreateClassDto) {
    const existing = await this.prisma.raw.class.findFirst({
      where: { schoolId, name: dto.name },
    });
    if (existing) {
      throw new ConflictException(`Class '${dto.name}' already exists`);
    }

    return this.prisma.raw.class.create({
      data: {
        schoolId,
        name: dto.name,
        numericValue: dto.numericValue,
        code: dto.code,
      },
    });
  }

  async listClasses(schoolId: string) {
    return this.prisma.raw.class.findMany({
      where: { schoolId, isActive: true },
      include: {
        sections: {
          where: { isActive: true },
          include: {
            shift: true,
            classTeacher: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
        classSubjects: {
          include: {
            subject: true,
            group: true,
          },
        },
      },
      orderBy: { numericValue: 'asc' },
    });
  }

  async createSection(schoolId: string, dto: CreateSectionDto) {
    const targetClass = await this.prisma.raw.class.findFirst({
      where: { id: dto.classId, schoolId },
    });
    if (!targetClass) throw new NotFoundException('Class not found');

    const existing = await this.prisma.raw.section.findFirst({
      where: { schoolId, classId: dto.classId, name: dto.name },
    });
    if (existing) {
      throw new ConflictException(`Section '${dto.name}' already exists in this class`);
    }

    return this.prisma.raw.section.create({
      data: {
        schoolId,
        classId: dto.classId,
        shiftId: dto.shiftId,
        name: dto.name,
        roomNo: dto.roomNo,
        capacity: dto.capacity,
        classTeacherId: dto.classTeacherId,
      },
      include: {
        class: true,
        shift: true,
        classTeacher: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });
  }

  async updateSection(schoolId: string, id: string, dto: UpdateSectionDto) {
    const section = await this.prisma.raw.section.findFirst({
      where: { id, schoolId },
    });
    if (!section) throw new NotFoundException('Section not found');

    return this.prisma.raw.section.update({
      where: { id },
      data: dto,
    });
  }

  // ==========================================
  // 4. Groups / Streams
  // ==========================================
  async createGroup(schoolId: string, dto: CreateGroupDto) {
    const existing = await this.prisma.raw.group.findFirst({
      where: { schoolId, name: dto.name },
    });
    if (existing) {
      throw new ConflictException(`Group '${dto.name}' already exists`);
    }

    return this.prisma.raw.group.create({
      data: {
        schoolId,
        name: dto.name,
        code: dto.code,
      },
    });
  }

  async listGroups(schoolId: string) {
    return this.prisma.raw.group.findMany({
      where: { schoolId, isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  // ==========================================
  // 5. Subjects & Class Subject Mapping
  // ==========================================
  async createSubject(schoolId: string, dto: CreateSubjectDto) {
    const existing = await this.prisma.raw.subject.findFirst({
      where: { schoolId, code: dto.code },
    });
    if (existing) {
      throw new ConflictException(`Subject code '${dto.code}' already exists`);
    }

    return this.prisma.raw.subject.create({
      data: {
        schoolId,
        name: dto.name,
        code: dto.code,
        type: dto.type,
        hasPractical: dto.hasPractical,
        totalMarks: dto.totalMarks,
        passMarks: dto.passMarks,
      },
    });
  }

  async listSubjects(schoolId: string) {
    return this.prisma.raw.subject.findMany({
      where: { schoolId, isActive: true },
      orderBy: { code: 'asc' },
    });
  }

  async assignSubjectToClass(schoolId: string, dto: AssignClassSubjectDto) {
    const [targetClass, targetSubject] = await Promise.all([
      this.prisma.raw.class.findFirst({ where: { id: dto.classId, schoolId } }),
      this.prisma.raw.subject.findFirst({ where: { id: dto.subjectId, schoolId } }),
    ]);

    if (!targetClass || !targetSubject) {
      throw new NotFoundException('Class or Subject not found');
    }

    const existing = await this.prisma.raw.classSubject.findFirst({
      where: {
        schoolId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        groupId: dto.groupId ?? null,
      },
    });

    if (existing) {
      throw new ConflictException('Subject is already mapped to this class/group');
    }

    return this.prisma.raw.classSubject.create({
      data: {
        schoolId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        groupId: dto.groupId,
        isCompulsory: dto.isCompulsory,
        isOptionalCandidate: dto.isOptionalCandidate,
      },
      include: {
        subject: true,
        group: true,
      },
    });
  }

  async assignStudentOptionalSubject(
    schoolId: string,
    dto: AssignStudentOptionalSubjectDto,
  ) {
    return this.prisma.raw.studentOptionalSubject.upsert({
      where: {
        schoolId_studentId_subjectId_sessionId: {
          schoolId,
          studentId: dto.studentId,
          subjectId: dto.subjectId,
          sessionId: dto.sessionId,
        },
      },
      update: {},
      create: {
        schoolId,
        studentId: dto.studentId,
        subjectId: dto.subjectId,
        sessionId: dto.sessionId,
      },
    });
  }
}
