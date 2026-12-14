import { z } from 'zod';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@smart-campus/shared';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const studentAttendanceStatusSchema = z.enum([
  'PRESENT',
  'ABSENT',
  'LATE',
  'HALF_DAY',
  'LEAVE',
  'HOLIDAY',
]);

export const staffAttendanceStatusSchema = z.enum([
  'PRESENT',
  'ABSENT',
  'LATE',
  'HALF_DAY',
  'ON_LEAVE',
  'HOLIDAY',
]);

export const studentAttendanceItemSchema = z
  .object({
    studentId: z.string().uuid('studentId must be a valid UUID'),
    status: studentAttendanceStatusSchema,
    remarks: z.string().max(255).optional(),
  })
  .strict();

export const bulkMarkStudentAttendanceSchema = z
  .object({
    sectionId: z.string().uuid('sectionId must be a valid UUID'),
    date: z.string().regex(DATE_REGEX, 'date must be in YYYY-MM-DD format'),
    period: z.string().min(1).max(50).default('DAILY').optional(),
    records: z
      .array(studentAttendanceItemSchema)
      .min(1, 'At least one student record is required')
      .max(200, 'Cannot mark more than 200 students per batch'),
    overrideReason: z.string().min(3).max(500).optional(),
  })
  .strict();

export type BulkMarkStudentAttendanceDto = z.infer<typeof bulkMarkStudentAttendanceSchema>;

export const generateQrTokenSchema = z
  .object({
    sectionId: z.string().uuid('sectionId must be a valid UUID'),
    date: z.string().regex(DATE_REGEX, 'date must be in YYYY-MM-DD format').optional(),
    period: z.string().min(1).max(50).default('DAILY').optional(),
  })
  .strict();

export type GenerateQrTokenDto = z.infer<typeof generateQrTokenSchema>;

export const scanQrAttendanceSchema = z
  .object({
    token: z.string().min(10, 'Invalid QR token format'),
    studentId: z.string().uuid('studentId must be a valid UUID'),
    scannedBy: z.enum(['STUDENT', 'TEACHER']).default('STUDENT').optional(),
  })
  .strict();

export type ScanQrAttendanceDto = z.infer<typeof scanQrAttendanceSchema>;

export const idCardScanAttendanceSchema = z
  .object({
    code: z.string().trim().min(1, 'Scanned ID card code is required').max(255),
    date: z.string().regex(DATE_REGEX, 'date must be in YYYY-MM-DD format').optional(),
    period: z.string().min(1).max(50).default('DAILY').optional(),
    status: z.enum(['PRESENT', 'LATE']).default('PRESENT').optional(),
  })
  .strict();

export type IdCardScanAttendanceDto = z.infer<typeof idCardScanAttendanceSchema>;

export const staffRoleFilterSchema = z.enum(['ALL', 'TEACHER', 'ACCOUNTANT', 'LIBRARIAN']);

export const staffAttendanceSchema = z
  .object({
    teacherId: z.string().uuid('teacherId must be a valid UUID').optional(),
    userId: z.string().uuid('userId must be a valid UUID').optional(),
    date: z.string().regex(DATE_REGEX, 'date must be in YYYY-MM-DD format'),
    status: staffAttendanceStatusSchema,
    checkInTime: z.string().datetime().optional(),
    checkOutTime: z.string().datetime().optional(),
    remarks: z.string().max(255).optional(),
    overrideReason: z.string().min(3).max(500).optional(),
  })
  .strict()
  .refine((d) => Boolean(d.teacherId || d.userId), {
    message: 'Either teacherId or userId is required',
  });

export type StaffAttendanceDto = z.infer<typeof staffAttendanceSchema>;

export const bulkStaffAttendanceItemSchema = z
  .object({
    teacherId: z.string().uuid('teacherId must be a valid UUID').optional(),
    userId: z.string().uuid('userId must be a valid UUID').optional(),
    status: staffAttendanceStatusSchema,
    checkInTime: z.string().datetime().optional(),
    checkOutTime: z.string().datetime().optional(),
    remarks: z.string().max(255).optional(),
  })
  .strict()
  .refine((d) => Boolean(d.teacherId || d.userId), {
    message: 'Either teacherId or userId is required',
  });

export const bulkStaffAttendanceSchema = z
  .object({
    date: z.string().regex(DATE_REGEX, 'date must be in YYYY-MM-DD format'),
    records: z
      .array(bulkStaffAttendanceItemSchema)
      .min(1, 'At least one staff record is required')
      .max(200, 'Cannot mark more than 200 staff per batch'),
    overrideReason: z.string().min(3).max(500).optional(),
  })
  .strict();

