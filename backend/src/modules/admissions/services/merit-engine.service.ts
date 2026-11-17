import { Injectable } from '@nestjs/common';
import type { MeritCalculationCriteria, MeritRankingEntry } from '../admissions.types.js';

export interface CandidateMeritInput {
  applicationId: string;
  trackingCode: string;
  applicantNameEn: string;
  testMarks: number;
  previousGpa: number;
  dateOfBirth: Date;
  categoryId?: string | null;
}

@Injectable()
export class MeritEngineService {
  /**
   * Pure calculation function for merit list rankings, quota allocations, and tie-breakers.
   */
  calculateMeritRankings(
    candidates: CandidateMeritInput[],
    criteria: MeritCalculationCriteria,
  ): MeritRankingEntry[] {
    const {
      testWeight = 70,
      previousGpaWeight = 30,
      seatCount,
      quotas = [],
      tieBreakers = ['TEST_MARKS', 'PREVIOUS_GPA', 'AGE_OLDER'],
    } = criteria;

    // 1. Calculate combined score for each candidate
    const scoredCandidates = candidates.map((c) => {
      // Score = (testMarks * weight) + ((previousGpa / 5) * 100 * weight)
      // Scaled out of 100
      const testComponent = c.testMarks * (testWeight / 100);
      const gpaComponent = ((c.previousGpa || 0) / 5) * 100 * (previousGpaWeight / 100);
      const rawScore = testComponent + gpaComponent;
      const score = Math.round(rawScore * 10000) / 10000;

      return {
        ...c,
        calculatedScore: score,
      };
    });

    // 2. Sort according to score and tie-breakers
    scoredCandidates.sort((a, b) => {
      // Primary: Calculated score descending
      if (b.calculatedScore !== a.calculatedScore) {
        return b.calculatedScore - a.calculatedScore;
      }

      // Tie-breakers
      for (const tie of tieBreakers) {
        if (tie === 'TEST_MARKS' && b.testMarks !== a.testMarks) {
          return b.testMarks - a.testMarks;
        }
        if (tie === 'PREVIOUS_GPA' && b.previousGpa !== a.previousGpa) {
          return b.previousGpa - a.previousGpa;
        }
        if (tie === 'AGE_OLDER') {
          // Earlier dateOfBirth is older
          const timeA = a.dateOfBirth.getTime();
          const timeB = b.dateOfBirth.getTime();
          if (timeA !== timeB) return timeA - timeB;
        }
        if (tie === 'AGE_YOUNGER') {
          const timeA = a.dateOfBirth.getTime();
          const timeB = b.dateOfBirth.getTime();
          if (timeA !== timeB) return timeB - timeA;
        }
      }

      return a.trackingCode.localeCompare(b.trackingCode);
    });

    // 3. Quota and seat allocation
    const quotaBuckets = new Map<string, number>();
    for (const q of quotas) {
      quotaBuckets.set(q.quotaName, q.reservedSeats);
    }

    let allocatedSeats = 0;
    const rankings: MeritRankingEntry[] = [];

    // Track assigned quota per candidate
    const assignedQuotas = new Map<string, string>();

    // First pass: Allocate designated quota seats
    for (const q of quotas) {
      if (!q.categoryId) continue;
      let remaining = q.reservedSeats;
      for (const candidate of scoredCandidates) {
        if (remaining <= 0) break;
        if (candidate.categoryId === q.categoryId && !assignedQuotas.has(candidate.applicationId)) {
          assignedQuotas.set(candidate.applicationId, q.quotaName);
          remaining--;
          allocatedSeats++;
        }
      }
    }

    // Second pass: General seats & Waitlist assignment
    let currentRank = 1;
    for (const candidate of scoredCandidates) {
      let selectionStatus: 'SELECTED' | 'WAITLISTED' | 'NOT_SELECTED';
      const quotaApplied = assignedQuotas.get(candidate.applicationId) ?? null;

      if (quotaApplied) {
        selectionStatus = 'SELECTED';
      } else if (allocatedSeats < seatCount) {
        selectionStatus = 'SELECTED';
        allocatedSeats++;
      } else if (allocatedSeats < seatCount + Math.ceil(seatCount * 0.5)) {
        // Top 50% additional are waitlisted
        selectionStatus = 'WAITLISTED';
      } else {
        selectionStatus = 'NOT_SELECTED';
      }

      rankings.push({
        applicationId: candidate.applicationId,
        trackingCode: candidate.trackingCode,
        applicantNameEn: candidate.applicantNameEn,
        testMarks: candidate.testMarks,
        previousGpa: candidate.previousGpa,
        calculatedScore: candidate.calculatedScore,
        rank: currentRank++,
        quotaApplied,
        selectionStatus,
      });
    }

    return rankings;
  }
}
