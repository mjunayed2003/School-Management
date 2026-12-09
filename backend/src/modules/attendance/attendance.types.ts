export type StudentAttendanceStatus =
  'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'LEAVE' | 'HOLIDAY';

export type AttendanceMarkMethod = 'MANUAL' | 'QR_STUDENT' | 'QR_TEACHER' | 'SYSTEM_HOLIDAY';

export type StaffAttendanceStatus =
  'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE' | 'HOLIDAY';

export type LeaveRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface AttendanceSettingModel {
  id: string;
  tenantId: string;
  weeklyOffDays: string[];
  defaultShiftStart: string;
  defaultShiftEnd: string;
  editLockWindowMinutes: number;
  qrValiditySeconds: number;
  enablePeriodAttendance: boolean;
  enableAbsentSms: boolean;
  absentSmsTemplateCode: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface StudentAttendanceItem {
  studentId: string;
  status: StudentAttendanceStatus;
  remarks?: string | undefined;
}

export interface BulkMarkStudentAttendanceInput {
  sectionId: string;
  date: string; // YYYY-MM-DD
  period?: string | undefined; // default "DAILY"
  records: StudentAttendanceItem[];
  overrideReason?: string | undefined;
}

export interface MarkStudentAttendanceResult {
  markedCount: number;
  updatedCount: number;
  absentCount: number;
  absentNotificationDispatchedCount: number;
  records: {
    id: string;
    studentId: string;
    status: StudentAttendanceStatus;
    period: string;
    isLocked: boolean;
  }[];
}

export interface QrTokenPayload {
  tenantId: string;
  sectionId: string;
  date: string;
  period: string;
  window: number;
  exp: number;
  nonce: string;
}

export interface QrScanResult {
  success: boolean;
  studentId: string;
  sectionId: string;
  date: string;
  period: string;
  status: StudentAttendanceStatus;
  markedMethod: AttendanceMarkMethod;
  scannedAt: string;
}

export interface StaffAttendanceItemInput {
  teacherId: string;
  date: string; // YYYY-MM-DD
  status: StaffAttendanceStatus;
  checkInTime?: string | undefined;
  checkOutTime?: string | undefined;
  remarks?: string | undefined;
  overrideReason?: string | undefined;
}

export interface StaffLeaveRequestInput {
  leaveTypeCode: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  reason: string;
}

export interface ReviewLeaveRequestInput {
  status: 'APPROVED' | 'REJECTED';
  reviewNote?: string | undefined;
}

export interface DailyAttendanceReport {
  date: string;
  tenantId: string;
  sectionId?: string | undefined;
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  halfDayCount: number;
  leaveCount: number;
  holidayCount: number;
  attendancePercentage: number;
}

export interface MonthlyAttendanceReport {
  year: number;
  month: number;
  sectionId: string;
  totalSchoolDays: number;
  daysSummary: {
    date: string;
    isWorkingDay: boolean;
    holidayReason?: string | undefined;
    present: number;
    absent: number;
    late: number;
    leave: number;
  }[];
}

export interface StudentAttendancePercentageReport {
  studentId: string;
  studentCode: string;
  nameEn: string;
  nameBn: string;
  startDate: string;
  endDate: string;
  totalWorkingDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  leaveDays: number;
  attendancePercentage: number;
}

export interface SectionSummaryReport {
  sectionId: string;
  sectionName: string;
  startDate: string;
  endDate: string;
  totalWorkingDays: number;
  totalStudents: number;
  averageAttendancePercentage: number;
  students: {
    studentId: string;
    studentCode: string;
    nameEn: string;
    nameBn: string;
    rollNumber?: string | undefined;
    presentDays: number;
    absentDays: number;
    lateDays: number;
    leaveDays: number;
    attendancePercentage: number;
  }[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
