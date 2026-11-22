export const GOV_REPORTS_PERMISSIONS = {
  GENERATE: 'gov.report.generate',
} as const;

export const GOV_REPORT_TYPES = {
  EMIS_ENROLLMENT: 'EMIS_ENROLLMENT',
  TEACHER_MPO_PROFILE: 'TEACHER_MPO_PROFILE',
  RESULTS_SUMMARY: 'RESULTS_SUMMARY',
  INSTITUTION_PROFILE: 'INSTITUTION_PROFILE',
} as const;

export type GovReportType =
  (typeof GOV_REPORT_TYPES)[keyof typeof GOV_REPORT_TYPES];

export const GOV_AUTHORITIES = {
  DSHE: 'DSHE', // Directorate of Secondary and Higher Education
  BANBEIS: 'BANBEIS', // Bangladesh Bureau of Educational Information and Statistics
  MADRASA_BOARD: 'MADRASA_BOARD', // Bangladesh Madrasah Education Board
  BTEB: 'BTEB', // Bangladesh Technical Education Board
  PRIMARY: 'DPE', // Directorate of Primary Education
} as const;

/**
 * Standard column headers for baseline templates.
 * Note: Official layouts must be uploaded/confirmed by institution per circular.
 */
export const BASELINE_EMIS_COLUMNS = [
  'classLevel',
  'boysCount',
  'girlsCount',
  'totalCount',
] as const;