export type BulkStaffAttendanceDto = z.infer<typeof bulkStaffAttendanceSchema>;

export const staffRosterQuerySchema = z
  .object({
    date: z.string().regex(DATE_REGEX, 'date must be in YYYY-MM-DD format').optional(),
    role: staffRoleFilterSchema.default('ALL').optional(),
  })
  .strict();

export type StaffRosterQueryDto = z.infer<typeof staffRosterQuerySchema>;

export const staffSummaryQuerySchema = z
  .object({
    month: z
      .string()
      .regex(/^\d{4}-\d{2}$/, 'month must be in YYYY-MM format')
      .optional(),
    from: z.string().regex(DATE_REGEX, 'from must be in YYYY-MM-DD format').optional(),
    to: z.string().regex(DATE_REGEX, 'to must be in YYYY-MM-DD format').optional(),
    role: staffRoleFilterSchema.default('ALL').optional(),
  })
  .strict();

export type StaffSummaryQueryDto = z.infer<typeof staffSummaryQuerySchema>;

export const myStaffAttendanceQuerySchema = z
  .object({
    month: z
      .string()
      .regex(/^\d{4}-\d{2}$/, 'month must be in YYYY-MM format')
      .optional(),
    from: z.string().regex(DATE_REGEX, 'from must be in YYYY-MM-DD format').optional(),
    to: z.string().regex(DATE_REGEX, 'to must be in YYYY-MM-DD format').optional(),
    status: staffAttendanceStatusSchema.optional(),
  })
  .strict();

export type MyStaffAttendanceQueryDto = z.infer<typeof myStaffAttendanceQuerySchema>;

export const staffCalendarQuerySchema = z
  .object({
    teacherId: z.string().uuid('teacherId must be a valid UUID').optional(),
    userId: z.string().uuid('userId must be a valid UUID').optional(),
    month: z
      .string()
      .regex(/^\d{4}-\d{2}$/, 'month must be in YYYY-MM format')
      .optional(),
  })
  .strict()
  .refine((d) => Boolean(d.teacherId || d.userId), {
    message: 'Either teacherId or userId is required',
  });

export type StaffCalendarQueryDto = z.infer<typeof staffCalendarQuerySchema>;

export const grantStaffLeaveSchema = z
  .object({
    teacherId: z.string().uuid('teacherId must be a valid UUID').optional(),
    userId: z.string().uuid('userId must be a valid UUID').optional(),
    startDate: z.string().regex(DATE_REGEX, 'startDate must be in YYYY-MM-DD format'),
    endDate: z.string().regex(DATE_REGEX, 'endDate must be in YYYY-MM-DD format'),
    status: z.enum(['ON_LEAVE', 'HOLIDAY']).default('ON_LEAVE').optional(),
    reason: z.string().trim().max(255).optional(),
  })
  .strict()
  .refine((d) => Boolean(d.teacherId || d.userId), {
    message: 'Either teacherId or userId is required',
  })
  .refine((d) => d.startDate <= d.endDate, {
    message: 'startDate must be before or equal to endDate',
    path: ['endDate'],
  });

export type GrantStaffLeaveDto = z.infer<typeof grantStaffLeaveSchema>;

export const swapStaffDaySchema = z
  .object({
    teacherId: z.string().uuid('teacherId must be a valid UUID').optional(),
    userId: z.string().uuid('userId must be a valid UUID').optional(),
    sourceDate: z.string().regex(DATE_REGEX, 'sourceDate must be in YYYY-MM-DD format'),
    targetDate: z.string().regex(DATE_REGEX, 'targetDate must be in YYYY-MM-DD format'),
    sourceNewStatus: staffAttendanceStatusSchema,
    targetNewStatus: staffAttendanceStatusSchema,
    reason: z.string().trim().max(255).optional(),
  })
  .strict()
  .refine((d) => Boolean(d.teacherId || d.userId), {
    message: 'Either teacherId or userId is required',
  })
  .refine((d) => d.sourceDate !== d.targetDate, {
    message: 'sourceDate and targetDate must be different dates',
    path: ['targetDate'],
  });

export type SwapStaffDayDto = z.infer<typeof swapStaffDaySchema>;

