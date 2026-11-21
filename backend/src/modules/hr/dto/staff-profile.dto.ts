import { z } from 'zod';

export const createStaffProfileSchema = z.object({
  userId: z.string().uuid().optional(),
  teacherId: z.string().uuid().optional(),
  employeeId: z.string().min(1).max(50),
  employmentType: z
    .enum(['PERMANENT', 'PROBATION', 'CONTRACTUAL', 'PART_TIME', 'GUEST', 'INTERN'])
    .default('PROBATION'),
  department: z.string().min(1).max(100),
  designation: z.string().min(1).max(100),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'joiningDate must be YYYY-MM-DD'),
  confirmationDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'confirmationDate must be YYYY-MM-DD')
    .optional(),
  status: z
    .enum(['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'RESIGNED', 'TERMINATED', 'RETIRED'])
    .default('ACTIVE'),
  workEmail: z.string().email().max(120).optional(),
  workPhone: z.string().max(50).optional(),
  emergencyContact: z.string().max(500).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type CreateStaffProfileDto = z.infer<typeof createStaffProfileSchema>;

export const updateStaffProfileSchema = z.object({
  employmentType: z
    .enum(['PERMANENT', 'PROBATION', 'CONTRACTUAL', 'PART_TIME', 'GUEST', 'INTERN'])
    .optional(),
  department: z.string().min(1).max(100).optional(),
  designation: z.string().min(1).max(100).optional(),
  confirmationDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  status: z
    .enum(['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'RESIGNED', 'TERMINATED', 'RETIRED'])
    .optional(),
  workEmail: z.string().email().max(120).optional(),
  workPhone: z.string().max(50).optional(),
  emergencyContact: z.string().max(500).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type UpdateStaffProfileDto = z.infer<typeof updateStaffProfileSchema>;

export const createServiceRecordSchema = z.object({
  recordType: z.enum([
    'JOINING',
    'PROMOTION',
    'TRANSFER',
    'INCREMENT',
    'DESIGNATION_CHANGE',
    'CONFIRMATION',
    'DISCIPLINARY',
    'SUSPENSION',
    'RESIGNATION',
    'RETIREMENT',
  ]),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'effectiveDate must be YYYY-MM-DD'),
  previousDesignation: z.string().max(100).optional(),
  newDesignation: z.string().max(100).optional(),
  previousDepartment: z.string().max(100).optional(),
  newDepartment: z.string().max(100).optional(),
  previousSalaryMinorUnits: z.string().regex(/^\d+$/).optional(),
  newSalaryMinorUnits: z.string().regex(/^\d+$/).optional(),
  reason: z.string().max(1000).optional(),
  referenceNumber: z.string().max(100).optional(),
});

export type CreateServiceRecordDto = z.infer<typeof createServiceRecordSchema>;

export const staffProfileQuerySchema = z.object({
  department: z.string().optional(),
  designation: z.string().optional(),
  status: z
    .enum(['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'RESIGNED', 'TERMINATED', 'RETIRED'])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type StaffProfileQueryDto = z.infer<typeof staffProfileQuerySchema>;
