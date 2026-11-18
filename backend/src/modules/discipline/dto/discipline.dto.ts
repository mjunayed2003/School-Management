import { z } from 'zod';
import { DISCIPLINE_INCIDENT_TYPES, DISCIPLINE_SEVERITIES } from '@smart-campus/shared';

export const CreateDisciplineIncidentSchema = z.object({
  studentId: z.string().uuid(),
  academicYearId: z.string().uuid().optional(),
  incidentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'incidentDate must be in YYYY-MM-DD format'),
  incidentType: z.enum(DISCIPLINE_INCIDENT_TYPES),
  severity: z.enum(DISCIPLINE_SEVERITIES).default('LOW'),
  title: z.string().min(3).max(255),
  description: z.string().min(5, 'Description must be at least 5 characters'),
  actionTaken: z.string().min(3, 'Action taken is required'),
  followUp: z.string().max(1000).optional(),
  internalNotes: z.string().max(2000).optional(),
  notifyGuardian: z.boolean().default(true),
});

export type CreateDisciplineIncidentDto = z.infer<typeof CreateDisciplineIncidentSchema>;
export const createDisciplineIncidentSchema = CreateDisciplineIncidentSchema;

export const UpdateDisciplineIncidentSchema = z.object({
  actionTaken: z.string().min(3).optional(),
  followUp: z.string().max(1000).optional(),
  internalNotes: z.string().max(2000).optional(),
  notifyGuardian: z.boolean().optional(),
});

export type UpdateDisciplineIncidentDto = z.infer<typeof UpdateDisciplineIncidentSchema>;
export const updateDisciplineIncidentSchema = UpdateDisciplineIncidentSchema;

export const QueryDisciplineIncidentsSchema = z.object({
  studentId: z.string().uuid().optional(),
  incidentType: z.enum(DISCIPLINE_INCIDENT_TYPES).optional(),
  severity: z.enum(DISCIPLINE_SEVERITIES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type QueryDisciplineIncidentsDto = z.infer<typeof QueryDisciplineIncidentsSchema>;
export const queryDisciplineIncidentsSchema = QueryDisciplineIncidentsSchema;