export const studentCalendarQuerySchema = z
  .object({
    studentId: z.string().uuid('studentId must be a valid UUID').optional(),
    month: z
      .string()
      .regex(/^\d{4}-\d{2}$/, 'month must be in YYYY-MM format')
      .optional(),
    status: studentAttendanceStatusSchema.optional(),
  })
  .strict();

export type StudentCalendarQueryDto = z.infer<typeof studentCalendarQuerySchema>;

export const markStudentDaySchema = z
  .object({
    studentId: z.string().uuid('studentId must be a valid UUID'),
    date: z.string().regex(DATE_REGEX, 'date must be in YYYY-MM-DD format'),
    status: studentAttendanceStatusSchema,
    remarks: z.string().trim().max(255).optional(),
    overrideReason: z.string().min(3).max(500).optional(),
  })
  .strict();

export type MarkStudentDayDto = z.infer<typeof markStudentDaySchema>;

export const grantStudentLeaveSchema = z
  .object({
    studentId: z.string().uuid('studentId must be a valid UUID'),
    startDate: z.string().regex(DATE_REGEX, 'startDate must be in YYYY-MM-DD format'),
    endDate: z.string().regex(DATE_REGEX, 'endDate must be in YYYY-MM-DD format'),
    status: z.enum(['LEAVE', 'HOLIDAY']).default('LEAVE').optional(),
    reason: z.string().trim().max(255).optional(),
  })
  .strict()
  .refine((d) => d.startDate <= d.endDate, {
    message: 'startDate must be before or equal to endDate',
    path: ['endDate'],
  });

export type GrantStudentLeaveDto = z.infer<typeof grantStudentLeaveSchema>;

export const swapStudentDaySchema = z
  .object({
    studentId: z.string().uuid('studentId must be a valid UUID'),
    sourceDate: z.string().regex(DATE_REGEX, 'sourceDate must be in YYYY-MM-DD format'),
    targetDate: z.string().regex(DATE_REGEX, 'targetDate must be in YYYY-MM-DD format'),
    sourceNewStatus: studentAttendanceStatusSchema,
    targetNewStatus: studentAttendanceStatusSchema,
    reason: z.string().trim().max(255).optional(),
  })
  .strict()
  .refine((d) => d.sourceDate !== d.targetDate, {
    message: 'sourceDate and targetDate must be different dates',
    path: ['targetDate'],
  });

export type SwapStudentDayDto = z.infer<typeof swapStudentDaySchema>;

export const createLeaveRequestSchema = z
  .object({
    leaveTypeCode: z.string().min(2).max(50).toUpperCase(),
    startDate: z.string().regex(DATE_REGEX, 'startDate must be in YYYY-MM-DD format'),
    endDate: z.string().regex(DATE_REGEX, 'endDate must be in YYYY-MM-DD format'),
    reason: z.string().min(3, 'Reason must be at least 3 characters').max(500),
  })
  .strict()
  .refine((data) => data.startDate <= data.endDate, {
    message: 'startDate must be before or equal to endDate',
    path: ['endDate'],
  });

export type CreateLeaveRequestDto = z.infer<typeof createLeaveRequestSchema>;

export const reviewLeaveRequestSchema = z
  .object({
    status: z.enum(['APPROVED', 'REJECTED']),
    reviewNote: z.string().max(500).optional(),
  })
  .strict();

export type ReviewLeaveRequestDto = z.infer<typeof reviewLeaveRequestSchema>;

const WEEKDAY_ENUM = z.enum([
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
]);

const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const updateAttendanceSettingSchema = z
  .object({
    weeklyOffDays: z.array(WEEKDAY_ENUM).min(0).optional(),
    defaultShiftStart: z
      .string()
      .regex(TIME_HHMM_REGEX, 'defaultShiftStart must be HH:MM')
      .optional(),
    defaultShiftEnd: z.string().regex(TIME_HHMM_REGEX, 'defaultShiftEnd must be HH:MM').optional(),
    editLockWindowMinutes: z.coerce.number().int().min(15).max(43200).optional(),
    qrValiditySeconds: z.coerce.number().int().min(15).max(300).optional(),
    enablePeriodAttendance: z.boolean().optional(),
    enableAbsentSms: z.boolean().optional(),
    absentSmsTemplateCode: z.string().min(2).max(100).optional(),
  })
  .strict();

export type UpdateAttendanceSettingDto = z.infer<typeof updateAttendanceSettingSchema>;

