import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import type {
  DayOfWeek,
  SoftConstraintWeights,
  SolverResult,
  SolverSlotAssignment,
} from '../timetable.types.js';
import { DEFAULT_SOFT_WEIGHTS } from '../timetable.types.js';
import {
  TimetableConstraintValidatorService,
  type UnavailableTeacherRule,
} from './timetable-constraint-validator.service.js';

export interface SolverPeriodItem {
  id: string;
  periodNumber: number;
  isBreak: boolean;
}

export interface SolverRoomItem {
  id: string;
  name: string;
  code: string;
  roomType: string;
}

export interface SolverLoadItem {
  id: string;
  sectionId: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  weeklyPeriodsRequired: number;
  consecutivePeriodsRequired: number;
  requiresLabRoom: boolean;
  preferredRoomId?: string | null;
}

interface UnitToPlace {
  sectionId: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  length: number; // 1 or 2
  requiresLab: boolean;
  preferredRoomId?: string | null;
}

@Injectable()
export class TimetableSolverService {
  private readonly logger = new Logger(TimetableSolverService.name);

  constructor(
    @Inject(TimetableConstraintValidatorService)
    private readonly validator: TimetableConstraintValidatorService,
  ) {}

  /**
   * Deterministic Heuristic CSP Timetable Generator with Forward-Checking and Soft-Penalty Cost Minimization.
   */
  async solve(
    days: DayOfWeek[],
    periods: SolverPeriodItem[],
    rooms: SolverRoomItem[],
    teachingLoads: SolverLoadItem[],
    unavailableRules: UnavailableTeacherRule[] = [],
    weights: SoftConstraintWeights = DEFAULT_SOFT_WEIGHTS,
    timeoutMs: number = 8000,
  ): Promise<SolverResult> {
    const effectiveTimeoutMs = Math.min(Math.max(timeoutMs, 1000), 30000);
    const startTime = Date.now();
    const teachingPeriods = periods
      .filter((p) => !p.isBreak)
      .sort((a, b) => a.periodNumber - b.periodNumber);

    // Fast lookup maps
    const roomMap = new Map<string, SolverRoomItem>(rooms.map((r) => [r.id, r]));
    const periodOrderMap = new Map<string, number>(
      teachingPeriods.map((p) => [p.id, p.periodNumber]),
    );

    // 1. Expand Teaching Loads into Units to Place
    const units: UnitToPlace[] = [];
    for (const load of teachingLoads) {
      let remaining = load.weeklyPeriodsRequired;
      const consecutive = load.consecutivePeriodsRequired ?? 1;

      if (consecutive > 1 && remaining >= consecutive) {
        units.push({
          sectionId: load.sectionId,
          subjectId: load.subjectId,
          subjectName: load.subjectName,
          teacherId: load.teacherId,
          length: consecutive,
          requiresLab: load.requiresLabRoom,
          preferredRoomId: load.preferredRoomId,
        });
        remaining -= consecutive;
      }

      while (remaining > 0) {
        units.push({
          sectionId: load.sectionId,
          subjectId: load.subjectId,
          subjectName: load.subjectName,
          teacherId: load.teacherId,
          length: 1,
          requiresLab: load.requiresLabRoom,
          preferredRoomId: load.preferredRoomId,
        });
        remaining -= 1;
      }
    }

    // Safety checks against solver DoS
    const MAX_SOLVER_UNITS = 600;
    if (units.length > MAX_SOLVER_UNITS) {
      throw new BadRequestException(
        `Teaching loads require ${units.length} placement units, which exceeds the solver safety limit of ${MAX_SOLVER_UNITS}. Please split across shifts or reduce loads.`,
      );
    }

    // 2. Sort Units by MRV (Most Constrained First)
    // Labs / multi-period practicals first, then preferred rooms, then highest load
    units.sort((a, b) => {
      if (a.length !== b.length) return b.length - a.length;
      if (a.requiresLab !== b.requiresLab) return a.requiresLab ? -1 : 1;
      return 0;
    });

    // 3. Occupational Tracking Grid
    // Key: day:periodId:entityId
    const teacherOccupied = new Set<string>();
    const roomOccupied = new Set<string>();
    const sectionOccupied = new Set<string>();

    const placedSlots: SolverSlotAssignment[] = [];
    const sectionSubjectDayCount = new Map<string, number>(); // section:day:subject -> count
    const teacherDayCount = new Map<string, number>(); // teacher:day -> count

    let timedOut = false;
    let maxSteps = 50000;
    let stepCount = 0;

    // Helper: Checks if placement is valid
    const isSlotValid = (
      day: DayOfWeek,
      periodIndex: number,
      room: SolverRoomItem,
      unit: UnitToPlace,
    ): boolean => {
      for (let offset = 0; offset < unit.length; offset++) {
        const pIdx = periodIndex + offset;
        if (pIdx >= teachingPeriods.length) return false;
        const p = teachingPeriods[pIdx]!;

        const tKey = `${day}:${p.id}:${unit.teacherId}`;
        const rKey = `${day}:${p.id}:${room.id}`;
        const sKey = `${day}:${p.id}:${unit.sectionId}`;

        if (teacherOccupied.has(tKey) || roomOccupied.has(rKey) || sectionOccupied.has(sKey)) {
          return false;
        }

        // Check teacher availability rule
        const isUnavailable = unavailableRules.some(
          (u) =>
            u.teacherId === unit.teacherId &&
            u.dayOfWeek === day &&
            (!u.periodId || u.periodId === p.id),
        );
        if (isUnavailable) return false;

        // Check room requirement
        if (unit.requiresLab && room.roomType !== 'LAB') {
          return false;
        }
      }
      return true;
    };

    // Helper: Scores a candidate placement (lower is better)
    const scoreCandidate = (
      day: DayOfWeek,
      periodIndex: number,
      room: SolverRoomItem,
      unit: UnitToPlace,
    ): number => {
      let penalty = 0;

      // Prefer preferred room
      if (unit.preferredRoomId && room.id !== unit.preferredRoomId) {
        penalty += 2;
      }

      // Penalize multiple periods of same non-lab subject on same day
      if (!unit.requiresLab) {
        const ssdKey = `${unit.sectionId}:${day}:${unit.subjectId}`;
        const existing = sectionSubjectDayCount.get(ssdKey) ?? 0;
        penalty += existing * weights.spreadAcrossDaysWeight;
      }

      // Teacher load penalty
      const tdKey = `${unit.teacherId}:${day}`;
      const currentTeacherLoad = teacherDayCount.get(tdKey) ?? 0;
      if (currentTeacherLoad + unit.length > weights.maxPeriodsPerDayThreshold) {
        penalty +=
          (currentTeacherLoad + unit.length - weights.maxPeriodsPerDayThreshold) *
          weights.teacherMaxPeriodsPerDayWeight;
      }

      return penalty;
    };

    // 4. Backtracking Search
    const search = (unitIndex: number): boolean => {
      stepCount++;
      if (stepCount > maxSteps || Date.now() - startTime > effectiveTimeoutMs) {
        timedOut = true;
        return false;
      }

      if (unitIndex >= units.length) {
        return true; // All units placed!
      }

      const unit = units[unitIndex]!;

      // Find all valid candidate options for this unit
      const candidates: {
        day: DayOfWeek;
        periodIndex: number;
        room: SolverRoomItem;
        score: number;
      }[] = [];

      for (const day of days) {
        for (let pIdx = 0; pIdx <= teachingPeriods.length - unit.length; pIdx++) {
          for (const room of rooms) {
            if (isSlotValid(day, pIdx, room, unit)) {
              const score = scoreCandidate(day, pIdx, room, unit);
              candidates.push({ day, periodIndex: pIdx, room, score });
            }
          }
        }
      }

      // Sort candidates by soft penalty score (lowest penalty first)
      candidates.sort((a, b) => a.score - b.score);

      for (const cand of candidates) {
        const slotGroupId = unit.length > 1 ? `grp-${unitIndex}-${cand.day}` : null;

        // Apply placement
        const addedSlotIndices: number[] = [];
        for (let offset = 0; offset < unit.length; offset++) {
          const p = teachingPeriods[cand.periodIndex + offset]!;
          teacherOccupied.add(`${cand.day}:${p.id}:${unit.teacherId}`);
          roomOccupied.add(`${cand.day}:${p.id}:${cand.room.id}`);
          sectionOccupied.add(`${cand.day}:${p.id}:${unit.sectionId}`);

          placedSlots.push({
            dayOfWeek: cand.day,
            periodId: p.id,
            sectionId: unit.sectionId,
            teacherId: unit.teacherId,
            roomId: cand.room.id,
            subjectId: unit.subjectId,
            subjectName: unit.subjectName,
            isLab: unit.requiresLab,
            slotGroup: slotGroupId,
          });
          addedSlotIndices.push(placedSlots.length - 1);
        }

        const ssdKey = `${unit.sectionId}:${cand.day}:${unit.subjectId}`;
        sectionSubjectDayCount.set(ssdKey, (sectionSubjectDayCount.get(ssdKey) ?? 0) + unit.length);
        const tdKey = `${unit.teacherId}:${cand.day}`;
        teacherDayCount.set(tdKey, (teacherDayCount.get(tdKey) ?? 0) + unit.length);

        // Recurse to next unit
        if (search(unitIndex + 1)) {
          return true;
        }

        // Backtrack
        for (let offset = 0; offset < unit.length; offset++) {
          const p = teachingPeriods[cand.periodIndex + offset]!;
          teacherOccupied.delete(`${cand.day}:${p.id}:${unit.teacherId}`);
          roomOccupied.delete(`${cand.day}:${p.id}:${cand.room.id}`);
          sectionOccupied.delete(`${cand.day}:${p.id}:${unit.sectionId}`);
        }

        for (let i = 0; i < unit.length; i++) {
          placedSlots.pop();
        }

        sectionSubjectDayCount.set(ssdKey, (sectionSubjectDayCount.get(ssdKey) ?? 0) - unit.length);
        teacherDayCount.set(tdKey, (teacherDayCount.get(tdKey) ?? 0) - unit.length);

        if (timedOut) return false;
      }

      return false;
    };

    const success = search(0);
    const executionTimeMs = Date.now() - startTime;

    // 5. Infeasibility Diagnostics
    const unplacedRequirements: {
      sectionId: string;
      subjectName: string;
      periodsRemaining: number;
      reason: string;
    }[] = [];

    if (!success) {
      // Calculate which units remained unplaced
      const placedCounts = new Map<string, number>();
      for (const slot of placedSlots) {
        const key = `${slot.sectionId}:${slot.subjectId}`;
        placedCounts.set(key, (placedCounts.get(key) ?? 0) + 1);
      }

      for (const load of teachingLoads) {
        const key = `${load.sectionId}:${load.subjectId}`;
        const placed = placedCounts.get(key) ?? 0;
        const remaining = load.weeklyPeriodsRequired - placed;

        if (remaining > 0) {
          let reason = 'Insufficient free periods without teacher or room conflict';
          if (timedOut) {
            reason = `Search timeout (${timeoutMs}ms) exceeded during constraint resolution`;
          } else if (
            load.requiresLabRoom &&
            rooms.filter((r) => r.roomType === 'LAB').length === 0
          ) {
            reason = 'No active LAB room available in tenant catalog';
          }
          unplacedRequirements.push({
            sectionId: load.sectionId,
            subjectName: load.subjectName,
            periodsRemaining: remaining,
            reason,
          });
        }
      }
    }

    // 6. Validate Solution using Validator Service
    const slotItems = placedSlots.map((s) => ({
      dayOfWeek: s.dayOfWeek,
      periodId: s.periodId,
      periodNumber: periodOrderMap.get(s.periodId),
      sectionId: s.sectionId,
      teacherId: s.teacherId,
      roomId: s.roomId,
      roomType: roomMap.get(s.roomId)?.roomType,
      subjectId: s.subjectId,
      subjectName: s.subjectName,
      isLab: s.isLab,
      slotGroup: s.slotGroup,
    }));

    const validationReport = this.validator.validateTimetableSlots(
      slotItems,
      unavailableRules,
      weights,
      roomMap,
      periodOrderMap,
    );

    return {
      success,
      slots: placedSlots,
      unplacedRequirements,
      validationReport,
      executionTimeMs,
    };
  }
}
