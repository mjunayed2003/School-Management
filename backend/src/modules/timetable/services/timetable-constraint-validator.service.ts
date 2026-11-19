import { Injectable } from '@nestjs/common';
import type {
  DayOfWeek,
  HardConstraintViolation,
  SoftConstraintViolation,
  SoftConstraintWeights,
  TimetableValidationReport,
} from '../timetable.types.js';
import { DEFAULT_SOFT_WEIGHTS } from '../timetable.types.js';

export interface SlotValidationItem {
  id?: string;
  dayOfWeek: DayOfWeek;
  periodId: string;
  periodNumber?: number;
  sectionId: string;
  teacherId: string;
  roomId: string;
  roomType?: string;
  subjectId: string;
  subjectName: string;
  isLab: boolean;
  slotGroup?: string | null;
}

export interface UnavailableTeacherRule {
  teacherId: string;
  dayOfWeek: string;
  periodId?: string | null;
}

@Injectable()
export class TimetableConstraintValidatorService {
  /**
   * Validates a set of slots against hard constraints and scores soft constraints.
   */
  validateTimetableSlots(
    slots: SlotValidationItem[],
    unavailableRules: UnavailableTeacherRule[] = [],
    weights: SoftConstraintWeights = DEFAULT_SOFT_WEIGHTS,
    roomMap?: Map<string, { roomType: string }>,
    periodOrderMap?: Map<string, number>,
  ): TimetableValidationReport {
    const hardViolations: HardConstraintViolation[] = [];
    const softViolations: SoftConstraintViolation[] = [];

    // Lookup sets for hard conflict detection
    const teacherMap = new Map<string, SlotValidationItem>();
    const roomBookingMap = new Map<string, SlotValidationItem>();
    const sectionMap = new Map<string, SlotValidationItem>();

    // 1. HARD CONSTRAINTS CHECK
    for (const slot of slots) {
      const teacherKey = `${slot.dayOfWeek}:${slot.periodId}:${slot.teacherId}`;
      const roomKey = `${slot.dayOfWeek}:${slot.periodId}:${slot.roomId}`;
      const sectionKey = `${slot.dayOfWeek}:${slot.periodId}:${slot.sectionId}`;

      // Check Teacher Double Booking
      if (teacherMap.has(teacherKey)) {
        hardViolations.push({
          type: 'TEACHER_CONFLICT',
          message: `Teacher '${slot.teacherId}' is double-booked on ${slot.dayOfWeek} for period '${slot.periodId}'`,
          dayOfWeek: slot.dayOfWeek,
          periodId: slot.periodId,
          entityId: slot.teacherId,
        });
      } else {
        teacherMap.set(teacherKey, slot);
      }

      // Check Room Double Booking
      if (roomBookingMap.has(roomKey)) {
        hardViolations.push({
          type: 'ROOM_CONFLICT',
          message: `Room '${slot.roomId}' is double-booked on ${slot.dayOfWeek} for period '${slot.periodId}'`,
          dayOfWeek: slot.dayOfWeek,
          periodId: slot.periodId,
          entityId: slot.roomId,
        });
      } else {
        roomBookingMap.set(roomKey, slot);
      }

      // Check Section Double Booking
      if (sectionMap.has(sectionKey)) {
        hardViolations.push({
          type: 'SECTION_CONFLICT',
          message: `Section '${slot.sectionId}' is double-booked on ${slot.dayOfWeek} for period '${slot.periodId}'`,
          dayOfWeek: slot.dayOfWeek,
          periodId: slot.periodId,
          entityId: slot.sectionId,
        });
      } else {
        sectionMap.set(sectionKey, slot);
      }

      // Check Teacher Availability
      const isUnavailable = unavailableRules.some(
        (u) =>
          u.teacherId === slot.teacherId &&
          u.dayOfWeek === slot.dayOfWeek &&
          (!u.periodId || u.periodId === slot.periodId),
      );
      if (isUnavailable) {
        hardViolations.push({
          type: 'TEACHER_UNAVAILABLE',
          message: `Teacher '${slot.teacherId}' is scheduled on ${slot.dayOfWeek} period '${slot.periodId}' during unavailable hours`,
          dayOfWeek: slot.dayOfWeek,
          periodId: slot.periodId,
          entityId: slot.teacherId,
        });
      }
    }

    // 2. SOFT CONSTRAINTS EVALUATION

    // Soft 1: Lab in Lab Room
    for (const slot of slots) {
      if (slot.isLab) {
        const rType = slot.roomType ?? roomMap?.get(slot.roomId)?.roomType;
        if (rType && rType !== 'LAB') {
          softViolations.push({
            type: 'LAB_NOT_IN_LAB_ROOM',
            description: `Lab subject '${slot.subjectName}' scheduled in non-lab room '${slot.roomId}' (${rType})`,
            penalty: weights.labInLabRoomWeight,
          });
        }
      }
    }

    // Group by teacher and day for teacher load & gap checks
    const teacherDaySlots = new Map<string, SlotValidationItem[]>();
    // Group by section, day and subject for spread check
    const sectionDaySubjectCounts = new Map<string, number>();

    for (const slot of slots) {
      const tdKey = `${slot.teacherId}:${slot.dayOfWeek}`;
      if (!teacherDaySlots.has(tdKey)) {
        teacherDaySlots.set(tdKey, []);
      }
      teacherDaySlots.get(tdKey)!.push(slot);

      if (!slot.isLab) {
        const sdsKey = `${slot.sectionId}:${slot.dayOfWeek}:${slot.subjectId}`;
        sectionDaySubjectCounts.set(sdsKey, (sectionDaySubjectCounts.get(sdsKey) ?? 0) + 1);
      }
    }

    // Soft 2: Teacher Max Periods Per Day
    for (const [tdKey, tSlots] of teacherDaySlots.entries()) {
      if (tSlots.length > weights.maxPeriodsPerDayThreshold) {
        const excess = tSlots.length - weights.maxPeriodsPerDayThreshold;
        const [teacherId, day] = tdKey.split(':');
        softViolations.push({
          type: 'TEACHER_MAX_PERIODS_EXCEEDED',
          description: `Teacher '${teacherId}' assigned ${tSlots.length} periods on ${day} (threshold: ${weights.maxPeriodsPerDayThreshold})`,
          penalty: excess * weights.teacherMaxPeriodsPerDayWeight,
        });
      }
    }

    // Soft 3: Teacher Idle Gaps
    if (periodOrderMap && periodOrderMap.size > 0) {
      for (const [tdKey, tSlots] of teacherDaySlots.entries()) {
        if (tSlots.length >= 2) {
          const periodNums: number[] = [];
          for (const s of tSlots) {
            const pNum = s.periodNumber ?? periodOrderMap.get(s.periodId);
            if (pNum !== undefined) periodNums.push(pNum);
          }
          periodNums.sort((a, b) => a - b);
          if (periodNums.length >= 2) {
            const span = periodNums[periodNums.length - 1]! - periodNums[0]! + 1;
            const gaps = span - periodNums.length;
            if (gaps > 0) {
              const [teacherId, day] = tdKey.split(':');
              softViolations.push({
                type: 'TEACHER_IDLE_GAP',
                description: `Teacher '${teacherId}' has ${gaps} idle period gap(s) on ${day}`,
                penalty: gaps * weights.noGapsWeight,
              });
            }
          }
        }
      }
    }

    // Soft 4: Subject Spread Across Days (avoid repeating same subject on same day unless lab)
    for (const [sdsKey, count] of sectionDaySubjectCounts.entries()) {
      if (count > 1) {
        const [sectionId, day, subjectId] = sdsKey.split(':');
        softViolations.push({
          type: 'SUBJECT_NOT_SPREAD',
          description: `Section '${sectionId}' has subject '${subjectId}' ${count} times on ${day}`,
          penalty: (count - 1) * weights.spreadAcrossDaysWeight,
        });
      }
    }

    const totalPenaltyScore = softViolations.reduce((sum, v) => sum + v.penalty, 0);

    return {
      isValid: hardViolations.length === 0,
      hardViolations,
      softViolations,
      totalPenaltyScore,
    };
  }
}
