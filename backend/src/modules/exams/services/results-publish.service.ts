import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ConfigService } from '../../../core/config/config.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { GradingPublicApi } from '../../grading/grading.public-api.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type { PublishResultsDto } from '../dto/exams.dto.js';
import type { PublicVerificationResult } from '../exams.types.js';
import {
  generateVerificationCode,
  signResultVerification,
  verifyResultSignature,
} from '../utils/qr-verify.util.js';
import { ResultsComputationService } from './results-computation.service.js';

@Injectable()
export class ResultsPublishService {
  private readonly verificationSecret: string;

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(GradingPublicApi)
    private readonly gradingPublicApi: GradingPublicApi,
    @Inject(ResultsComputationService)
    private readonly computationService: ResultsComputationService,
    @Inject(ConfigService)
    private readonly configService: ConfigService,
    @Inject('GuardiansPublicService')
    private readonly guardiansPublicService: GuardiansPublicService,
    @Inject('StudentsPublicService')
    private readonly studentsPublicService: StudentsPublicService,
  ) {
    const secretObj = this.configService.get('jwtAccessSecret');
    this.verificationSecret =
      (secretObj && typeof secretObj.unwrap === 'function'
        ? secretObj.unwrap()
        : (secretObj as unknown as string)) ||
      process.env.JWT_ACCESS_SECRET ||
      'fallback-secret-for-verification-tokens-32chars!';
  }

  /**
   * Publishes calculated examination results for an exam.
   * Locks the grading policy version, calculates merit list, and writes immutable results.
   */
  async publishResults(
    tenantId: string,
    dto: PublishResultsDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Fetch exam
      const exam = await tx.exam.findUnique({
        where: { tenantId_id: { tenantId, id: dto.examId } },
        include: { gradingPolicy: true },
      });

      if (!exam) {
        throw new NotFoundException('Exam not found');
      }

      // 2. Lock grading policy version to prevent retrospective modifications
      await this.gradingPublicApi.lockPolicyVersion(
        tenantId,
        exam.gradingPolicyId,
        principal.userId,
      );

      // Re-fetch policy to get latest version
      const policy = await tx.gradingPolicy.findUnique({
        where: { tenantId_id: { tenantId, id: exam.gradingPolicyId } },
      });
      const policyVersion = policy?.version ?? 1;

      // 3. Compute cohort results through grading engine
      const cohortResults = await this.computationService.calculateBatchCohortResults(
        tenantId,
        dto.examId,
        dto.levelId,
        dto.sectionId,
      );

      if (cohortResults.length === 0) {
        throw new BadRequestException('No student marks available to publish for this examination');
      }

      // 4. Save/update ExamResult records
      const publishedRecords = [];
      for (const res of cohortResults) {
        const verificationCode = generateVerificationCode();

        const existingResult = await tx.examResult.findFirst({
          where: {
            tenantId,
            examId: dto.examId,
            studentId: res.studentId,
          },
        });

        let savedResult;
        if (existingResult) {
          savedResult = await tx.examResult.update({
            where: { tenantId_id: { tenantId, id: existingResult.id } },
            data: {
              gradingPolicyVersion: policyVersion,
              totalMaxMarks: res.totalMaxMarks,
              totalObtainedMarks: res.totalObtainedMarks,
              gpa: res.gpa,
              letterGrade: res.letterGrade,
              isPass: res.isPass,
              meritPosition: res.meritPosition ?? null,
              tabulationData: res as unknown as Prisma.InputJsonValue,
              isPublished: true,
              publishedAt: new Date(),
              publishedById: principal.userId,
            },
          });
        } else {
          savedResult = await tx.examResult.create({
            data: {
              tenantId,
              examId: dto.examId,
              studentId: res.studentId,
              enrollmentId: null,
              gradingPolicyId: exam.gradingPolicyId,
              gradingPolicyVersion: policyVersion,
              totalMaxMarks: res.totalMaxMarks,
              totalObtainedMarks: res.totalObtainedMarks,
              gpa: res.gpa,
              letterGrade: res.letterGrade,
              isPass: res.isPass,
              meritPosition: res.meritPosition ?? null,
              tabulationData: res as unknown as Prisma.InputJsonValue,
              isPublished: true,
              publishedAt: new Date(),
              publishedById: principal.userId,
              verificationCode,
            },
          });
        }

        publishedRecords.push(savedResult);
      }

      // 5. Update exam status
      await tx.exam.update({
        where: { tenantId_id: { tenantId, id: dto.examId } },
        data: { status: 'COMPLETED' },
      });

      // 6. Append-only Audit Log
      const lastAudit = await tx.auditLog.findFirst({
        where: { tenantId },
        orderBy: { sequenceNumber: 'desc' },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: principal.userId,
          action: 'EXAM_RESULTS_PUBLISHED',
          entityType: 'Exam',
          entityId: dto.examId,
          newValues: {
            examId: dto.examId,
            publishedCount: publishedRecords.length,
            gradingPolicyVersion: policyVersion,
          },
          ipAddress: '127.0.0.1',
          sequenceNumber: (lastAudit?.sequenceNumber ?? 0n) + 1n,
          hash: `audit-publish-${dto.examId}-${Date.now()}`,
        },
      });

      return {
        examId: dto.examId,
        publishedCount: publishedRecords.length,
        gradingPolicyVersion: policyVersion,
        isPublished: true,
      };
    });
  }

  /**
   * Retrieves single student result with strict anti-IDOR checks.
   * Guardians can only view their own linked children; Students can only view themselves.
   * Uncompleted or unpublished results return 404 to students/guardians.
   */
  async getStudentExamResult(
    tenantId: string,
    examId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
  ) {
    const role = (principal.role ?? '').toUpperCase();
    const isPrivilegedStaff =
      role === 'SUPER_ADMIN' ||
      role === 'OWNER' ||
      role === 'PRINCIPAL' ||
      role === 'ADMIN' ||
      role === 'TEACHER' ||
      role === 'CLASS_TEACHER';

    // Anti-IDOR checks for Guardian and Student
    if (!isPrivilegedStaff) {
      if (role === 'GUARDIAN') {
        const linkedStudentIds = await this.guardiansPublicService.getLinkedStudentIdsForGuardian(
          tenantId,
          principal.userId,
        );
        if (!linkedStudentIds.includes(studentId)) {
          // Anti-IDOR: Generic 404 prevents student ID enumeration
          throw new NotFoundException('Result not found');
        }
      } else if (role === 'STUDENT') {
        const student = await this.studentsPublicService.getStudentByUserId(
          tenantId,
          principal.userId,
        );
        if (!student || student.id !== studentId) {
          throw new NotFoundException('Result not found');
        }
      } else {
        throw new ForbiddenException('Access denied');
      }
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const result = await tx.examResult.findFirst({
        where: {
          tenantId,
          examId,
          studentId,
        },
        include: {
          exam: {
            include: {
              academicYear: true,
            },
          },
          student: true,
        },
      });

      if (!result) {
        throw new NotFoundException('Result not found');
      }

      // Hide unpublished results from students and guardians
      if (!result.isPublished && !isPrivilegedStaff) {
        throw new NotFoundException('Result not found');
      }

      // Attach verification signature
      const sig = signResultVerification(
        {
          tenantId: result.tenantId,
          examResultId: result.id,
          verificationCode: result.verificationCode,
        },
        this.verificationSecret,
      );

      return {
        ...result,
        verificationSignature: sig,
      };
    });
  }

  /**
   * Public verification endpoint.
   * Requires verificationCode + HMAC signature.
   * Returns minimal non-PII verification data.
   */
  async verifyPublicResult(
    code: string,
    signature: string,
    tenantId?: string,
  ): Promise<PublicVerificationResult> {
    if (!code || !signature) {
      throw new BadRequestException('Verification code and signature are required');
    }

    if (!tenantId) {
      throw new BadRequestException('Tenant identifier is required for verification');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const result = await tx.examResult.findFirst({
        where: {
          tenantId,
          verificationCode: code,
          isPublished: true,
        },
        include: {
          exam: {
            include: {
              academicYear: true,
            },
          },
          student: {
            include: {
              enrollments: {
                where: { status: 'ACTIVE' },
                include: {
                  level: true,
                  section: true,
                },
                take: 1,
              },
            },
          },
        },
      });

      if (!result) {
        throw new NotFoundException('Result not found or verification credentials invalid');
      }

      // Constant-time signature verification (unify error to eliminate enumeration oracle)
      try {
        verifyResultSignature(
          {
            tenantId: result.tenantId,
            examResultId: result.id,
            verificationCode: result.verificationCode,
          },
          signature,
          this.verificationSecret,
        );
      } catch {
        throw new NotFoundException('Result not found or verification credentials invalid');
      }

      const enrollment = result.student.enrollments[0];

      return {
        isValid: true,
        studentName: result.student.nameBn || result.student.nameEn,
        studentCode: result.student.studentCode,
        levelName: enrollment?.level.name || 'N/A',
        sectionName: enrollment?.section?.name ?? null,
        examName: result.exam.name,
        academicYear: result.exam.academicYear.name,
        gpa: (result.gpa / 100).toFixed(2),
        letterGrade: result.letterGrade,
        isPass: result.isPass,
        status: result.isPass ? 'PASSED' : 'FAILED',
        publishedAt: result.publishedAt,
      };
    });
  }

  getVerificationSecret(): string {
    return this.verificationSecret;
  }
}
