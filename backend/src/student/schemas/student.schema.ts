import { z } from 'zod';

export const guardianSchema = z.object({
  name: z.string().min(2, 'Guardian name is required'),
  phone: z.string().min(10, 'Valid guardian phone is required'),
  email: z.string().email().optional(),
  relation: z.enum(['FATHER', 'MOTHER', 'LEGAL_GUARDIAN', 'OTHER']),
  nid: z.string().optional(),
  occupation: z.string().optional(),
  monthlyIncome: z.number().min(0).optional(),
  address: z.string().optional(),
});
export type GuardianDto = z.infer<typeof guardianSchema>;

export const createStudentSchema = z.object({
  firstName: z.string().min(2, 'First name is required').max(100),
  lastName: z.string().min(2, 'Last name is required').max(100),
  dateOfBirth: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
  bloodGroup: z.string().optional(),
  religion: z.string().optional(),
  nationality: z.string().default('Bangladeshi'),
  birthCertificateNo: z.string().optional(),
  nationalIdNo: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  presentAddress: z.string().min(5, 'Present address is required'),
  permanentAddress: z.string().optional(),
  photoUrl: z.string().url().optional(),
  previousSchoolName: z.string().optional(),
  previousSchoolTcNo: z.string().optional(),
  vaccineStatus: z.string().optional(),
  medicalConditions: z.string().optional(),
  emergencyContactName: z.string().optional(),
  emergencyContactPhone: z.string().optional(),
  emergencyContactRelation: z.string().optional(),

  // Enrollment fields
  sessionId: z.string().uuid('Valid Session ID required'),
  classId: z.string().uuid('Valid Class ID required'),
  sectionId: z.string().uuid('Valid Section ID required'),
  rollNumber: z.number().int().positive().optional(),

  // Primary Guardian
  guardian: guardianSchema,
});
export type CreateStudentDto = z.infer<typeof createStudentSchema>;

export const updateStudentSchema = z.object({
  firstName: z.string().min(2).max(100).optional(),
  lastName: z.string().min(2).max(100).optional(),
  dateOfBirth: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  bloodGroup: z.string().optional(),
  religion: z.string().optional(),
  nationality: z.string().optional(),
  birthCertificateNo: z.string().optional(),
  nationalIdNo: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  presentAddress: z.string().optional(),
  permanentAddress: z.string().optional(),
  photoUrl: z.string().url().optional(),
  previousSchoolName: z.string().optional(),
  previousSchoolTcNo: z.string().optional(),
  vaccineStatus: z.string().optional(),
  medicalConditions: z.string().optional(),
  emergencyContactName: z.string().optional(),
  emergencyContactPhone: z.string().optional(),
  emergencyContactRelation: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'TRANSFERRED', 'PASSED_OUT', 'SUSPENDED']).optional(),
});
export type UpdateStudentDto = z.infer<typeof updateStudentSchema>;

export const createDocumentSchema = z.object({
  title: z.string().min(2, 'Document title is required'),
  type: z.enum(['BIRTH_CERTIFICATE', 'TC', 'NID', 'MARKSHEET', 'MEDICAL', 'OTHER']),
  fileUrl: z.string().url('Valid file URL required'),
  fileSize: z.number().int().optional(),
  mimeType: z.string().optional(),
});
export type CreateDocumentDto = z.infer<typeof createDocumentSchema>;

export const createDisciplinaryRecordSchema = z.object({
  title: z.string().min(2, 'Record title is required'),
  description: z.string().min(5, 'Description is required'),
  actionTaken: z.string().optional(),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
});
export type CreateDisciplinaryRecordDto = z.infer<typeof createDisciplinaryRecordSchema>;

export const bulkImportStudentsSchema = z.object({
  sessionId: z.string().uuid(),
  classId: z.string().uuid(),
  sectionId: z.string().uuid(),
  students: z.array(
    z.object({
      firstName: z.string().min(1),
      lastName: z.string().min(1),
      gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
      dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}/),
      rollNumber: z.number().int().positive(),
      phone: z.string().optional(),
      presentAddress: z.string().min(1),
      fatherName: z.string().min(1),
      fatherPhone: z.string().min(1),
    }),
  ).min(1, 'At least one student record is required for bulk import'),
});
export type BulkImportStudentsDto = z.infer<typeof bulkImportStudentsSchema>;

