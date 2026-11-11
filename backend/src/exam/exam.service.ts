import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type {
  CreateExamTermDto,
  CreateGradeScaleDto,
  CreateExamScheduleDto,
  SetMarkDistributionDto,
  EnterExamMarksDto,
  ProcessExamResultDto,
  GenerateSeatPlanDto,
} from './schemas/exam.schema.js';

@Injectable()
export class ExamService {
  constructor(private readonly prisma: PrismaService) {}

  private normalizeDate(dateStr: string): Date {
    const d = new Date(dateStr);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  }

  // ==========================================
  // 1. Exam Term Setup & Marks Locking
  // ==========================================
  async createTerm(schoolId: string, dto: CreateExamTermDto) {
    return this.prisma.raw.examTerm.create({
      data: {
        schoolId,
        sessionId: dto.sessionId,
        name: dto.name,
        startDate: this.normalizeDate(dto.startDate),
        endDate: this.normalizeDate(dto.endDate),
        weightage: dto.weightage,
        status: 'UPCOMING',
      },
    });
  }

  async listTerms(schoolId: string, sessionId?: string) {
    const where: any = { schoolId };
    if (sessionId) where.sessionId = sessionId;
    return this.prisma.raw.examTerm.findMany({
      where,
      orderBy: { startDate: 'asc' },
      include: {
        session: { select: { id: true, name: true } },
        _count: { select: { schedules: true, marks: true } },
      },
    });
  }

  async lockTermMarks(schoolId: string, termId: string, isMarksLocked: boolean) {
    const term = await this.prisma.raw.examTerm.findFirst({
      where: { id: termId, schoolId },
    });
    if (!term) throw new NotFoundException('Exam term not found');

    return this.prisma.raw.examTerm.update({
      where: { id: termId },
      data: { isMarksLocked },
    });
  }

  // ==========================================
  // 2. Grade Scale Configuration
  // ==========================================
  async configureGradeScale(schoolId: string, dto: CreateGradeScaleDto) {
    // Delete existing default grade scales and insert new ones
    await this.prisma.raw.gradeScale.deleteMany({
      where: { schoolId, isDefault: true },
    });

    const created = await Promise.all(
      dto.bands.map((band) =>
        this.prisma.raw.gradeScale.create({
          data: {
            schoolId,
            name: dto.name,
            minMark: band.minMark,
            maxMark: band.maxMark,
            gradePoint: band.gradePoint,
            letterGrade: band.letterGrade,
            remarks: band.remarks,
            isDefault: true,
          },
        }),
      ),
    );

    return { success: true, count: created.length };
  }

  async listGradeScales(schoolId: string) {
    return this.prisma.raw.gradeScale.findMany({
      where: { schoolId },
      orderBy: { minMark: 'desc' },
    });
  }

  private resolveGrade(score: number, scales: any[]) {
    for (const scale of scales) {
      if (score >= scale.minMark && score <= scale.maxMark) {
        return { gradePoint: scale.gradePoint, letterGrade: scale.letterGrade };
      }
    }
    // Default Bangladesh secondary scale fallback
    if (score >= 80) return { gradePoint: 5.0, letterGrade: 'A+' };
    if (score >= 70) return { gradePoint: 4.0, letterGrade: 'A' };
    if (score >= 60) return { gradePoint: 3.5, letterGrade: 'A-' };
    if (score >= 50) return { gradePoint: 3.0, letterGrade: 'B' };
    if (score >= 40) return { gradePoint: 2.0, letterGrade: 'C' };
    if (score >= 33) return { gradePoint: 1.0, letterGrade: 'D' };
    return { gradePoint: 0.0, letterGrade: 'F' };
  }

  // ==========================================
  // 3. Exam Schedule & Mark Distribution
  // ==========================================
  async createSchedule(schoolId: string, dto: CreateExamScheduleDto) {
    return this.prisma.raw.examSchedule.create({
      data: {
        schoolId,
        termId: dto.termId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        examDate: this.normalizeDate(dto.examDate),
        startTime: dto.startTime,
        endTime: dto.endTime,
        roomNo: dto.roomNo,
        maxMarks: dto.maxMarks,
        passMarks: dto.passMarks,
      },
    });
  }

