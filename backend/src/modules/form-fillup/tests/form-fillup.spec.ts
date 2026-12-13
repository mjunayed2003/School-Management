import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FormFillupService } from '../services/form-fillup.service.js';
import { AdmitCardService } from '../services/admit-card.service.js';
import { AdmitCardPdfService } from '../services/admit-card-pdf.service.js';
import { BoardRegistrationService } from '../services/board-registration.service.js';
import {
  BoardExportService,
  sanitizeForFormulaInjection,
} from '../services/board-export.service.js';
import { SubjectCombinationsService } from '../services/subject-combinations.service.js';
import { ReviewFormFillupDto } from '../dto/form-fillup.dto.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

describe('Exam Form Fill-Up & Subject Combination Security Test Suite', () => {
  const tenantA = '11111111-1111-4111-a111-111111111111';
  const tenantB = '22222222-2222-4222-b222-222222222222';

  const studentA = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
  const studentB = 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
  const guardianA = 'gggggggg-gggg-4ggg-gggg-gggggggggggg';
  const staffAdmin = 'dddddddd-dddd-4ddd-dddd-dddddddddddd';
  const windowId = 'wwwwwwww-wwww-4www-wwww-wwwwwwwwwwww';
  const combinationId = 'cccccccc-cccc-4ccc-cccc-cccccccccccc';

  let mockDb: any;
  let mockTenantDb: any;
  let mockAttendanceService: any;
  let mockFinanceApi: any;
  let mockStudentsService: any;
  let mockExamsApi: any;
  let mockAdmitCardPdfService: any;

  let formFillupService: FormFillupService;
  let admitCardService: AdmitCardService;
  let boardExportService: BoardExportService;
  let combinationsService: SubjectCombinationsService;

  beforeEach(() => {
    // In-memory mock tables
    mockDb = {
      subjectCombination: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      studentSubjectChoice: {
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      boardRegistration: {
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      formFillupWindow: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      examFormFillup: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      admitCard: {
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      admitCardReissueLog: {
        create: vi.fn(),
      },
      formFillupExportLog: {
        create: vi.fn(),
      },
      auditLog: {
        create: vi.fn(),
      },
      $queryRaw: vi.fn(),
    };

    mockTenantDb = {
      run: vi.fn(async (tId: string, callback: any) => {
        return callback(mockDb);
      }),
    };

    mockAttendanceService = {
      getStudentAttendanceSummary: vi.fn(),
    };

    mockFinanceApi = {
      getStudentBalance: vi.fn(),
    };

    mockStudentsService = {
      getStudentById: vi.fn(),
      getLinkedGuardianIdsForStudent: vi.fn(),
    };

    mockExamsApi = {
      listStudentExamResults: vi.fn(),
    };

    mockAdmitCardPdfService = {
      generateAdmitCardPdf: vi.fn(),
    };

    formFillupService = new FormFillupService(
      mockTenantDb,
      mockAttendanceService,
      mockFinanceApi,
      mockStudentsService,
      mockExamsApi,
    );

    admitCardService = new AdmitCardService(
      mockTenantDb,
      mockAdmitCardPdfService,
      mockStudentsService,
    );

    boardExportService = new BoardExportService(mockTenantDb);
    combinationsService = new SubjectCombinationsService(mockTenantDb);
  });

  // ==========================================================================
  // 1. Eligibility Checks: Ineligible Student Blocked (Attendance & Dues)
  // ==========================================================================

  describe('Eligibility Checks & Enforcement', () => {
    it('blocks form fill-up submission if student attendance percentage is below threshold', async () => {
      // Window requires 75% attendance
      mockDb.formFillupWindow.findFirst.mockResolvedValue({
        id: windowId,
        tenantId: tenantA,
        title: 'HSC 2026',
        isPublished: true,
        startDate: new Date(Date.now() - 86400000),
        endDate: new Date(Date.now() + 86400000),
        regularFeePoisha: 250000n,
        minAttendancePercentage: 75.0,
        requireDuesCleared: false,
        requirePriorPassed: false,
      });

      // Student has only 65% attendance
      mockAttendanceService.getStudentAttendanceSummary.mockResolvedValue({
        studentId: studentA,
        attendancePercentage: 65.0,
      });

      const principal: AuthenticatedPrincipal = {
        userId: studentA,
        tenantId: tenantA,
        role: 'STUDENT',
      };

      await expect(
        formFillupService.submitFormFillup(tenantA, { studentId: studentA, windowId }, principal),
      ).rejects.toThrow(BadRequestException);
      await expect(
        formFillupService.submitFormFillup(tenantA, { studentId: studentA, windowId }, principal),
      ).rejects.toThrow(/Attendance percentage \(65%\) is below the minimum required/);
    });

    it('blocks form fill-up submission if student has outstanding financial dues', async () => {
      mockDb.formFillupWindow.findFirst.mockResolvedValue({
        id: windowId,
        tenantId: tenantA,
        title: 'HSC 2026',
        isPublished: true,
        startDate: new Date(Date.now() - 86400000),
        endDate: new Date(Date.now() + 86400000),
        regularFeePoisha: 250000n,
        minAttendancePercentage: 70.0,
        requireDuesCleared: true,
        requirePriorPassed: false,
      });

      // Attendance is 90% (satisfied)
      mockAttendanceService.getStudentAttendanceSummary.mockResolvedValue({
        studentId: studentA,
        attendancePercentage: 90.0,
      });

      // Dues exist: 15,000 poisha (150 Tk)
      mockFinanceApi.getStudentBalance.mockResolvedValue({
        studentId: studentA,
        currentBalancePoisha: 15000n,
      });

      const principal: AuthenticatedPrincipal = {
        userId: studentA,
        tenantId: tenantA,
        role: 'STUDENT',
      };

      await expect(
        formFillupService.submitFormFillup(tenantA, { studentId: studentA, windowId }, principal),
      ).rejects.toThrow(BadRequestException);
      await expect(
        formFillupService.submitFormFillup(tenantA, { studentId: studentA, windowId }, principal),
      ).rejects.toThrow(/outstanding balance/);
    });
  });

  // ==========================================================================
  // 2. Deadline Windows & Late Fee Rules
  // ==========================================================================

  describe('Deadline Windows & Late Fee Calculation', () => {
    it('applies regular fee with lateFeeApplied: false when submitted within regular window', async () => {
      mockDb.formFillupWindow.findFirst.mockResolvedValue({
        id: windowId,
        tenantId: tenantA,
        title: 'HSC 2026',
        isPublished: true,
        startDate: new Date(Date.now() - 86400000), // Started yesterday
        endDate: new Date(Date.now() + 86400000), // Ends tomorrow
        lateFeeDeadline: new Date(Date.now() + 172800000),
        regularFeePoisha: 200000n,
        lateFeePoisha: 50000n,
        minAttendancePercentage: 70.0,
        requireDuesCleared: false,
        requirePriorPassed: false,
      });

      mockAttendanceService.getStudentAttendanceSummary.mockResolvedValue({
        studentId: studentA,
        attendancePercentage: 85.0,
      });

      mockDb.examFormFillup.findFirst.mockResolvedValue(null);
      mockDb.examFormFillup.create.mockImplementation(async ({ data }: any) => ({
        id: 'ff-1',
        ...data,
      }));

      const principal: AuthenticatedPrincipal = {
        userId: studentA,
        tenantId: tenantA,
        role: 'STUDENT',
      };

      const result = await formFillupService.submitFormFillup(
        tenantA,
        { studentId: studentA, windowId },
        principal,
      );

      expect(result.feeAmountPoisha).toBe(200000n);
      expect(result.lateFeeApplied).toBe(false);
      expect(result.status).toBe('SUBMITTED');
    });

    it('applies late fee when submitted after regular deadline but before late fee deadline', async () => {
      mockDb.formFillupWindow.findFirst.mockResolvedValue({
        id: windowId,
        tenantId: tenantA,
        title: 'HSC 2026',
        isPublished: true,
        startDate: new Date(Date.now() - 172800000), // Started 2 days ago
        endDate: new Date(Date.now() - 3600000), // Regular deadline ended 1 hour ago
        lateFeeDeadline: new Date(Date.now() + 86400000), // Late deadline ends tomorrow
        regularFeePoisha: 200000n,
        lateFeePoisha: 50000n,
        minAttendancePercentage: 70.0,
        requireDuesCleared: false,
        requirePriorPassed: false,
      });

      mockAttendanceService.getStudentAttendanceSummary.mockResolvedValue({
        studentId: studentA,
        attendancePercentage: 85.0,
      });

      mockDb.examFormFillup.findFirst.mockResolvedValue(null);
      mockDb.examFormFillup.create.mockImplementation(async ({ data }: any) => ({
        id: 'ff-2',
        ...data,
      }));

      const principal: AuthenticatedPrincipal = {
        userId: studentA,
        tenantId: tenantA,
        role: 'STUDENT',
      };

      const result = await formFillupService.submitFormFillup(
        tenantA,
        { studentId: studentA, windowId },
        principal,
      );

      expect(result.feeAmountPoisha).toBe(250000n); // 200000 + 50000
      expect(result.lateFeeApplied).toBe(true);
    });

    it('rejects submission completely if submitted after the late fee deadline', async () => {
      mockDb.formFillupWindow.findFirst.mockResolvedValue({
        id: windowId,
        tenantId: tenantA,
        title: 'HSC 2026',
        isPublished: true,
        startDate: new Date(Date.now() - 172800000),
        endDate: new Date(Date.now() - 86400000),
        lateFeeDeadline: new Date(Date.now() - 3600000), // Late fee deadline expired 1 hr ago
        regularFeePoisha: 200000n,
        lateFeePoisha: 50000n,
        minAttendancePercentage: 70.0,
        requireDuesCleared: false,
        requirePriorPassed: false,
      });

      const principal: AuthenticatedPrincipal = {
        userId: studentA,
        tenantId: tenantA,
        role: 'STUDENT',
      };

      await expect(
        formFillupService.submitFormFillup(tenantA, { studentId: studentA, windowId }, principal),
      ).rejects.toThrow(BadRequestException);
      await expect(
        formFillupService.submitFormFillup(tenantA, { studentId: studentA, windowId }, principal),
      ).rejects.toThrow(/deadline has passed/);
    });
  });

  // ==========================================================================
  // 3. Admit Card Issuance: Only After Fee Paid
  // ==========================================================================

  describe('Admit Card Issuance & Payment Prerequisites', () => {
    it('blocks admit card issuance if exam form fill-up fee is UNPAID', async () => {
      mockDb.examFormFillup.findFirst.mockResolvedValue({
        id: 'form-123',
        tenantId: tenantA,
        studentId: studentA,
        feeAmountPoisha: 200000n,
        paymentStatus: 'UNPAID',
        status: 'APPROVED',
      });

      const staffPrincipal: AuthenticatedPrincipal = {
        userId: staffAdmin,
        tenantId: tenantA,
        role: 'STAFF',
      };

      await expect(
        admitCardService.issueAdmitCard(tenantA, { formFillupId: 'form-123' }, staffPrincipal),
      ).rejects.toThrow(BadRequestException);
      await expect(
        admitCardService.issueAdmitCard(tenantA, { formFillupId: 'form-123' }, staffPrincipal),
      ).rejects.toThrow(/Cannot issue admit card: exam form fill-up fee is unpaid/);
    });

    it('successfully issues admit card once form is PAID, assigning sequential number and token', async () => {
      mockDb.examFormFillup.findFirst.mockResolvedValue({
        id: 'form-123',
        tenantId: tenantA,
        studentId: studentA,
        feeAmountPoisha: 200000n,
        paymentStatus: 'PAID',
        status: 'PAID',
      });
      mockDb.admitCard.findFirst.mockResolvedValue(null);

      // Sequence generation returns lastNumber = 5
      mockDb.$queryRaw.mockResolvedValue([{ last_number: 5 }]);

      mockDb.admitCard.create.mockImplementation(async ({ data }: any) => ({
        id: 'card-1',
        ...data,
      }));
      mockDb.examFormFillup.update.mockResolvedValue({ id: 'form-123', status: 'ADMIT_ISSUED' });

      const staffPrincipal: AuthenticatedPrincipal = {
        userId: staffAdmin,
        tenantId: tenantA,
        role: 'STAFF',
      };

      const card = await admitCardService.issueAdmitCard(
        tenantA,
        { formFillupId: 'form-123', centerName: 'Dhaka Center', centerCode: 'DHK-01' },
        staffPrincipal,
      );

      expect(card.admitCardNumber).toMatch(/^ADM-\d{4}-000005$/);
      expect(card.verificationToken).toBeDefined();
      expect(card.verificationToken.length).toBe(64); // 32 random bytes hex
      expect(card.qrPayload).toContain(card.verificationToken);
    });
  });

  // ==========================================================================
  // 4. Verification Token & QR Anti-Tampering & Reissue
  // ==========================================================================

  describe('Admit Card Verification & Anti-Tampering', () => {
    it('returns isValid: false for a forged or nonexistent verification token', async () => {
      mockDb.admitCard.findFirst.mockResolvedValue(null);

      const verification = await admitCardService.verifyAdmitCardToken(
        tenantA,
        'forged-token-1234567890abcdef',
      );

      expect(verification.isValid).toBe(false);
      expect(verification.admitCardNumber).toBeUndefined();
    });

    it('returns isValid: true and verified non-sensitive metadata for genuine token', async () => {
      mockDb.admitCard.findFirst.mockResolvedValue({
        id: 'card-1',
        tenantId: tenantA,
        studentId: studentA,
        admitCardNumber: 'ADM-2026-000005',
        verificationToken: 'valid-token-abc',
        isValid: true,
        issuedAt: new Date('2026-04-01T10:00:00Z'),
        reissueCount: 0,
        centerName: 'Dhaka College Campus',
        centerCode: '101',
        formFillup: {
          window: {
            examType: 'HSC',
            startDate: new Date('2026-05-01T09:00:00Z'),
          },
        },
      });

      mockStudentsService.getStudentById.mockResolvedValue({
        nameEn: 'Tahsina Rahman',
        studentCode: 'STU-2026-0042',
      });

      const verification = await admitCardService.verifyAdmitCardToken(tenantA, 'valid-token-abc');

      expect(verification.isValid).toBe(true);
      expect(verification.admitCardNumber).toBe('ADM-2026-000005');
      expect(verification.studentCode).toBe('STU-2026-0042');
      expect(verification.studentName).toBe('Tahsina Rahman');
      expect(verification.examType).toBe('HSC');
    });

    it('rotates verification token on reissue, invalidating previous QR and logging reason', async () => {
      const originalToken = 'original-secret-token-1111';
      mockDb.admitCard.findFirst.mockResolvedValue({
        id: 'card-1',
        tenantId: tenantA,
        admitCardNumber: 'ADM-2026-000005',
        verificationToken: originalToken,
        reissueCount: 0,
      });

      mockDb.admitCardReissueLog.create.mockResolvedValue({ id: 'log-1' });
      mockDb.admitCard.update.mockImplementation(async ({ data }: any) => ({
        id: 'card-1',
        ...data,
      }));

      const staffPrincipal: AuthenticatedPrincipal = {
        userId: staffAdmin,
        tenantId: tenantA,
        role: 'STAFF',
      };

      const reissued = await admitCardService.reissueAdmitCard(
        tenantA,
        'card-1',
        { reason: 'Student lost original printed copy' },
        staffPrincipal,
      );

      expect(reissued.reissueCount).toBe(1);
      expect(reissued.verificationToken).not.toBe(originalToken);
      expect(mockDb.admitCardReissueLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            previousVerificationToken: originalToken,
            reason: 'Student lost original printed copy',
          }),
        }),
      );
    });
  });

  // ==========================================================================
  // 5. Board Submission Export: Role-Restricted & Watermarked Audit
  // ==========================================================================

  describe('Board Export Security & Auditing', () => {
    it('blocks export for non-authorized roles (STUDENT, GUARDIAN, normal TEACHER)', async () => {
      const studentPrincipal: AuthenticatedPrincipal = {
        userId: studentA,
        tenantId: tenantA,
        role: 'STUDENT',
      };

      await expect(
        boardExportService.exportBoardSubmission(tenantA, { windowId }, studentPrincipal),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows authorized role (ADMIN/PRINCIPAL), generates audit log with SHA-256 and watermark', async () => {
      mockDb.formFillupWindow.findFirst.mockResolvedValue({
        id: windowId,
        tenantId: tenantA,
        examType: 'HSC',
      });

      mockDb.examFormFillup.findMany.mockResolvedValue([
        {
          id: 'ff-1',
          studentId: studentA,
          paymentStatus: 'PAID',
          status: 'APPROVED',
          duesCleared: true,
          attendancePercentage: 88.0,
          combination: { code: 'HSC-SCI' },
          subjectChoice: { selectedElectives: ['PHY', 'CHE', 'MAT'], fourthSubject: 'BIO' },
          admitCard: { admitCardNumber: 'ADM-2026-000001' },
        },
      ]);

      mockDb.boardRegistration.findFirst.mockResolvedValue({
        session: '2024-2025',
        rollNumber: '10001',
      });

      mockDb.formFillupExportLog.create.mockResolvedValue({ id: 'export-log-1' });

      const adminPrincipal: AuthenticatedPrincipal = {
        userId: staffAdmin,
        tenantId: tenantA,
        role: 'ADMIN',
      };

      const exportResult = await boardExportService.exportBoardSubmission(
        tenantA,
        { windowId, format: 'CSV' },
        adminPrincipal,
      );

      expect(exportResult.studentCount).toBe(1);
      expect(exportResult.fileHash).toBeDefined();
      expect(exportResult.fileHash.length).toBe(64); // SHA-256
      expect(exportResult.watermark).toContain(`SmartCampus-T:${tenantA}`);
      expect(exportResult.watermark).toContain(`U:${staffAdmin}`);
      expect(mockDb.formFillupExportLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            exportedById: staffAdmin,
            windowId,
            studentCount: 1,
            fileHash: exportResult.fileHash,
          }),
        }),
      );
    });
  });

  // ==========================================================================
  // 6. Formula Injection Neutralization
  // ==========================================================================

  describe('Formula Injection Defense', () => {
    it('neutralizes cells starting with =, +, -, @, \\t, \\r by prefixing with a single quote', () => {
      expect(sanitizeForFormulaInjection("=cmd|' /C calc'!A0")).toBe("'=cmd|' /C calc'!A0");
      expect(sanitizeForFormulaInjection('+1+2')).toBe("'+1+2");
      expect(sanitizeForFormulaInjection('-50')).toBe("'-50");
      expect(sanitizeForFormulaInjection('@SUM(A1:A10)')).toBe("'@SUM(A1:A10)");
      expect(sanitizeForFormulaInjection('\tDANGEROUS')).toBe("'\tDANGEROUS");
      expect(sanitizeForFormulaInjection('\rMALICIOUS')).toBe("'\rMALICIOUS");
    });

    it('leaves standard, safe alphanumeric strings unchanged', () => {
      expect(sanitizeForFormulaInjection('HSC-SCIENCE-2026')).toBe('HSC-SCIENCE-2026');
      expect(sanitizeForFormulaInjection('STU-10024')).toBe('STU-10024');
      expect(sanitizeForFormulaInjection('85.5%')).toBe('85.5%');
    });
  });

  // ==========================================================================
  // 7. Guardian & Student IDOR Protection
  // ==========================================================================

  describe('IDOR & Scope Security Checks', () => {
    it('blocks a student from viewing or submitting form fill-up under another student ID', async () => {
      const studentPrincipal: AuthenticatedPrincipal = {
        userId: studentA,
        tenantId: tenantA,
        role: 'STUDENT',
      };

      await expect(
        formFillupService.submitFormFillup(
          tenantA,
          { studentId: studentB, windowId }, // Student A attempts to submit for Student B
          studentPrincipal,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks a guardian from viewing or submitting form fill-up for unlinked children', async () => {
      // Guardian A is linked only to Student A, NOT Student B
      mockStudentsService.getLinkedGuardianIdsForStudent.mockResolvedValue(['other-guardian-id']);

      const guardianPrincipal: AuthenticatedPrincipal = {
        userId: guardianA,
        tenantId: tenantA,
        role: 'GUARDIAN',
      };

      await expect(
        formFillupService.submitFormFillup(
          tenantA,
          { studentId: studentB, windowId },
          guardianPrincipal,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows a guardian to view form fill-up for their linked child', async () => {
      mockStudentsService.getLinkedGuardianIdsForStudent.mockResolvedValue([guardianA]);

      mockDb.examFormFillup.findFirst.mockResolvedValue({
        id: 'ff-child',
        tenantId: tenantA,
        studentId: studentA,
        windowId,
        status: 'SUBMITTED',
      });

      const guardianPrincipal: AuthenticatedPrincipal = {
        userId: guardianA,
        tenantId: tenantA,
        role: 'GUARDIAN',
      };

      const form = await formFillupService.getFormFillupById(
        tenantA,
        'ff-child',
        guardianPrincipal,
      );

      expect(form.id).toBe('ff-child');
    });
  });

  // ==========================================================================
  // 8. Subject Combination Validation
  // ==========================================================================

  describe('Subject Combination Validation Rules', () => {
    it('rejects student subject choice if an unauthorized elective is selected', async () => {
      mockDb.subjectCombination.findFirst.mockResolvedValue({
        id: combinationId,
        tenantId: tenantA,
        isActive: true,
        minElectives: 1,
        maxElectives: 1,
        requiresFourthSubject: false,
        electiveSubjects: [{ code: 'MAT-101', nameEn: 'Higher Math' }],
        fourthSubjectOptions: [],
      });

      await expect(
        combinationsService.validateAndSaveStudentChoice(tenantA, {
          studentId: studentA,
          combinationId,
          selectedElectiveCodes: ['UNAUTHORIZED_SUB'],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects 4th subject if it is the same as one of the chosen main electives', async () => {
      mockDb.subjectCombination.findFirst.mockResolvedValue({
        id: combinationId,
        tenantId: tenantA,
        isActive: true,
        minElectives: 1,
        maxElectives: 1,
        requiresFourthSubject: true,
        electiveSubjects: [{ code: 'BIO-101', nameEn: 'Biology' }],
        fourthSubjectOptions: [{ code: 'BIO-101', nameEn: 'Biology' }],
      });

      await expect(
        combinationsService.validateAndSaveStudentChoice(tenantA, {
          studentId: studentA,
          combinationId,
          selectedElectiveCodes: ['BIO-101'],
          fourthSubjectCode: 'BIO-101',
        }),
      ).rejects.toThrow(/4th subject cannot be the same as a chosen main elective/);
    });
  });

  // ==========================================================================
  // 9. Cross-Tenant Isolation
  // ==========================================================================

  describe('Multi-Tenant Isolation Protection', () => {
    it('strictly isolates form fill-ups across tenants', async () => {
      // Mock db returns null when tenantB queries tenantA form
      mockDb.examFormFillup.findFirst.mockImplementation(async ({ where }: any) => {
        if (where.tenantId === tenantA && where.id === 'ff-tenant-a') {
          return { id: 'ff-tenant-a', tenantId: tenantA };
        }
        return null;
      });

      const principalB: AuthenticatedPrincipal = {
        userId: 'admin-b',
        tenantId: tenantB,
        role: 'ADMIN',
      };

      await expect(
        formFillupService.getFormFillupById(tenantB, 'ff-tenant-a', principalB),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // 10. Hardened Security, State Machine, IDOR & Bangla Admit Card PDF
  // ==========================================================================

  describe('Hardened Validation, State Transitions & Bangla PDF', () => {
    it('generates valid Bangla + English Admit Card PDF buffer without WinAnsi crash', async () => {
      const pdfService = new AdmitCardPdfService();
      const buffer = await pdfService.generateAdmitCardPdf({
        admitCardNumber: 'ADM-2026-000123',
        verificationToken: 'verify-token-bangla-123',
        verificationUrl:
          'https://smartcampus.edu.bd/verify/admit-card?token=verify-token-bangla-123',
        studentCode: 'STU-2026-009',
        studentNameEn: 'Tahsina Rahman',
        studentNameBn: 'তাহসিনা রহমান',
        rollNumber: '104521',
        registrationNumber: 'REG-2024-9988',
        examType: 'HSC',
        session: '2024-2025',
        stream: 'SCIENCE',
        centerName: 'ঢাকা কলেজ কেন্দ্র',
        centerCode: 'DHK-101',
        subjects: [
          { code: 'BAN-101', nameEn: 'বাংলা প্রথম পত্র / Bangla 1st', type: 'COMPULSORY' },
          { code: 'PHY-101', nameEn: 'Physics 1st Paper', type: 'ELECTIVE' },
        ],
        institutionNameEn: 'Smart Campus Academy',
        institutionNameBn: 'স্মার্ট ক্যাম্পাস একাডেমি',
        reissueCount: 1,
      });

      expect(Buffer.isBuffer(buffer)).toBe(true);
      expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
      expect(buffer.length).toBeGreaterThan(1000);
    });

    it('rejects invalid review decision DTO values (e.g. non-APPROVE/REJECT)', async () => {
      const dto = plainToInstance(ReviewFormFillupDto, {
        decision: 'MAYBE',
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
    });

    it('prevents reviewing a form fill-up that is already PAID or ADMIT_ISSUED', async () => {
      mockDb.examFormFillup.findFirst.mockResolvedValue({
        id: 'ff-paid-1',
        tenantId: tenantA,
        studentId: studentA,
        status: 'PAID',
        paymentStatus: 'PAID',
      });

      await expect(
        formFillupService.reviewFormFillup(
          tenantA,
          'ff-paid-1',
          { decision: 'REJECT', rejectionReason: 'Too late' },
          { userId: staffAdmin, tenantId: tenantA, role: 'ADMIN' },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('blocks duplicate payment recording and cross-student payment IDOR', async () => {
      mockDb.examFormFillup.findFirst.mockResolvedValue({
        id: 'ff-app-1',
        tenantId: tenantA,
        studentId: studentB,
        status: 'APPROVED',
        paymentStatus: 'UNPAID',
      });

      // Student A attempts to record payment for Student B's form
      await expect(
        formFillupService.recordPayment(
          tenantA,
          'ff-app-1',
          { paymentReference: 'FAKE-TX-1' },
          { userId: studentA, tenantId: tenantA, role: 'STUDENT' },
        ),
      ).rejects.toThrow(ForbiddenException);

      // Already paid form cannot be paid twice
      mockDb.examFormFillup.findFirst.mockResolvedValue({
        id: 'ff-paid-2',
        tenantId: tenantA,
        studentId: studentA,
        status: 'PAID',
        paymentStatus: 'PAID',
      });

      await expect(
        formFillupService.recordPayment(
          tenantA,
          'ff-paid-2',
          { paymentReference: 'DUP-TX-2' },
          { userId: staffAdmin, tenantId: tenantA, role: 'ADMIN' },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('blocks GUARDIAN from listing unlinked student form fill-ups and caps query limit at 100', async () => {
      mockStudentsService.getLinkedGuardianIdsForStudent.mockResolvedValue([guardianA]);

      await expect(
        formFillupService.listFormFillups(tenantA, windowId, undefined, {
          userId: guardianA,
          tenantId: tenantA,
          role: 'GUARDIAN',
        }),
      ).rejects.toThrow(ForbiddenException);

      mockStudentsService.getLinkedGuardianIdsForStudent.mockResolvedValue(['other-guardian']);
      await expect(
        formFillupService.listFormFillups(tenantA, windowId, studentB, {
          userId: guardianA,
          tenantId: tenantA,
          role: 'GUARDIAN',
        }),
      ).rejects.toThrow(ForbiddenException);

      mockDb.examFormFillup.findMany.mockResolvedValue([]);
      await formFillupService.listFormFillups(
        tenantA,
        windowId,
        undefined,
        { userId: staffAdmin, tenantId: tenantA, role: 'ADMIN' },
        500,
      );
      expect(mockDb.examFormFillup.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 100,
        }),
      );
    });

    it('blocks cross-student board registration lookup and fails closed without FieldEncryptionService', async () => {
      const regService = new BoardRegistrationService(mockTenantDb, undefined, mockStudentsService);

      await expect(
        regService.getRegistration(tenantA, studentB, 'HSC', {
          userId: studentA,
          tenantId: tenantA,
          role: 'STUDENT',
        }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        regService.upsertRegistration(
          tenantA,
          {
            studentId: studentA,
            boardName: 'DHAKA',
            examType: 'HSC',
            session: '2024-2025',
            registrationNumber: '1234567890',
          },
          staffAdmin,
        ),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });
});
