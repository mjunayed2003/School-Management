import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { TeacherAccessPolicy } from '../../teachers/teacher.policy.js';
import { updateStudentSchema } from '../dto/student.dto.js';
import { StudentsService } from '../students.service.js';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const STUDENT_ID = '22222222-2222-4222-8222-222222222222';
const LEVEL_ID = '33333333-3333-4333-8333-333333333333';
const SECTION_ID = '44444444-4444-4444-8444-444444444444';
const OTHER_LEVEL_ID = '55555555-5555-4555-8555-555555555555';

describe('Student Profile View, Edit & PII Reveal (Principal)', () => {
  const principalUser: AuthenticatedPrincipal = {
    tenantId: TENANT_ID,
    userId: 'principal-1',
    email: 'principal@school.edu.bd',
    role: 'PRINCIPAL',
    sessionId: 'sess-1',
  };

  const teacherUser: AuthenticatedPrincipal = {
    tenantId: TENANT_ID,
    userId: 'teacher-1',
    email: 'teacher@school.edu.bd',
    role: 'TEACHER',
    sessionId: 'sess-2',
  };

  const baseStudentRecord = {
    id: STUDENT_ID,
    tenantId: TENANT_ID,
    userId: null,
    studentCode: 'STU-2026-0001',
    nameBn: 'শিক্ষার্থী ১',
    nameEn: 'Student One',
    nameAr: null,
    dateOfBirth: new Date('2015-05-10'),
    gender: 'MALE',
    religion: 'ISLAM',
    bloodGroup: 'O_POSITIVE',
    birthRegNo: 'enc:20151234567890123',
    birthRegNoBidx: 'bidx:brn',
    address: {
      present: 'Dhaka',
      permanent: 'Comilla',
      fatherName: 'Md. Father',
      motherName: 'Mst. Mother',
    },
    photoUrl: null,
    categoryId: null,
    previousInstitution: 'Old Primary School',
    status: 'ACTIVE',
    currentAcademicYearId: null,
    currentLevelId: LEVEL_ID,
    currentSectionId: SECTION_ID,
    currentRollNumber: '01',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    deletedAt: null,
    guardians: [
      {
        guardianId: 'g-1',
        relationship: 'FATHER',
        isPrimary: true,
        isEmergencyContact: true,
        deletedAt: null,
        guardian: {
          id: 'g-1',
          nameEn: 'Guardian One',
          nameBn: 'অভিভাবক ১',
          email: 'guardian@example.com',
          phone: 'enc:01711223344',
        },
      },
    ],
  };

  let txMock: any;
  let tenantDbMock: any;
  let fieldEncryptionMock: any;
  let piiRevealMock: any;
  let auditServiceMock: any;
  let accessServiceMock: any;
  let service: StudentsService;

  beforeEach(() => {
    txMock = {
      student: {
        findFirst: vi.fn().mockResolvedValue(baseStudentRecord),
        update: vi.fn().mockImplementation(async ({ data }) => ({
          ...baseStudentRecord,
          ...data,
          dateOfBirth:
            data.dateOfBirth instanceof Date ? data.dateOfBirth : baseStudentRecord.dateOfBirth,
        })),
      },
      level: {
        findFirst: vi.fn().mockResolvedValue({ id: LEVEL_ID }),
      },
      teacher: {
        findFirst: vi.fn().mockResolvedValue({ id: 'teacher-rec-1' }),
      },
      section: {
        findFirst: vi.fn().mockResolvedValue({ id: SECTION_ID, levelId: LEVEL_ID }),
        findMany: vi.fn().mockResolvedValue([{ id: SECTION_ID }]),
      },
      studentEnrollment: {
        findFirst: vi.fn().mockResolvedValue({ id: 'enr-1' }),
        update: vi.fn().mockResolvedValue({ id: 'enr-1' }),
      },
      guardian: {
        update: vi.fn().mockResolvedValue({ id: 'g-1' }),
        create: vi.fn().mockResolvedValue({ id: 'g-2' }),
      },
      studentGuardian: {
        create: vi.fn().mockResolvedValue({ id: 'sg-2' }),
      },
      userRole: {
        count: vi.fn().mockResolvedValue(0),
      },
    };

    tenantDbMock = {
      run: vi
        .fn()
        .mockImplementation(async (_tid: string, fn: (tx: any) => Promise<any>) => fn(txMock)),
    };

    fieldEncryptionMock = {
      encryptField: vi.fn((v: string) => `enc:${v}`),
      decryptField: vi.fn((v: string) => v.replace(/^enc:/, '')),
      maskField: vi.fn((v: string, type: string) =>
        type === 'phone'
          ? `${v.slice(0, 3)}******${v.slice(-2)}`
          : `${v.slice(0, 4)}**********${v.slice(-3)}`,
      ),
      blindIndex: vi.fn((v: string) => `bidx:${v}`),
    };

    piiRevealMock = {
      revealField: vi
        .fn()
        .mockImplementation(async (req: any) => req.ciphertext.replace(/^enc:/, '')),
    };

    auditServiceMock = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    accessServiceMock = {
      enforce: vi
        .fn()
        .mockImplementation(
          async (_principal: any, _action: any, _type: any, resource: any) => resource,
        ),
    };

    service = new StudentsService(
      tenantDbMock,
      fieldEncryptionMock,
      piiRevealMock,
      auditServiceMock,
      accessServiceMock,
      {} as any,
      {} as any,
    );
  });

  it('returns complete student profile with unmasked phone & birthRegNo for PRINCIPAL and audits view without plaintext', async () => {
    const profile = await service.getStudent(TENANT_ID, STUDENT_ID, principalUser);
    expect(profile.nameEn).toBe('Student One');
    expect(profile.fatherName).toBe('Md. Father');
    expect(profile.motherName).toBe('Mst. Mother');
    expect(profile.religion).toBe('ISLAM');
    expect(profile.bloodGroup).toBe('O_POSITIVE');
    expect(profile.previousInstitution).toBe('Old Primary School');
    expect(profile.birthRegNo).toBe('20151234567890123');
    expect(profile.guardians?.[0]?.phone).toBe('01711223344');
    expect(profile.guardians?.[0]?.nameBn).toBe('অভিভাবক ১');
    expect(profile.guardians?.[0]?.email).toBe('guardian@example.com');

    expect(auditServiceMock.record).toHaveBeenCalledWith(
      txMock,
      expect.objectContaining({ action: 'STUDENT_PII_VIEWED', entityId: STUDENT_ID }),
    );
    expect(JSON.stringify(auditServiceMock.record.mock.calls)).not.toContain('20151234567890123');
    expect(JSON.stringify(auditServiceMock.record.mock.calls)).not.toContain('01711223344');
  });

  it('denies non-guide TEACHER from viewing student profile details (403 Forbidden)', async () => {
    txMock.section.findMany.mockResolvedValueOnce([]); // Not a guide teacher for any section
    await expect(service.getStudent(TENANT_ID, STUDENT_ID, teacherUser)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows Guide Teacher to view ONLY student name, mobile number, fatherName, and address (strips all other fields)', async () => {
    txMock.section.findMany.mockResolvedValueOnce([{ id: SECTION_ID }]); // Guide teacher for SECTION_ID
    const profile = await service.getStudent(TENANT_ID, STUDENT_ID, teacherUser);

    // Allowed fields
    expect(profile.nameEn).toBe('Student One');
    expect(profile.nameBn).toBe('শিক্ষার্থী ১');
    expect(profile.fatherName).toBe('Md. Father');
    expect(profile.address).toEqual({ present: 'Dhaka', permanent: 'Comilla' });
    expect(profile.guardians?.[0]?.phone).toBe('01711223344');

    // Strictly stripped fields
    expect(profile.birthRegNo).toBe('');
    expect(profile.dateOfBirth).toBe('');
    expect(profile.religion).toBeNull();
    expect(profile.bloodGroup).toBeNull();
    expect(profile.motherName).toBeNull();
    expect(profile.previousInstitution).toBeNull();
    expect(profile.guardians?.[0]?.email).toBeNull();
  });

  it('restricts TeacherAccessPolicy so a teacher can ONLY view their own teacher profile', async () => {
    const policy = new TeacherAccessPolicy();
    const listScope = await policy.getScope(teacherUser, 'LIST');
    expect(listScope.type).toBe('RESTRICTED');
    expect(listScope.filter).toEqual({ userId: teacherUser.userId });

    const ownProfile = { id: 't-1', tenantId: TENANT_ID, userId: teacherUser.userId } as any;
    const otherProfile = { id: 't-2', tenantId: TENANT_ID, userId: 'other-teacher-user' } as any;
    expect(await policy.canAccess(teacherUser, 'READ', ownProfile)).toBe(true);
    expect(await policy.canAccess(teacherUser, 'READ', otherProfile)).toBe(false);
  });

  it('allows PRINCIPAL to update parent names, guardian phone (encrypted), details, and placement', async () => {
    const dto = updateStudentSchema.parse({
      nameEn: 'Student One Updated',
      nameBn: 'শিক্ষার্থী ১ আপডেট',
      fatherName: 'Md. Updated Father',
      motherName: 'Mst. Updated Mother',
      guardianPhone: '01899887766',
      bloodGroup: 'A_POSITIVE',
      currentLevelId: LEVEL_ID,
      currentSectionId: SECTION_ID,
      currentRollNumber: '05',
      previousInstitution: 'Updated School',
      status: 'ACTIVE',
    });

    const updated = await service.updateStudent(TENANT_ID, STUDENT_ID, dto, principalUser);
    expect(updated.nameEn).toBe('Student One Updated');
    expect(updated.fatherName).toBe('Md. Updated Father');
    expect(updated.motherName).toBe('Mst. Updated Mother');
    expect(updated.currentRollNumber).toBe('05');
    expect(txMock.guardian.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ phone: expect.stringMatching(/^enc:/) }),
      }),
    );
    expect(txMock.studentEnrollment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { levelId: LEVEL_ID, sectionId: SECTION_ID, rollNumber: '05' },
      }),
    );
    expect(auditServiceMock.record).toHaveBeenCalledWith(
      txMock,
      expect.objectContaining({ action: 'STUDENT_UPDATED', entityId: STUDENT_ID }),
    );
    expect(JSON.stringify(auditServiceMock.record.mock.calls)).not.toContain('01899887766');
  });

  it('rejects unknown fields on updateStudentSchema (strict allowlist)', () => {
    expect(() =>
      updateStudentSchema.parse({
        nameEn: 'Hack',
        tenantId: '99999999-9999-4999-8999-999999999999',
      }),
    ).toThrow();
  });

  it('rejects cross-tenant or mismatched section/level on updateStudent', async () => {
    txMock.section.findFirst.mockResolvedValueOnce({ id: SECTION_ID, levelId: OTHER_LEVEL_ID });
    await expect(
      service.updateStudent(
        TENANT_ID,
        STUDENT_ID,
        { currentLevelId: LEVEL_ID, currentSectionId: SECTION_ID },
        principalUser,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows PRINCIPAL to reveal primary guardian phone via /reveal endpoint with audit', async () => {
    const result = await service.revealStudentPii(
      TENANT_ID,
      STUDENT_ID,
      'phone',
      principalUser,
      'Admin verification',
    );
    expect(result).toEqual({ fieldName: 'phone', value: '01711223344' });
    expect(piiRevealMock.revealField).toHaveBeenCalledWith(
      expect.objectContaining({ fieldName: 'phone', fieldType: 'phone' }),
      txMock,
    );
  });

  it('denies TEACHER without pii.reveal permission from revealing phone', async () => {
    await expect(
      service.revealStudentPii(TENANT_ID, STUDENT_ID, 'phone', teacherUser),
    ).rejects.toThrow(ForbiddenException);
  });
});