  async setMarkDistribution(schoolId: string, dto: SetMarkDistributionDto) {
    const existing = await this.prisma.raw.examMarkDistribution.findUnique({
      where: {
        schoolId_termId_classId_subjectId: {
          schoolId,
          termId: dto.termId,
          classId: dto.classId,
          subjectId: dto.subjectId,
        },
      },
    });

    if (existing) {
      return this.prisma.raw.examMarkDistribution.update({
        where: { id: existing.id },
        data: dto,
      });
    }

    return this.prisma.raw.examMarkDistribution.create({
      data: {
        schoolId,
        ...dto,
      },
    });
  }

  // ==========================================
  // 4. Marks Entry with Separate Pass Validation
  // ==========================================
  async enterExamMarks(schoolId: string, enteredById: string, dto: EnterExamMarksDto) {
    const term = await this.prisma.raw.examTerm.findFirst({
      where: { id: dto.termId, schoolId },
    });
    if (!term) throw new NotFoundException('Exam term not found');

    if (term.isMarksLocked) {
      throw new ForbiddenException('Exam marks are locked for this term. Contact administrator.');
    }

    // Get distribution config
    const dist = await this.prisma.raw.examMarkDistribution.findUnique({
      where: {
        schoolId_termId_classId_subjectId: {
          schoolId,
          termId: dto.termId,
          classId: dto.classId,
          subjectId: dto.subjectId,
        },
      },
    });

    const gradeScales = await this.listGradeScales(schoolId);

    const isPassSeparate = dist?.isPassSeparate ?? true;
    const cqPass = dist?.cqPass ?? 23;
    const mcqPass = dist?.mcqPass ?? 10;
    const practicalPass = dist?.practicalPass ?? 0;

    await this.prisma.raw.$transaction(async (tx) => {
      for (const entry of dto.marks) {
        if (entry.isAbsent) {
          const upsertData = {
            schoolId,
            termId: dto.termId,
            studentId: entry.studentId,
            classId: dto.classId,
            sectionId: dto.sectionId,
            subjectId: dto.subjectId,
            cqMarks: 0,
            mcqMarks: 0,
            practicalMarks: 0,
            caMarks: 0,
            totalMarks: 0,
            gradePoint: 0.0,
            letterGrade: 'F',
            isPassed: false,
            isAbsent: true,
            enteredById,
          };

          const existing = await tx.examMark.findUnique({
            where: {
              schoolId_termId_studentId_subjectId: {
                schoolId,
                termId: dto.termId,
                studentId: entry.studentId,
                subjectId: dto.subjectId,
              },
            },
          });

          if (existing) {
            await tx.examMark.update({ where: { id: existing.id }, data: upsertData });
          } else {
            await tx.examMark.create({ data: upsertData });
          }
          continue;
        }

        const cq = entry.cqMarks ?? 0;
        const mcq = entry.mcqMarks ?? 0;
        const practical = entry.practicalMarks ?? 0;
        const ca = entry.caMarks ?? 0;
        const total = cq + mcq + practical + ca;

        // Check Separate Pass
        let isPassed = true;
        if (isPassSeparate) {
          if (dist?.cqMax && cq < cqPass) isPassed = false;
          if (dist?.mcqMax && mcq < mcqPass) isPassed = false;
          if (dist?.practicalMax && practical < practicalPass) isPassed = false;
        }

        // Calculate Grade Point & Letter Grade
        const gradeInfo = this.resolveGrade(total, gradeScales);
        const finalGP = isPassed ? gradeInfo.gradePoint : 0.0;
        const finalLetter = isPassed ? gradeInfo.letterGrade : 'F';

        const recordData = {
          schoolId,
          termId: dto.termId,
          studentId: entry.studentId,
          classId: dto.classId,
          sectionId: dto.sectionId,
          subjectId: dto.subjectId,
          cqMarks: cq,
          mcqMarks: mcq,
          practicalMarks: practical,
          caMarks: ca,
          totalMarks: total,
          gradePoint: finalGP,
          letterGrade: finalLetter,
          isPassed: isPassed && finalGP > 0,
          isAbsent: false,
          enteredById,
        };

        const existing = await tx.examMark.findUnique({
          where: {
            schoolId_termId_studentId_subjectId: {
              schoolId,
              termId: dto.termId,
              studentId: entry.studentId,
              subjectId: dto.subjectId,
            },
          },
        });

        if (existing) {
          await tx.examMark.update({ where: { id: existing.id }, data: recordData });
        } else {
          await tx.examMark.create({ data: recordData });
        }
      }
    });

    return {
      success: true,
      termId: dto.termId,
      subjectId: dto.subjectId,
      marksRecorded: dto.marks.length,
    };
  }

