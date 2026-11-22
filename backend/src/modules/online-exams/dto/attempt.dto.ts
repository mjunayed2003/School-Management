import { z } from 'zod';

export const startAttemptSchema = z
  .object({
    clientSessionToken: z.string().uuid().optional(),
  })
  .strict();

export const answerSubmissionItemSchema = z.object({
  questionId: z.string().uuid(),
  selectedOptionIds: z.array(z.string().min(1).max(64)).default([]),
  textAnswer: z.string().max(10000).optional().nullable(),
});

export const autosaveAnswersSchema = z
  .object({
    sessionToken: z.string().min(1).max(128),
    answers: z.array(answerSubmissionItemSchema).min(1).max(100),
  })
  .strict();

export const submitAttemptSchema = z
  .object({
    sessionToken: z.string().min(1).max(128),
    finalAnswers: z.array(answerSubmissionItemSchema).optional(),
    isAutoSubmitted: z.boolean().default(false),
  })
  .strict();

export const cheatingSignalDtoSchema = z
  .object({
    sessionToken: z.string().min(1).max(128),
    signalType: z.enum(['TAB_SWITCH', 'COPY_PASTE', 'DEVICE_CHANGE', 'ABNORMAL_SPEED']),
    details: z.record(z.string(), z.unknown()).optional(),
    contextSummary: z.string().max(255).optional(),
  })
  .strict();

export type StartAttemptDto = z.input<typeof startAttemptSchema>;
export type AnswerSubmissionItemDto = z.input<typeof answerSubmissionItemSchema>;
export type AutosaveAnswersDto = z.input<typeof autosaveAnswersSchema>;
export type SubmitAttemptDto = z.input<typeof submitAttemptSchema>;
export type CheatingSignalDto = z.input<typeof cheatingSignalDtoSchema>;