export const upsertStaffScheduleSchema = z
  .object({
    teacherId: z.string().uuid('teacherId must be a valid UUID').optional(),
    userId: z.string().uuid('userId must be a valid UUID').optional(),
    shiftName: z.string().trim().min(1).max(100).default('General Shift'),
    startTime: z.string().regex(TIME_HHMM_REGEX, 'startTime must be HH:MM (24h format)'),
    endTime: z.string().regex(TIME_HHMM_REGEX, 'endTime must be HH:MM (24h format)'),
    weeklyOffDays: z.array(WEEKDAY_ENUM).default(['FRIDAY']),
    useInstitutionOffDays: z.boolean().default(false),
  })
  .strict()
  .refine((d) => Boolean(d.teacherId || d.userId), {
    message: 'Either teacherId or userId is required',
  });

export type UpsertStaffScheduleDto = z.infer<typeof upsertStaffScheduleSchema>;

export const upsertSectionShiftSchema = z
  .object({
    sectionId: z.string().uuid('sectionId must be a valid UUID'),
    shiftName: z.string().trim().min(1).max(100),
    startTime: z.string().regex(TIME_HHMM_REGEX, 'startTime must be HH:MM (24h format)'),
    endTime: z.string().regex(TIME_HHMM_REGEX, 'endTime must be HH:MM (24h format)'),
  })
  .strict()
  .refine((d) => d.startTime < d.endTime, {
    message: 'startTime must be earlier than endTime',
    path: ['endTime'],
  });

export type UpsertSectionShiftDto = z.infer<typeof upsertSectionShiftSchema>;

export const createHolidaySchema = z
  .object({
    name: z.string().min(2).max(150),
    startDate: z.string().regex(DATE_REGEX, 'startDate must be in YYYY-MM-DD format'),
    endDate: z.string().regex(DATE_REGEX, 'endDate must be in YYYY-MM-DD format'),
    description: z.string().max(255).optional(),
    isRecurring: z.boolean().default(false).optional(),
  })
  .strict()
  .refine((data) => data.startDate <= data.endDate, {
    message: 'startDate must be before or equal to endDate',
    path: ['endDate'],
  });

export type CreateHolidayDto = z.infer<typeof createHolidaySchema>;

export const dailyReportQuerySchema = z
  .object({
    date: z.string().regex(DATE_REGEX, 'date must be in YYYY-MM-DD format'),
    sectionId: z.string().uuid().optional(),
    levelId: z.string().uuid().optional(),
  })
  .strict();

export type DailyReportQueryDto = z.infer<typeof dailyReportQuerySchema>;

export const monthlyReportQuerySchema = z
  .object({
    year: z.coerce.number().int().min(2000).max(2100),
    month: z.coerce.number().int().min(1).max(12),
    sectionId: z.string().uuid('sectionId must be a valid UUID'),
  })
  .strict();

export type MonthlyReportQueryDto = z.infer<typeof monthlyReportQuerySchema>;

export const studentPercentageQuerySchema = z
  .object({
    studentId: z.string().uuid('studentId must be a valid UUID'),
    startDate: z.string().regex(DATE_REGEX).optional(),
    endDate: z.string().regex(DATE_REGEX).optional(),
  })
  .strict();

export type StudentPercentageQueryDto = z.infer<typeof studentPercentageQuerySchema>;

export const sectionSummaryQuerySchema = z
  .object({
    sectionId: z.string().uuid('sectionId must be a valid UUID'),
    startDate: z.string().regex(DATE_REGEX, 'startDate must be YYYY-MM-DD'),
    endDate: z.string().regex(DATE_REGEX, 'endDate must be YYYY-MM-DD'),
    page: z.coerce.number().int().min(1).default(1).optional(),
    limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE).optional(),
  })
  .strict()
  .refine((data) => data.startDate <= data.endDate, {
    message: 'startDate must be before or equal to endDate',
    path: ['endDate'],
  });

export type SectionSummaryQueryDto = z.infer<typeof sectionSummaryQuerySchema>;

export const institutionAttendanceOverviewQuerySchema = z
  .object({
    scope: z.enum(['today', 'month']).default('month').optional(),
    date: z.string().regex(DATE_REGEX, 'date must be YYYY-MM-DD').optional(),
    month: z
      .string()
      .regex(/^\d{4}-\d{2}$/, 'month must be YYYY-MM')
      .optional(),
  })
  .strict();

export type InstitutionAttendanceOverviewQueryDto = z.infer<
  typeof institutionAttendanceOverviewQuerySchema
>;