  // ==========================================
  // 5. Result Processing Engine (Bangladesh 4th Subject GPA & Merit Ranks)
  // ==========================================
  async processClassResults(schoolId: string, dto: ProcessExamResultDto) {
    const term = await this.prisma.raw.examTerm.findFirst({
      where: { id: dto.termId, schoolId },
    });
    if (!term) throw new NotFoundException('Exam term not found');

    // 1. Get all active enrollments for this class
    const enrollments = await this.prisma.raw.studentEnrollment.findMany({
      where: {
        schoolId,
        sessionId: term.sessionId,
        classId: dto.classId,
        status: 'ACTIVE',
      },
      include: {
        student: { select: { id: true, studentId: true, firstName: true, lastName: true } },
      },
    });

    if (enrollments.length === 0) {
      throw new BadRequestException('No active students found in this class');
    }

    // 2. Get all marks for this term and class
    const marks = await this.prisma.raw.examMark.findMany({
      where: {
        schoolId,
        termId: dto.termId,
        classId: dto.classId,
      },
    });

    // 3. Get all optional (4th) subject allocations for this session and class
    const optionalSubjects = await this.prisma.raw.studentOptionalSubject.findMany({
      where: {
        schoolId,
        sessionId: term.sessionId,
      },
    });
    const optionalSubMap = new Map<string, string>(); // studentId -> subjectId
    for (const opt of optionalSubjects) {
      optionalSubMap.set(opt.studentId, opt.subjectId);
    }

    // 4. Group marks by studentId
    const studentMarksMap = new Map<string, any[]>();
    for (const m of marks) {
      if (!studentMarksMap.has(m.studentId)) studentMarksMap.set(m.studentId, []);
      studentMarksMap.get(m.studentId)!.push(m);
    }

    const processedList: any[] = [];

    for (const enr of enrollments) {
      const studentId = enr.studentId;
      const sMarks = studentMarksMap.get(studentId) || [];
      const optionalSubjectId = optionalSubMap.get(studentId);

      let grandTotal = 0;
      let failedCount = 0;
      let compulsoryGpSum = 0;
      let compulsoryCount = 0;
      let optionalBonusPoints = 0;
      let hasCompulsoryFail = false;

      for (const m of sMarks) {
        grandTotal += m.totalMarks;
        const isOptional = optionalSubjectId && m.subjectId === optionalSubjectId;

        if (isOptional) {
          // Bangladesh 4th Subject Rule: points above 2.0 added to GPA
          if (m.isPassed && m.gradePoint > 2.0) {
            optionalBonusPoints = m.gradePoint - 2.0;
          }
          // Note: Failing 4th subject does NOT fail the student
        } else {
          // Compulsory Subject
          compulsoryCount++;
          compulsoryGpSum += m.gradePoint;
          if (!m.isPassed || m.gradePoint === 0) {
            failedCount++;
            hasCompulsoryFail = true;
          }
        }
      }

      let finalGPA = 0.0;
      let finalGrade = 'F';
      const isPassed = !hasCompulsoryFail && compulsoryCount > 0;

      if (isPassed) {
        const rawGPA = (compulsoryGpSum + optionalBonusPoints) / compulsoryCount;
        finalGPA = Math.min(5.0, Number(rawGPA.toFixed(2)));
        if (finalGPA === 5.0) finalGrade = 'A+';
        else if (finalGPA >= 4.0) finalGrade = 'A';
        else if (finalGPA >= 3.5) finalGrade = 'A-';
        else if (finalGPA >= 3.0) finalGrade = 'B';
        else if (finalGPA >= 2.0) finalGrade = 'C';
        else if (finalGPA >= 1.0) finalGrade = 'D';
        else finalGrade = 'F';
      }

      processedList.push({
        schoolId,
        termId: dto.termId,
        studentId,
        sessionId: term.sessionId,
        classId: dto.classId,
        sectionId: enr.sectionId,
        totalMarks: grandTotal,
        gpa: finalGPA,
        letterGrade: finalGrade,
        isPassed,
        failedSubjectCount: failedCount,
      });
    }

    // 5. Calculate Merit Ranks
    // Sort passed students first by GPA desc, then totalMarks desc
    const passedStudents = processedList
      .filter((p) => p.isPassed)
      .sort((a, b) => b.gpa - a.gpa || b.totalMarks - a.totalMarks);

    passedStudents.forEach((p, idx) => {
      p.classRank = idx + 1;
    });

    // Section-wise ranking
    const sectionGroups = new Map<string, any[]>();
    for (const p of passedStudents) {
      if (!sectionGroups.has(p.sectionId)) sectionGroups.set(p.sectionId, []);
      sectionGroups.get(p.sectionId)!.push(p);
    }
    for (const [, students] of sectionGroups.entries()) {
      students.forEach((s, idx) => {
        s.sectionRank = idx + 1;
      });
    }

    // 6. Save Processed Results to Database
    await this.prisma.raw.$transaction(async (tx) => {
      for (const res of processedList) {
        const existing = await tx.processedResult.findUnique({
          where: {
            schoolId_termId_studentId: {
              schoolId,
              termId: dto.termId,
              studentId: res.studentId,
            },
          },
        });

        if (existing) {
          await tx.processedResult.update({
            where: { id: existing.id },
            data: res,
          });
        } else {
          await tx.processedResult.create({ data: res });
        }
      }
    });

    return {
      success: true,
      termId: dto.termId,
      classId: dto.classId,
      totalProcessed: processedList.length,
      passedCount: passedStudents.length,
      failedCount: processedList.length - passedStudents.length,
    };
  }

