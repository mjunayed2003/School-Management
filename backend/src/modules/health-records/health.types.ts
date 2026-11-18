export interface StudentHealthRecordDetail {
  id: string;
  studentId: string;
  allergies?: string | null | undefined;
  chronicConditions?: string | null | undefined;
  medications?: string | null | undefined;
  vaccinationRecords?: string | null | undefined;
  disabilitiesSpecialNeeds?: string | null | undefined;
  doctorInfo?: string | null | undefined;
  bloodGroup?: string | null | undefined;
  emergencyContactName?: string | null | undefined;
  emergencyContactPhone?: string | null | undefined;
  emergencyContactRelation?: string | null | undefined;
  updatedAt: string;
}

export interface EmergencyHealthSummary {
  studentId: string;
  studentName?: string | undefined;
  allergies?: string | null | undefined;
  bloodGroup?: string | null | undefined;
  emergencyContactName?: string | null | undefined;
  emergencyContactPhone?: string | null | undefined;
  emergencyContactRelation?: string | null | undefined;
}

export interface HealthUpdateRequestDetail {
  id: string;
  studentId: string;
  requestedById: string;
  proposedChanges: Record<string, unknown>;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedById?: string | null | undefined;
  reviewedAt?: string | null | undefined;
  reviewNotes?: string | null | undefined;
  createdAt: string;
}
