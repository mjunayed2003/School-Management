import { z } from 'zod';
import { BranchStatus } from '@prisma/client';

export const createBranchSchema = z
  .object({
    nameBn: z.string().trim().min(2, 'Bangla name is required').max(255),
    nameEn: z.string().trim().min(2, 'English name is required').max(255),
    code: z
      .string()
      .trim()
      .min(2)
      .max(50)
      .regex(/^[A-Z0-9_-]+$/i, 'Code must be alphanumeric, hyphen, or underscore'),
    address: z.record(z.string(), z.unknown()).optional().nullable(),
    status: z.nativeEnum(BranchStatus).optional().default(BranchStatus.ACTIVE),
    headUserId: z.string().uuid().optional().nullable(),
  })
  .strict();

export type CreateBranchDto = z.input<typeof createBranchSchema>;

export const updateBranchSchema = createBranchSchema.partial().strict();
export type UpdateBranchDto = z.input<typeof updateBranchSchema>;

export const switchBranchSchema = z
  .object({
    targetBranchId: z.string().uuid('targetBranchId must be a valid UUID'),
  })
  .strict();

export type SwitchBranchDto = z.input<typeof switchBranchSchema>;

export const transferStudentSchema = z
  .object({
    studentId: z.string().uuid('studentId must be a valid UUID'),
    fromBranchId: z.string().uuid('fromBranchId must be a valid UUID'),
    toBranchId: z.string().uuid('toBranchId must be a valid UUID'),
    reason: z.string().trim().min(3, 'Transfer reason is required').max(1000),
    carryOverDues: z.boolean().optional().default(true),
  })
  .strict();

export type TransferStudentDto = z.input<typeof transferStudentSchema>;

export const assignTeacherBranchSchema = z
  .object({
    teacherId: z.string().uuid('teacherId must be a valid UUID'),
    branchId: z.string().uuid('branchId must be a valid UUID'),
    isPrimary: z.boolean().optional().default(false),
    roleDescription: z.string().trim().max(150).optional().nullable(),
  })
  .strict();

export type AssignTeacherBranchDto = z.input<typeof assignTeacherBranchSchema>;
