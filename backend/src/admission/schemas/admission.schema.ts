import { z } from 'zod';

export const createCircularSchema = z.object({
  sessionId: z.string().uuid('Valid Session ID is required'),
  title: z.string().min(3, 'Circular title is required').max(200),
  applicationFee: z.number().min(0).default(0),
  startDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  endDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  examDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
  instructions: z.string().optional(),
});
export type CreateCircularDto = z.infer<typeof createCircularSchema>;

export const submitApplicationSchema = z.object({
  circularId: z.string().uuid('Valid Circular ID is required'),
  applicantName: z.string().min(2, 'Applicant name is required').max(150),
  targetClassId: z.string().uuid('Valid Target Class ID is required'),
  dateOfBirth: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
  religion: z.string().optional(),
  bloodGroup: z.string().optional(),
  fatherName: z.string().min(2, 'Father name is required').max(150),
  fatherPhone: z.string().min(10, 'Valid father phone is required'),
  fatherNid: z.string().optional(),
  motherName: z.string().min(2, 'Mother name is required').max(150),
  motherPhone: z.string().optional(),
  motherNid: z.string().optional(),
  presentAddress: z.string().min(5, 'Present address is required'),
  permanentAddress: z.string().optional(),
  quota: z.enum(['GENERAL', 'FREEDOM_FIGHTER', 'CATCHMENT', 'STAFF', 'DISABILITY']).default('GENERAL'),
});
export type SubmitApplicationDto = z.infer<typeof submitApplicationSchema>;

export const payApplicationFeeSchema = z.object({
  paymentTxnId: z.string().min(4, 'Transaction reference/ID is required'),
  paymentMethod: z.string().default('bKash'),
});
export type PayApplicationFeeDto = z.infer<typeof payApplicationFeeSchema>;

export const enterMarksSchema = z.object({
  scores: z.array(
    z.object({
      applicationId: z.string().uuid(),
      examMarks: z.number().min(0).max(100),
    }),
  ).min(1, 'At least one student score required'),
});
export type EnterMarksDto = z.infer<typeof enterMarksSchema>;

export const processMeritListSchema = z.object({
  totalSeats: z.number().int().positive('Total available seats required'),
  targetClassId: z.string().uuid().optional(),
  freedomFighterQuotaPct: z.number().min(0).max(100).default(5), // 5% quota
  catchmentQuotaPct: z.number().min(0).max(100).default(40), // 40% catchment area
  staffQuotaPct: z.number().min(0).max(100).default(2), // 2% staff quota
});
export type ProcessMeritListDto = z.infer<typeof processMeritListSchema>;

export const convertApplicationSchema = z.object({
  sectionId: z.string().uuid('Valid Section ID is required'),
  rollNumber: z.number().int().positive().optional(),
});
export type ConvertApplicationDto = z.infer<typeof convertApplicationSchema>;

