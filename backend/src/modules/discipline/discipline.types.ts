import type { DisciplineIncidentType, DisciplineSeverity } from '@prisma/client';

export interface DisciplineIncidentSummary {
  id: string;
  incidentNumber: string;
  incidentDate: string;
  incidentType: DisciplineIncidentType;
  severity: DisciplineSeverity;
  title: string;
  actionTaken: string;
  followUp?: string | null | undefined;
  studentId: string;
  studentName?: string | undefined;
  reportedById: string;
  reportedByName?: string | undefined;
  notifyGuardian: boolean;
  createdAt: string;
}

export interface DisciplineIncidentDetail extends DisciplineIncidentSummary {
  description: string;
  internalNotes?: string | null | undefined;
}