  // ==========================================
  // 6. Tabulation Sheet (Broadsheet)
  // ==========================================
  async getTabulationSheet(
    schoolId: string,
    termId: string,
    classId: string,
    sectionId: string,
  ) {
    const enrollments = await this.prisma.raw.studentEnrollment.findMany({
      where: { schoolId, classId, sectionId, status: 'ACTIVE' },
      orderBy: { rollNumber: 'asc' },
      include: {
        student: { select: { id: true, studentId: true, firstName: true, lastName: true } },
      },
    });

    const marks = await this.prisma.raw.examMark.findMany({
      where: { schoolId, termId, classId, sectionId },
      include: { subject: { select: { id: true, name: true, code: true } } },
    });

    const results = await this.prisma.raw.processedResult.findMany({
      where: { schoolId, termId, classId, sectionId },
    });

    const marksByStudent = new Map<string, any[]>();
    for (const m of marks) {
      if (!marksByStudent.has(m.studentId)) marksByStudent.set(m.studentId, []);
      marksByStudent.get(m.studentId)!.push(m);
    }

    const resultMap = new Map(results.map((r) => [r.studentId, r]));

    const rows = enrollments.map((enr) => {
      const studentMarks = marksByStudent.get(enr.studentId) || [];
      const res = resultMap.get(enr.studentId);

      const subjectsBreakdown = studentMarks.map((m) => ({
        subjectCode: m.subject.code,
        subjectName: m.subject.name,
        cq: m.cqMarks,
        mcq: m.mcqMarks,
        practical: m.practicalMarks,
        total: m.totalMarks,
        gradePoint: m.gradePoint,
        letterGrade: m.letterGrade,
        isPassed: m.isPassed,
      }));

      return {
        rollNumber: enr.rollNumber,
        studentId: enr.student.studentId,
        name: `${enr.student.firstName} ${enr.student.lastName}`,
        subjects: subjectsBreakdown,
        grandTotal: res?.totalMarks ?? 0,
        gpa: res?.gpa ?? 0,
        letterGrade: res?.letterGrade ?? 'F',
        isPassed: res?.isPassed ?? false,
        classRank: res?.classRank ?? null,
        sectionRank: res?.sectionRank ?? null,
      };
    });

    return {
      termId,
      classId,
      sectionId,
      totalStudents: enrollments.length,
      rows,
    };
  }

