export const ONLINE_EXAM_PERMISSIONS = {
  QUESTION_MANAGE: 'question.manage',
  EXAM_MANAGE: 'onlineexam.manage',
  EXAM_TAKE: 'onlineexam.take',
  EXAM_GRADE: 'onlineexam.grade',
} as const;

export const MAX_AUTOSAVE_BATCH_SIZE = 100;
export const MAX_QUESTIONS_PER_EXAM = 300;
export const MIN_EXAM_DURATION_MINUTES = 1;
export const MAX_EXAM_DURATION_MINUTES = 360;
export const DEFAULT_ATTEMPTS_ALLOWED = 1;
export const EXPIRATION_GRACE_PERIOD_MS = 0; // Server-side timer is strictly authoritative
