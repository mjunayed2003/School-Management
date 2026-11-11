import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { AdmissionService } from '../admission/admission.service.js';
import { StudentService } from './student.service.js';

describe('Phase 4: SIS & Admission Management Unit Tests', () => {
  let prismaMock: any;
  let admissionService: AdmissionService;
  let studentService: StudentService;

  beforeEach(() => {
    prismaMock = {
      raw: {
        admissionCircular: {
          findFirst: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
        },
        admissionApplication: {
          findFirst: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn(),
        },
        section: {
          findFirst: vi.fn(),
        },
        school: {
          findUnique: vi.fn(),
        },
        student: {
          findFirst: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
          count: vi.fn(),
        },
        guardian: {
          findFirst: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
        },
        studentGuardian: {
          create: vi.fn(),
        },
        studentEnrollment: {
          findFirst: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn(),
        },
        studentDocument: {
          create: vi.fn(),
          findMany: vi.fn(),
          delete: vi.fn(),
        },
        studentDisciplinaryRecord: {
          create: vi.fn(),
          findMany: vi.fn(),
        },
        certificateTemplate: {
          findFirst: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
          updateMany: vi.fn(),
        },
        $transaction: vi.fn((callback) => callback(prismaMock.raw)),
      },
    };

    admissionService = new AdmissionService(prismaMock as any);
    studentService = new StudentService(prismaMock as any);
  });

  describe('Admission Circular & Application Lifecycle', () => {
    it('creates an admission circular successfully', async () => {
      const dto = {
        sessionId: 'session-1',
        title: 'Admission 2026',
        targetClassIds: ['class-1'],
        applicationFee: 500,
        startDate: '2026-01-01T00:00:00.000Z',
        endDate: '2026-12-31T23:59:59.000Z',
        status: 'PUBLISHED' as const,
      };

      prismaMock.raw.admissionCircular.create.mockResolvedValue({
        id: 'circ-1',
        schoolId: 'school-1',
        ...dto,
      });

      const res = await admissionService.createCircular('school-1', dto);
      expect(res.id).toBe('circ-1');
      expect(prismaMock.raw.admissionCircular.create).toHaveBeenCalled();
    });

    it('submits an admission application and creates tracking number', async () => {
      prismaMock.raw.admissionCircular.findFirst.mockResolvedValue({
        id: 'circ-1',
        schoolId: 'school-1',
        status: 'PUBLISHED',
        endDate: new Date('2026-12-31'),
        applicationFee: 500,
      });

      prismaMock.raw.admissionApplication.create.mockResolvedValue({
        id: 'app-1',
        schoolId: 'school-1',
        circularId: 'circ-1',
        applicationNo: 'ADM-2026-1234',
        applicantName: 'Sadman Sakib',
        paymentStatus: 'UNPAID',
        status: 'PENDING',
      });

      const res = await admissionService.submitApplication('school-1', {
        circularId: 'circ-1',
        applicantName: 'Sadman Sakib',
        targetClassId: 'class-6',
        dateOfBirth: '2015-05-10T00:00:00.000Z',
        gender: 'MALE',
        fatherName: 'Rafiqul Islam',
        fatherPhone: '01711000000',
        motherName: 'Nasima Begum',
        presentAddress: 'Dhaka',
        quota: 'GENERAL',
      });

      expect(res.id).toBe('app-1');
      expect(prismaMock.raw.admissionApplication.create).toHaveBeenCalled();
    });

    it('processes application fee payment and unlocks admit card', async () => {
      prismaMock.raw.admissionApplication.findFirst.mockResolvedValue({
        id: 'app-1',
        schoolId: 'school-1',
        paymentStatus: 'UNPAID',
      });

      prismaMock.raw.admissionApplication.update.mockResolvedValue({
        id: 'app-1',
        applicationNo: 'ADM-2026-1234',
        applicantName: 'Sadman Sakib',
        paymentStatus: 'PAID',
        status: 'PAID',
        paymentTxnId: 'TXN-BKASH-999',
        targetClass: { name: 'Class 6' },
        circular: { title: 'Admission 2026', examDate: new Date('2026-02-01') },
      });

      const res = await admissionService.payApplicationFee('school-1', 'app-1', {
        paymentMethod: 'BKASH',
        paymentTxnId: 'TXN-BKASH-999',
      });

      expect(res.application.paymentStatus).toBe('PAID');
      expect(res.admitCard.applicationNo).toBe('ADM-2026-1234');
      expect(res.admitCard.targetClass).toBe('Class 6');
    });

    it('processes merit list with quota distribution', async () => {
      const applicants = [
        { id: 'app-1', quota: 'GENERAL', examMarks: 95 },
        { id: 'app-2', quota: 'FREEDOM_FIGHTER', examMarks: 85 },
        { id: 'app-3', quota: 'GENERAL', examMarks: 75 },
      ];

      prismaMock.raw.admissionApplication.findMany.mockResolvedValue(applicants);
      prismaMock.raw.admissionApplication.update.mockResolvedValue({});
      prismaMock.raw.admissionApplication.updateMany.mockResolvedValue({ count: 2 });

      const meritResult = await admissionService.processMeritList('school-1', 'circ-1', {
        totalSeats: 2,
        freedomFighterQuotaPct: 50,
        catchmentQuotaPct: 0,
        staffQuotaPct: 0,
      });

      expect(meritResult.totalApplicants).toBe(3);
      expect(meritResult.totalSeats).toBe(2);
      expect(meritResult.selectedCount).toBe(2);
      expect(prismaMock.raw.admissionApplication.update).toHaveBeenCalled();
    });

    it('converts selected applicant to active student in one click', async () => {
      prismaMock.raw.admissionApplication.findFirst.mockResolvedValue({
        id: 'app-1',
        schoolId: 'school-1',
        applicantName: 'Sadman Sakib',
        targetClassId: 'class-6',
        dateOfBirth: new Date('2015-05-10'),
        gender: 'MALE',
        bloodGroup: 'B_POSITIVE',
        religion: 'ISLAM',
        nationality: 'Bangladeshi',
        fatherName: 'Rafiqul Islam',
        fatherPhone: '01711000000',
        fatherNid: '1234567890',
        motherName: 'Nasima Begum',
        motherPhone: '01811000000',
        status: 'APPROVED',
        circular: { sessionId: 'session-2026' },
      });

      prismaMock.raw.section.findFirst.mockResolvedValue({
        id: 'section-A',
        name: 'A',
      });

      prismaMock.raw.studentEnrollment.findFirst.mockResolvedValue(null);

      prismaMock.raw.student.create.mockResolvedValue({
        id: 'student-new-1',
        studentId: 'STD-2026-99999',
        firstName: 'Sadman',
        lastName: 'Sakib',
      });

      prismaMock.raw.guardian.findFirst.mockResolvedValue(null);
      prismaMock.raw.guardian.create.mockResolvedValue({ id: 'guard-1' });
      prismaMock.raw.studentEnrollment.create.mockResolvedValue({ id: 'enr-1', rollNumber: 1 });
      prismaMock.raw.admissionApplication.update.mockResolvedValue({
        id: 'app-1',
        status: 'CONVERTED',
      });

      const converted = await admissionService.convertApplicantToStudent('school-1', 'app-1', {
        sectionId: 'section-A',
        rollNumber: 1,
      });

      expect(converted.student.id).toBe('student-new-1');
      expect(prismaMock.raw.studentEnrollment.create).toHaveBeenCalled();
      expect(prismaMock.raw.admissionApplication.update).toHaveBeenCalled();
    });
  });

  describe('Student 360 Profile & Sibling Auto-Detection', () => {
    it('detects siblings sharing father NID or phone', async () => {
      const targetStudent = {
        id: 'student-1',
        schoolId: 'school-1',
        firstName: 'Kamal',
        lastName: 'Hossain',
        studentId: 'STD-001',
        studentGuardians: [
          {
            guardian: {
              id: 'g-1',
              relation: 'FATHER',
              phone: '01712345678',
              nid: '1980123456789',
            },
          },
        ],
        enrollments: [
          {
            rollNumber: 1,
            class: { name: 'Class 8' },
            section: { name: 'A' },
            session: { name: '2026', isCurrent: true },
          },
        ],
        documents: [],
        disciplinaryRecords: [],
      };

      prismaMock.raw.student.findFirst.mockResolvedValue(targetStudent);

      // Sibling matching the father phone / NID
      prismaMock.raw.guardian.findMany.mockResolvedValue([
        {
          id: 'g-1',
          relation: 'FATHER',
          studentGuardians: [
            {
              student: {
                id: 'student-2',
                studentId: 'STD-002',
                firstName: 'Jamal',
                lastName: 'Hossain',
                gender: 'MALE',
                enrollments: [
                  {
                    rollNumber: 2,
                    class: { name: 'Class 6' },
                    section: { name: 'B' },
                  },
                ],
              },
            },
          ],
        },
      ]);

      const profile = await studentService.getStudentProfile('school-1', 'student-1');

      expect(profile.id).toBe('student-1');
      expect(profile.siblings).toHaveLength(1);
      expect(profile.siblings[0].id).toBe('student-2');
      expect(profile.siblings[0].name).toBe('Jamal Hossain');
    });

    it('throws NotFoundException if student is not found', async () => {
      prismaMock.raw.student.findFirst.mockResolvedValue(null);

      await expect(studentService.getStudentProfile('school-1', 'nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('Promotion Wizard Engine', () => {
    it('promotes batch of students to target class/session with new roll', async () => {
      const promotionDto = {
        fromSessionId: 'session-2025',
        toSessionId: 'session-2026',
        targetClassId: 'class-7',
        targetSectionId: 'section-7A',
        promotions: [
          { studentId: 'student-1', newRollNumber: 1, isPassed: true },
          { studentId: 'student-2', newRollNumber: 2, isPassed: true },
          { studentId: 'student-3', newRollNumber: 35, isPassed: false },
        ],
      };

      prismaMock.raw.studentEnrollment.updateMany.mockResolvedValue({ count: 1 });
      prismaMock.raw.studentEnrollment.create.mockResolvedValue({ id: 'enr-new' });

      const result = await studentService.promoteStudents('school-1', promotionDto);

      expect(result.promotedCount).toBe(2);
      expect(result.retainedCount).toBe(1);
      expect(result.totalProcessed).toBe(3);
      expect(prismaMock.raw.studentEnrollment.create).toHaveBeenCalledTimes(3);
    });
  });

  describe('Certificate Batch Generation', () => {
    it('generates batch ID card / certificate payload with verification URL', async () => {
      const studentData = {
        studentId: 'STD-100',
        firstName: 'Tahmid',
        lastName: 'Khan',
        gender: 'MALE',
        bloodGroup: 'B_POSITIVE',
        photoUrl: '/photos/tahmid.jpg',
        studentGuardians: [
          {
            guardian: {
              relation: 'FATHER',
              name: 'Mahmud Khan',
              phone: '01711223344',
            },
          },
        ],
      };

      prismaMock.raw.studentEnrollment.findMany.mockResolvedValue([
        {
          student: studentData,
          rollNumber: 5,
          class: { name: 'Class 10' },
          section: { name: 'A' },
          session: { name: '2026' },
        },
      ]);

      prismaMock.raw.school.findUnique.mockResolvedValue({
        id: 'school-1',
        name: 'Dhaka Ideal Academy',
        address: 'Dhaka, Bangladesh',
      });

      const certs = await studentService.generateBatchCertificates('school-1', {
        type: 'ID_CARD',
        sessionId: 'session-2026',
        studentIds: ['student-1'],
      });

      expect(certs).toHaveLength(1);
      expect(certs[0].name).toBe('Tahmid Khan');
      expect(certs[0].rollNumber).toBe(5);
      expect(certs[0].guardianName).toBe('Mahmud Khan');
      expect(certs[0].schoolName).toBe('Dhaka Ideal Academy');
      expect(certs[0].qrVerificationUrl).toContain('https://verify.yoursaas.com/verify?sch=school-1&sid=STD-100');
    });
  });
});
