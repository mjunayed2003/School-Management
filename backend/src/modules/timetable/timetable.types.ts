export type DayOfWeek =
  'SUNDAY' | 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY';

export type RoomType = 'CLASSROOM' | 'LAB' | 'AUDITORIUM' | 'WORKSHOP';

export type TimetableStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type SubstituteStatus = 'ASSIGNED' | 'COMPLETED' | 'CANCELLED';

export interface SoftConstraintWeights {
  teacherMaxPeriodsPerDayWeight: number; // default: 10
  maxPeriodsPerDayThreshold: number; // default: 5
  noGapsWeight: number; // default: 5
  labInLabRoomWeight: number; // default: 20
  consecutiveForPracticalsWeight: number; // default: 15
  spreadAcrossDaysWeight: number; // default: 5
}

export const DEFAULT_SOFT_WEIGHTS: SoftConstraintWeights = {
  teacherMaxPeriodsPerDayWeight: 10,
  maxPeriodsPerDayThreshold: 5,
  noGapsWeight: 5,
  labInLabRoomWeight: 20,
  consecutiveForPracticalsWeight: 15,
  spreadAcrossDaysWeight: 5,
};

export interface HardConstraintViolation {
  type: 'TEACHER_CONFLICT' | 'ROOM_CONFLICT' | 'SECTION_CONFLICT' | 'TEACHER_UNAVAILABLE';
  message: string;
  dayOfWeek: DayOfWeek;
  periodId: string;
  entityId: string;
}

export interface SoftConstraintViolation {
  type:
    | 'TEACHER_MAX_PERIODS_EXCEEDED'
    | 'TEACHER_IDLE_GAP'
    | 'LAB_NOT_IN_LAB_ROOM'
    | 'PRACTICAL_NOT_CONSECUTIVE'
    | 'SUBJECT_NOT_SPREAD';
  description: string;
  penalty: number;
}

export interface TimetableValidationReport {
  isValid: boolean; // true if 0 hard violations
  hardViolations: HardConstraintViolation[];
  softViolations: SoftConstraintViolation[];
  totalPenaltyScore: number;
}

export interface SolverSlotAssignment {
  dayOfWeek: DayOfWeek;
  periodId: string;
  sectionId: string;
  teacherId: string;
  roomId: string;
  subjectId: string;
  subjectName: string;
  isLab: boolean;
  slotGroup?: string | null;
}

export interface SolverResult {
  success: boolean;
  slots: SolverSlotAssignment[];
  unplacedRequirements: {
    sectionId: string;
    subjectName: string;
    periodsRemaining: number;
    reason: string;
  }[];
  validationReport: TimetableValidationReport;
  executionTimeMs: number;
}

export interface AvailableSubstituteResult {
  teacherId: string;
  nameEn: string;
  nameBn: string;
  designation: string;
  phone: string;
  isSameSubject: boolean;
  reason?: string;
}
