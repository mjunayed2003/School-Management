import { z } from 'zod';

export const promoteStudentsSchema = z.object({
  fromSessionId: z.string().uuid('Valid source session ID required'),
  toSessionId: z.string().uuid('Valid destination session ID required'),
  targetClassId: z.string().uuid('Valid target class ID required'),
  targetSectionId: z.string().uuid('Valid target section ID required'),
  promotions: z.array(
    z.object({
      studentId: z.string().uuid(),
      isPassed: z.boolean().default(true),
      newRollNumber: z.number().int().positive('New roll number is required'),
      remarks: z.string().optional(),
    }),
  ).min(1, 'At least one student must be selected for promotion'),
});

export type PromoteStudentsDto = z.infer<typeof promoteStudentsSchema>;

