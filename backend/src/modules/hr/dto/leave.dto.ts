import { z } from 'zod';

export const createLeaveTypeSchema = z.object({
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(100),
  nameBn: z.string().max(100).optional(),
  daysPerYear: z.number().int().min(1).max(365),
  isPaid: z.boolean().default(true),
  carryForwardMaxDays: z.number().int().min(0).max(100).default(0),
  requiresAttachment: z.boolean().default(false),
  accrualFrequency: z.enum(['ANNUAL', 'MONTHLY', 'QUARTERLY']).default('ANNUAL'),
  allowedGender: z.enum(['ALL', 'MALE', 'FEMALE']).default('ALL'),
  isActive: z.boolean().default(true),
});

export type CreateLeaveTypeDto = z.infer<typeof createLeaveTypeSchema>;

export const updateLeaveTypeSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  nameBn: z.string().max(100).optional(),
  daysPerYear: z.number().int().min(1).max(365).optional(),
  isPaid: z.boolean().optional(),
  carryForwardMaxDays: z.number().int().min(0).max(100).optional(),
  requiresAttachment: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export type UpdateLeaveTypeDto = z.infer<typeof updateLeaveTypeSchema>;

export const allocateLeaveBalanceSchema = z.object({
  staffProfileId: z.string().uuid(),
  leaveTypeId: z.string().uuid(),
  year: z.number().int().min(2020).max(2100),
  allocatedDays: z.number().int().min(1).max(365),
});

export type AllocateLeaveBalanceDto = z.infer<typeof allocateLeaveBalanceSchema>;

export const applyLeaveSchema = z.object({
  leaveTypeId: z.string().uuid(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'startDate must be YYYY-MM-DD'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'endDate must be YYYY-MM-DD'),
  reason: z.string().min(3).max(1000),
  contactDuringLeave: z.string().max(100).optional(),
  attachmentUrl: z.string().max(500).optional(),
});

export type ApplyLeaveDto = z.infer<typeof applyLeaveSchema>;

export const reviewLeaveStepSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  remarks: z.string().max(1000).optional(),
});

export type ReviewLeaveStepDto = z.infer<typeof reviewLeaveStepSchema>;

export const leaveQuerySchema = z.object({
  staffProfileId: z.string().uuid().optional(),
  status: z
    .enum(['DRAFT', 'SUBMITTED', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED'])
    .optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type LeaveQueryDto = z.infer<typeof leaveQuerySchema>;