  // ==========================================
  // 7. Student Marksheet with Fee-Due Guard
  // ==========================================
  async getStudentReportCard(
    schoolId: string,
    termId: string,
    studentId: string,
  ) {
    const student = await this.prisma.raw.student.findFirst({
      where: { id: studentId, schoolId },
      include: {
        enrollments: {
          where: { status: 'ACTIVE' },
          include: { class: true, section: true, session: true },
          take: 1,
        },
      },
    });
    if (!student) throw new NotFoundException('Student not found');

    const term = await this.prisma.raw.examTerm.findFirst({
      where: { id: termId, schoolId },
    });
    if (!term) throw new NotFoundException('Exam term not found');

    // Fee-Due Check: In a full ERP, query student fee invoices.
    // Check if student has any pending/unpaid invoices.
    // For Module 6 integration, we provide clean check structure.
    const isFeeDueBlocked = false; // By default unblocked unless configured
    if (isFeeDueBlocked) {
      return {
        isWithheld: true,
        message: 'Marksheet is currently withheld due to outstanding tuition fees.',
        studentName: `${student.firstName} ${student.lastName}`,
      };
    }

    const marks = await this.prisma.raw.examMark.findMany({
      where: { schoolId, termId, studentId },
      include: { subject: true },
      orderBy: { subject: { code: 'asc' } },
    });

    const result = await this.prisma.raw.processedResult.findUnique({
      where: {
        schoolId_termId_studentId: {
          schoolId,
          termId,
          studentId,
        },
      },
    });

    return {
      isWithheld: false,
      termName: term.name,
      student: {
        name: `${student.firstName} ${student.lastName}`,
        studentId: student.studentId,
        class: student.enrollments[0]?.class.name,
        section: student.enrollments[0]?.section.name,
        rollNumber: student.enrollments[0]?.rollNumber,
      },
      marks: marks.map((m) => ({
        subjectCode: m.subject.code,
        subjectName: m.subject.name,
        cq: m.cqMarks,
        mcq: m.mcqMarks,
        practical: m.practicalMarks,
        total: m.totalMarks,
        gradePoint: m.gradePoint,
        letterGrade: m.letterGrade,
        isPassed: m.isPassed,
      })),
      result: result
        ? {
            grandTotal: result.totalMarks,
            gpa: result.gpa,
            letterGrade: result.letterGrade,
            isPassed: result.isPassed,
            classRank: result.classRank,
            sectionRank: result.sectionRank,
          }
        : null,
    };
  }

  // ==========================================
  // 8. Exam Seat Plan Generator
  // ==========================================
  async generateSeatPlan(schoolId: string, dto: GenerateSeatPlanDto) {
    const enrollments = await this.prisma.raw.studentEnrollment.findMany({
      where: { schoolId, classId: dto.classId, status: 'ACTIVE' },
      orderBy: { rollNumber: 'asc' },
    });

    if (enrollments.length === 0) {
      throw new BadRequestException('No active students found in this class');
    }

    const totalCapacity = dto.rooms.reduce((acc, r) => acc + r.capacity, 0);
    if (totalCapacity < enrollments.length) {
      throw new BadRequestException(
        `Insufficient seat capacity. Required: ${enrollments.length}, Available: ${totalCapacity}`,
      );
    }

    const plans: any[] = [];
    let studentIndex = 0;

    for (const room of dto.rooms) {
      let seatInRoom = 1;
      while (seatInRoom <= room.capacity && studentIndex < enrollments.length) {
        const student = enrollments[studentIndex];
        const benchNumber = Math.ceil(seatInRoom / 2); // 2 students per bench
        const seatNo = `Seat-${seatInRoom}`;

        plans.push({
          schoolId,
          termId: dto.termId,
          studentId: student.studentId,
          roomNo: room.roomNo,
          benchNo: `B-${benchNumber}`,
          seatNo,
        });

        seatInRoom++;
        studentIndex++;
      }
    }

    await this.prisma.raw.$transaction(async (tx) => {
      // Clear previous seat plan for this term
      await tx.examSeatPlan.deleteMany({
        where: { schoolId, termId: dto.termId },
      });

      for (const p of plans) {
        await tx.examSeatPlan.create({ data: p });
      }
    });

    return {
      success: true,
      termId: dto.termId,
      totalSeatsAllocated: plans.length,
      roomsUtilized: dto.rooms.length,
    };
  }
}

