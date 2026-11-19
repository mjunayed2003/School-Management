export type VisitorStatus =
  'PRE_REGISTERED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED' | 'DENIED';

export type VisitorIdType = 'NID' | 'PASSPORT' | 'DRIVING_LICENSE' | 'BIRTH_REGISTRATION' | 'OTHER';

export interface VisitorLogDetail {
  id: string;
  tenantId: string;
  visitorName: string;
  phone: string;
  idType: VisitorIdType | null;
  maskedIdNumber: string | null;
  purpose: string;
  hostUserId: string;
  hostName: string | null;
  hostDepartment: string | null;
  badgeNumber: string | null;
  status: VisitorStatus;
  scheduledArrival: string | null;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  gateOfficerId: string | null;
  hasPhotoConsent: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VisitorBadgeDetail {
  badgeNumber: string;
  visitorName: string;
  purpose: string;
  hostName: string | null;
  validDate: string;
  checkedInAt: string | null;
  expiresAt: string;
  badgeToken: string;
}

export interface DailyVisitorReport {
  date: string;
  totalVisitorsToday: number;
  currentlyOnCampusCount: number;
  checkedOutCount: number;
  deniedCount: number;
  overstayVisitors: VisitorLogDetail[];
}

export interface VisitorBlacklistDetail {
  id: string;
  tenantId: string;
  visitorName: string;
  phone: string | null;
  reason: string;
  isActive: boolean;
  createdById: string;
  createdAt: string;
}
