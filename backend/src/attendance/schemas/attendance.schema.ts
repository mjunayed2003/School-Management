import { z } from 'zod';

export const AttendanceStatusEnum = z.enum([
  'PRESENT',
  'ABSENT',
  'LATE',
  'HALF_DAY',
  'LEAVE',
]);

export const AttendanceSourceEnum = z.enum([
  'MANUAL',
  'QR_CODE',
  'BIOMETRIC_DEVICE',
  'FACE_RECOGNITION',
]);

export const DeviceTypeEnum = z.enum([
  'ZKTECO',
  'RFID_READER',
  'FACE_TERMINAL',
]);

export const HolidayTypeEnum = z.enum([
  'GOVERNMENT',
  'RELIGIOUS',
  'INSTITUTIONAL',
  'WEEKEND',
]);

// 1. Bulk Student Attendance (Fast Teacher UI)
export const bulkStudentAttendanceSchema = z.object({
  sessionId: z.string().uuid(),
  classId: z.string().uuid(),
  sectionId: z.string().uuid(),
  date: z.string().min(10, 'Valid date required (YYYY-MM-DD)'),
  defaultStatus: AttendanceStatusEnum.default('PRESENT'),
  source: AttendanceSourceEnum.default('MANUAL'),
  overrides: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        status: AttendanceStatusEnum,
        lateMinutes: z.number().int().min(0).optional(),
        remarks: z.string().max(255).optional(),
      }),
    )
    .default([]),
});
export type BulkStudentAttendanceDto = z.infer<typeof bulkStudentAttendanceSchema>;

// 2. Staff Attendance
export const bulkStaffAttendanceSchema = z.object({
  date: z.string().min(10, 'Valid date required (YYYY-MM-DD)'),
  source: AttendanceSourceEnum.default('MANUAL'),
  records: z.array(
    z.object({
      staffId: z.string().uuid(),
      status: AttendanceStatusEnum,
      inTime: z.string().datetime().optional(),
      outTime: z.string().datetime().optional(),
      lateMinutes: z.number().int().min(0).optional(),
      earlyLeaveMinutes: z.number().int().min(0).optional(),
      remarks: z.string().max(255).optional(),
    }),
  ),
});
export type BulkStaffAttendanceDto = z.infer<typeof bulkStaffAttendanceSchema>;

// 3. Subject-wise Attendance
export const bulkSubjectAttendanceSchema = z.object({
  classId: z.string().uuid(),
  sectionId: z.string().uuid(),
  subjectId: z.string().uuid(),
  date: z.string().min(10, 'Valid date required (YYYY-MM-DD)'),
  periodNo: z.number().int().min(1).max(12),
  records: z.array(
    z.object({
      studentId: z.string().uuid(),
      status: AttendanceStatusEnum,
      remarks: z.string().max(255).optional(),
    }),
  ),
});
export type BulkSubjectAttendanceDto = z.infer<typeof bulkSubjectAttendanceSchema>;

// 4. Biometric Device Registration
export const registerBiometricDeviceSchema = z.object({
  name: z.string().min(2).max(100),
  deviceType: DeviceTypeEnum.default('ZKTECO'),
  deviceIdentifier: z.string().min(2).max(100),
  apiKey: z.string().min(8).max(128),
  location: z.string().max(255).optional(),
});
export type RegisterBiometricDeviceDto = z.infer<typeof registerBiometricDeviceSchema>;

// 5. Biometric Webhook Punch Ingestion
export const biometricPunchWebhookSchema = z.object({
  deviceIdentifier: z.string(),
  apiKey: z.string(),
  punches: z.array(
    z.object({
      cardOrUserId: z.string().min(1),
      punchTime: z.string().datetime(),
      punchType: z.enum(['IN', 'OUT', 'AUTO']).default('AUTO'),
    }),
  ),
});
export type BiometricPunchWebhookDto = z.infer<typeof biometricPunchWebhookSchema>;

// 6. Holiday Management
export const createHolidaySchema = z.object({
  sessionId: z.string().uuid(),
  title: z.string().min(2).max(100),
  startDate: z.string().min(10),
  endDate: z.string().min(10),
  type: HolidayTypeEnum.default('INSTITUTIONAL'),
  description: z.string().max(255).optional(),
});
export type CreateHolidayDto = z.infer<typeof createHolidaySchema>;

// 7. Automated Absent SMS Dispatch
export const triggerAbsentSmsSchema = z.object({
  date: z.string().min(10),
  sessionId: z.string().uuid().optional(),
  classId: z.string().uuid().optional(),
  sectionId: z.string().uuid().optional(),
});
export type TriggerAbsentSmsDto = z.infer<typeof triggerAbsentSmsSchema>;

