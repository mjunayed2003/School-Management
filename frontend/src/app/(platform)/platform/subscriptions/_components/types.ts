export type SubscriptionStatus = 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'SUSPENDED' | 'CANCELLED';

export type PlanRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ScheduledPlanChange {
  targetPlan: string;
  effectiveDate: string;
  type: 'UPGRADE' | 'DOWNGRADE';
}

export interface SubscriptionRow {
  id: string;
  tenantId: string;
  tenantName: string;
  subdomain: string;
  institutionType: string;
  planName: string;
  planVersion: number;
  billingCycle: 'MONTHLY' | 'ANNUAL';
  status: SubscriptionStatus;
  activeStudents: number;
  monthlyAmountPoisha: number;
  startDate: string;
  renewalDate: string;
  dunningAttempts: number;
  scheduledChange?: ScheduledPlanChange;
}

export interface RawTenantSubscription {
  id: string;
  tenantId: string;
  status: string;
  billingCycle?: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  dunningStage?: string;
  tenant?: {
    id?: string;
    name?: string;
    nameBn?: string | null;
    slug?: string;
    subdomain?: string;
    type?: string;
    institutionType?: string;
  };
  planVersion?: {
    version?: number;
    minimumMonthlyFeePoisha?: number;
    plan?: {
      name?: string;
      nameBn?: string | null;
      tier?: string;
    };
  };
}

export interface LivePlanRequest {
  id: string;
  tenantId: string;
  requestedPlan: string;
  requestedType: string;
  currentPlan: string;
  currentType: string;
  reason?: string | null;
  status: PlanRequestStatus;
  createdAt: string;
  tenant?: {
    id: string;
    name: string;
    nameBn?: string | null;
    subdomain: string;
    institutionType: string;
    plan: string;
  };
}

export interface PlatformSubscriptionsInitialData {
  hydratedFromServer: boolean;
  subscriptions: SubscriptionRow[];
  planRequests: LivePlanRequest[];
  subscriptionsSignature: string;
  planRequestsSignature: string;
}

const VALID_STATUSES: ReadonlySet<string> = new Set([
  'TRIAL',
  'ACTIVE',
  'PAST_DUE',
  'SUSPENDED',
  'CANCELLED',
]);

export function mapRawSubscriptionsToRows(rawList: RawTenantSubscription[]): SubscriptionRow[] {
  return rawList.map((s) => {
    const normalizedStatus = VALID_STATUSES.has(s.status)
      ? (s.status as SubscriptionStatus)
      : 'ACTIVE';

    return {
      id: s.id,
      tenantId: s.tenantId,
      tenantName: s.tenant?.nameBn || s.tenant?.name || s.tenantId,
      subdomain: s.tenant?.subdomain || s.tenant?.slug || 'unknown',
      institutionType: s.tenant?.institutionType || s.tenant?.type || 'SCHOOL',
      planName: s.planVersion?.plan?.nameBn || s.planVersion?.plan?.name || 'Standard',
      planVersion: s.planVersion?.version ?? 1,
      billingCycle: s.billingCycle === 'ANNUAL' ? 'ANNUAL' : 'MONTHLY',
      status: normalizedStatus,
      activeStudents: 0,
      monthlyAmountPoisha: s.planVersion?.minimumMonthlyFeePoisha ?? 0,
      startDate: s.currentPeriodStart,
      renewalDate: s.currentPeriodEnd,
      dunningAttempts: s.dunningStage && s.dunningStage !== 'NONE' ? 1 : 0,
    };
  });
}

export function buildDataSignature(items: unknown[]): string {
  try {
    return JSON.stringify(items);
  } catch {
    return `${Date.now()}-${items.length}`;
  }
}

export function formatPoishaToBdt(poisha: number): string {
  return (poisha / 100).toLocaleString('bn-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatDhakaDate(iso: string, includeTime = false): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';

  if (includeTime) {
    return date.toLocaleString('bn-BD', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  return date.toLocaleDateString('bn-BD', {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'medium',
  });
}
