import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import crypto, { randomBytes } from 'crypto';
import { Prisma } from '@prisma/client';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import { PdfService } from '../../../core/pdf/pdf.service.js';
import { getPlatformPublicOrigin } from '../../../core/tenancy/tenant-resolver.service.js';
import { SemesterResultsService } from './semester-results.service.js';
import type { IssueTranscriptDto } from '../dto/transcript.dto.js';
import type { PdfReportCardData } from '../../../core/pdf/pdf.types.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';

@Injectable()
export class TranscriptPdfService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(PdfService)
    private readonly pdfService: PdfService,
    @Inject(SemesterResultsService)
    private readonly resultsService: SemesterResultsService,
    @Optional()
    @Inject('StudentsPublicService')
    private readonly studentsService?: StudentsPublicService,
  ) {}

  /**
   * Issues an academic transcript with a gap-free sequential number and unguessable QR verification token.
   */
  async issueTranscript(tenantId: string, dto: IssueTranscriptDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      // 1. Verify student graduation eligibility
      const gradCheck = await this.resultsService.checkGraduationRequirements(
        tenantId,
        dto.studentId,
        dto.curriculumId,
      );

      if (!gradCheck.isEligible) {
        throw new BadRequestException(
          `Student cannot be issued a transcript: ${gradCheck.reasons.join('; ')}`,
        );
      }

      // 2. Generate atomic, gap-free sequential transcript number for current year
      const year = new Date().getFullYear();
      let lastNumber = 1;

      // Upsert sequence counter atomically
      const rawRows = await tx.$queryRaw<Array<{ last_number: number }>>(
        Prisma.sql`
          INSERT INTO "transcript_sequences" ("tenant_id", "year", "last_number")
          VALUES (${tenantId}::uuid, ${year}, 1)
          ON CONFLICT ("tenant_id", "year")
          DO UPDATE SET "last_number" = "transcript_sequences"."last_number" + 1
          RETURNING "last_number"
        `,
      );

      if (rawRows && rawRows.length > 0 && rawRows[0]?.last_number !== undefined) {
        lastNumber = Number(rawRows[0].last_number);
      }

      const seqStr = String(lastNumber).padStart(6, '0');
      const transcriptNumber = `TR-${year}-${seqStr}`;

      // 3. Cryptographically unguessable verification token
      const verificationToken = randomBytes(32).toString('hex');

      // 4. Create AcademicTranscript record
      const transcript = await tx.academicTranscript.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          curriculumId: dto.curriculumId,
          transcriptNumber,
          verificationToken,
          issuedById: actorId,
          totalCreditsEarned: gradCheck.totalCreditsEarned,
          finalCgpa: gradCheck.finalCgpa,
          academicStanding: 'GRADUATED',
          language: dto.language ?? 'en',
          isValid: true,
        },
      });

      return transcript;
    });
  }

  /**
   * Generates a verifiable bilingual PDF for an issued transcript.
   */
  async generateTranscriptPdf(tenantId: string, transcriptId: string) {
    const transcript = await this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.academicTranscript.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: transcriptId,
          },
        },
        include: {
          curriculum: {
            include: {
              program: {
                include: { department: true },
              },
            },
          },
        },
      });
    });

    if (!transcript) {
      throw new NotFoundException(`Transcript with ID ${transcriptId} not found`);
    }

    const verificationUrl = `${getPlatformPublicOrigin()}/verify/transcript?token=${transcript.verificationToken}`;

    const reportCardData: PdfReportCardData = {
      tenant: {
        nameEn: transcript.curriculum.program.department.name,
        nameBn:
          transcript.curriculum.program.department.nameBn ||
          transcript.curriculum.program.department.name,
        address: 'Academic Affairs & Records Section',
      },
      student: {
        id: transcript.studentId,
        name: `Student (${transcript.studentId})`,
        rollNo: transcript.transcriptNumber,
        levelName: transcript.curriculum.program.nameEn,
        sessionYear: String(transcript.curriculum.regulationYear),
      },
      results: [
        {
          subjectName: 'Cumulative Graduation Assessment',
          totalMarks: 100,
          obtainedMarks: Math.round(Number(transcript.finalCgpa) * 25),
          gradePoint: Number(transcript.finalCgpa),
          letterGrade: Number(transcript.finalCgpa) >= 3.75 ? 'A+' : 'A',
        },
      ],
      overallGpa: Number(transcript.finalCgpa),
      status: 'PASSED',
      verificationUrl,
      issueDate: transcript.issuedAt,
      locale: transcript.language === 'bn' ? 'bn' : 'en',
    };

    return this.pdfService.generateReportCardPdf(reportCardData);
  }

  /**
   * Generates a semester grade sheet PDF with ownership authorization and cryptographically signed QR verification.
   */
  async generateGradeSheetPdf(
    tenantId: string,
    studentId: string,
    termCode: string,
    principal?: AuthenticatedPrincipal,
  ) {
    if (principal) {
      const role = (principal.role ?? '').toUpperCase();
      if (role === 'STUDENT') {
        if (this.studentsService) {
          const studentProfile = await this.studentsService.getStudentByUserId(
            tenantId,
            principal.userId,
          );
          if (!studentProfile || studentProfile.id !== studentId) {
            throw new ForbiddenException(
              'Access Denied: You are not authorized to download this grade sheet',
            );
          }
        } else if (principal.userId !== studentId) {
          throw new ForbiddenException(
            'Access Denied: You are not authorized to download this grade sheet',
          );
        }
      } else if (role === 'GUARDIAN') {
        if (this.studentsService) {
          const linkedGuardians = await this.studentsService.getLinkedGuardianIdsForStudent(
            tenantId,
            studentId,
          );
          if (!linkedGuardians.includes(principal.userId)) {
            throw new ForbiddenException(
              'Access Denied: You are not authorized to download this grade sheet',
            );
          }
        }
      } else {
        const staffRoles = new Set([
          'SUPER_ADMIN',
          'OWNER',
          'PRINCIPAL',
          'ADMIN',
          'TEACHER',
          'DEAN',
          'HEAD_OF_DEPARTMENT',
        ]);
        if (!staffRoles.has(role)) {
          throw new ForbiddenException(
            'Access Denied: Insufficient permissions to download grade sheet',
          );
        }
      }
    }

    const semesterResult = await this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.studentSemesterResult.findUnique({
        where: {
          tenantId_studentId_termCode: {
            tenantId,
            studentId,
            termCode: termCode.trim().toUpperCase(),
          },
        },
        include: {
          curriculum: {
            include: { program: true },
          },
          courseGrades: {
            include: { curriculumCourse: true },
            orderBy: { curriculumCourse: { courseCode: 'asc' } },
          },
        },
      });
    });

    if (!semesterResult) {
      throw new NotFoundException(
        `Semester result not found for student ${studentId} in term ${termCode}`,
      );
    }

    const hmacSig = crypto
      .createHmac('sha256', process.env.JWT_SECRET || 'gradesheet-signing-secret')
      .update(`${tenantId}:${studentId}:${termCode.trim().toUpperCase()}`)
      .digest('hex')
      .substring(0, 32);

    const verificationUrl = `${getPlatformPublicOrigin()}/verify/gradesheet?studentId=${studentId}&termCode=${termCode}&sig=${hmacSig}`;

    const reportCardData: PdfReportCardData = {
      tenant: {
        nameEn: semesterResult.curriculum.program.nameEn,
        nameBn: semesterResult.curriculum.program.nameBn,
        address: 'Office of the Controller of Examinations',
      },
      student: {
        id: studentId,
        name: `Student (${studentId})`,
        rollNo: studentId,
        levelName: semesterResult.curriculum.program.nameEn,
        sessionYear: termCode,
      },
      results: semesterResult.courseGrades.map((g) => ({
        subjectName: `${g.curriculumCourse.courseCode} - ${g.curriculumCourse.courseTitleEn}`,
        totalMarks: 100,
        obtainedMarks: Number(g.totalMarks),
        gradePoint: Number(g.gradePoint),
        letterGrade: g.letterGrade,
        isFail: g.isComponentFailed,
      })),
      overallGpa: Number(semesterResult.sgpa),
      status: Number(semesterResult.sgpa) >= 2.0 ? 'PASSED' : 'FAILED',
      verificationUrl,
      issueDate: semesterResult.updatedAt,
      locale: 'en',
    };

    return this.pdfService.generateReportCardPdf(reportCardData);
  }

  /**
   * Verifies transcript authenticity using its unguessable verification token.
   */
  async verifyTranscript(tenantId: string, token: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const transcript = await tx.academicTranscript.findUnique({
        where: {
          tenantId_verificationToken: {
            tenantId,
            verificationToken: token,
          },
        },
        include: {
          curriculum: {
            include: {
              program: {
                include: { department: true },
              },
            },
          },
        },
      });

      if (!transcript) {
        throw new NotFoundException('Invalid or unknown transcript verification token');
      }

      return {
        isValid: transcript.isValid,
        transcriptNumber: transcript.transcriptNumber,
        studentId: transcript.studentId,
        programName: transcript.curriculum.program.nameEn,
        departmentName: transcript.curriculum.program.department.name,
        totalCreditsEarned: transcript.totalCreditsEarned,
        finalCgpa: transcript.finalCgpa,
        issuedAt: transcript.issuedAt,
      };
    });
  }
}
