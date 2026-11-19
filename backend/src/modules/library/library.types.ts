import {
  LibraryBookLanguage,
  LibraryCopyStatus,
  LibraryCopyCondition,
  LibraryMemberType,
  LibraryMemberStatus,
  LibraryIssueStatus,
  LibraryReservationStatus,
} from '@prisma/client';

export {
  LibraryBookLanguage,
  LibraryCopyStatus,
  LibraryCopyCondition,
  LibraryMemberType,
  LibraryMemberStatus,
  LibraryIssueStatus,
  LibraryReservationStatus,
};

export interface StockTakingReport {
  totalBooks: number;
  totalCopies: number;
  availableCopies: number;
  issuedCopies: number;
  damagedCopies: number;
  lostCopies: number;
  overdueIssuesCount: number;
  totalPendingFinesMinorUnits: bigint;
  copiesByCategory: Array<{ categoryName: string; count: number }>;
}
