export interface AdmissionCycleSummary {
  id: string;
  tenantId: string;
  name: string;
  openDate: Date;
  closeDate: Date;
  status: string;
}

export interface AdmissionsPublicService {
  getCycleSummary(tenantId: string, cycleId: string): Promise<AdmissionCycleSummary | null>;
}
