import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '../../../core/config/config.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { PdfService } from '../../../core/pdf/pdf.service.js';
import { getPlatformPublicOrigin } from '../../../core/tenancy/tenant-resolver.service.js';
import type { PdfReportCardData, PdfSubjectResult } from '../../../core/pdf/pdf.types.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import { signResultVerification } from '../utils/qr-verify.util.js';
import { ResultsPublishService } from './results-publish.service.js';

@Injectable()
export class ReportCardPdfService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(PdfService)
    private readonly pdfService: PdfService,
    @Inject(ResultsPublishService)
    private readonly publishService: ResultsPublishService,
    @Inject(ConfigService)
    private readonly configService: ConfigService,
    @Inject('GuardiansPublicService')
    private readonly guardiansPublicService: GuardiansPublicService,
    @Inject('StudentsPublicService')
    private readonly studentsPublicService: StudentsPublicService,
  ) {}

  /**
   * Generates a branded bilingual (Bangla) Report Card PDF with QR verification code.
   */
  async generateReportCardPdf(
    tenantId: string,
    examId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<Buffer> {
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
      // 1. Fetch Exam Result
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
        throw new NotFoundException('Result not found');
      }

      if (!result.isPublished && !isPrivilegedStaff) {
        throw new NotFoundException('Result not found');
      }

      // 2. Fetch Tenant Branding / Header info
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        include: { branding: true },
      });

      if (!tenant) {
        throw new NotFoundException('Tenant not found');
      }

      // 3. Fetch Subject Marks
      const marks = await tx.examMark.findMany({
        where: {
          tenantId,
          examId,
          studentId,
        },
        include: {
          subject: true,
        },
        orderBy: { subject: { code: 'asc' } },
      });

      const subjectResults: PdfSubjectResult[] = marks.map((m) => ({
        subjectName: m.subject.nameBn || m.subject.name,
        totalMarks: m.totalMax / 100,
        obtainedMarks: m.totalObtained / 100,
        gradePoint: m.gradePoint / 100,
        letterGrade: m.letterGrade,
        isFail: !m.isPass,
      }));

      // 4. Generate signed verification URL for QR
      const secret = this.publishService.getVerificationSecret();
      const sig = signResultVerification(
        {
          tenantId,
          examResultId: result.id,
          verificationCode: result.verificationCode,
        },
        secret,
      );

      const frontendOrigin = getPlatformPublicOrigin(
        this.configService.get('platformFrontendOrigin') || undefined,
      );

      const verificationUrl = `${frontendOrigin}/verify/result?code=${result.verificationCode}&sig=${sig}&tenantId=${tenantId}`;

      const enrollment = result.student.enrollments[0];

      // 5. Construct PdfReportCardData
      const pdfData: PdfReportCardData = {
        tenant: {
          nameBn: tenant.nameBn || tenant.name,
          nameEn: tenant.nameEn || tenant.name,
          address: tenant.branding?.address ?? 'ঢাকা, বাংলাদেশ',
          phone: tenant.branding?.phone ?? undefined,
          email: tenant.branding?.email ?? undefined,
        },
        student: {
          id: result.student.studentCode,
          name: result.student.nameBn || result.student.nameEn,
          rollNo: result.student.currentRollNumber || enrollment?.rollNumber || 'N/A',
          levelName: enrollment?.level.nameBn || enrollment?.level.name || 'N/A',
          sectionName: enrollment?.section?.name ?? null,
          sessionYear: result.exam.academicYear.name,
        },
        results: subjectResults,
        overallGpa: result.gpa / 100,
        meritPosition: result.meritPosition ?? null,
        status: result.isPass ? 'PASSED' : 'FAILED',
        verificationUrl,
        issueDate: result.publishedAt ?? new Date(),
        locale: 'bn',
      };

      return this.pdfService.generateReportCardPdf(pdfData);
    });
  }
}
