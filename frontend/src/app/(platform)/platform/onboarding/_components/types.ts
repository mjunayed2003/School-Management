export type OnboardingTab = 'onboarding' | 'applications' | 'demo';

export interface OnboardingTenantRow {
  tenantId: string;
  nameBn: string;
  subdomain: string;
  institutionType: string;
  progressPercent: number;
  currentStep: string;
  stepsCompleted: {
    branding: boolean;
    academicTemplate: boolean;
    gradingPolicy: boolean;
    feeStructure: boolean;
    dataImport: boolean;
    smsWallet: boolean;
    testNotification: boolean;
    goLiveReview: boolean;
  };
  goLiveRequested: boolean;
  goLiveApproved: boolean;
}

export interface DemoTenantRow {
  tenantId: string;
  nameBn: string;
  subdomain: string;
  type: string;
  lastResetAt: string;
  studentsCount: number;
  isIsolatedSandbox: boolean;
}

export interface PlatformApplicationNote {
  id: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface PlatformApplication {
  id: string;
  status: 'PENDING' | 'CONTACTED' | 'APPROVED' | 'REJECTED' | 'SPAM';
  nameBn: string;
  nameEn: string;
  institutionType: string;
  institutionTypes?: string[];
  district: string;
  studentCountEstimate: number;
  contactName: string;
  contactRole: string;
  preferredPlan: string;
  tenantId?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  contactPhone?: string;
  contactEmail?: string;
  notes?: PlatformApplicationNote[];
}

export interface PlatformApplicationsListResponse {
  items?: PlatformApplication[];
  pagination?: { total?: number };
}

export interface PlatformOnboardingInitialData {
  hydratedFromServer: boolean;
  onboardingTenants: OnboardingTenantRow[];
  demoTenants: DemoTenantRow[];
  applications: PlatformApplication[];
  onboardingSignature: string;
  demosSignature: string;
  applicationsSignature: string;
}

export function buildDataSignature(items: unknown[]): string {
  try {
    return JSON.stringify(items);
  } catch {
    return `${Date.now()}-${items.length}`;
  }
}

export function formatDhakaDateTime(iso: string, dateOnly = false): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  if (dateOnly) {
    return date.toLocaleDateString('bn-BD', {
      timeZone: 'Asia/Dhaka',
      dateStyle: 'medium',
    });
  }
  return date.toLocaleString('bn-BD', {
    timeZone: 'Asia/Dhaka',
  });
}
