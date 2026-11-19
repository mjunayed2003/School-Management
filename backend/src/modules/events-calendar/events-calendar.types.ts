/**
 * Events & Calendar Module Domain Types & Interfaces
 */

export type EventType =
  | 'ACADEMIC'
  | 'HOLIDAY'
  | 'EXAM'
  | 'PARENT_MEETING'
  | 'SPORTS'
  | 'CULTURAL'
  | 'MEETING'
  | 'ACTIVITY'
  | 'OTHER';

export type EventAudienceType = 'ALL' | 'ROLE' | 'LEVEL' | 'SECTION' | 'INDIVIDUAL';

export type RsvpStatus = 'ATTENDING' | 'NOT_ATTENDING' | 'MAYBE' | 'DECLINED';

export type CalendarEventType = EventType;
export type EventRsvpStatus = RsvpStatus;

export interface HijriDateRepresentation {
  day: number;
  month: number;
  year: number;
  monthNameBn: string;
  monthNameAr: string;
  monthNameEn: string;
  formattedBn: string;
  formattedAr: string;
}

export interface CalendarEventDetail {
  id: string;
  tenantId: string;
  title: string;
  description: string | null;
  location: string | null;
  startDate: string;
  endDate: string;
  isAllDay: boolean;
  eventType: EventType;
  audienceType: EventAudienceType;
  targetRoles: string[];
  targetLevelIds: string[];
  targetSectionIds: string[];
  targetUserIds: string[];
  isRsvpRequired: boolean;
  maxAttendees: number | null;
  linkedHolidayId: string | null;
  hijriDate?: HijriDateRepresentation;
  userRsvp?: RsvpStatus | null;
  attendingCount?: number;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface EventRsvpDetail {
  id: string;
  eventId: string;
  userId: string;
  userName?: string;
  status: RsvpStatus;
  responseNotes: string | null;
  respondedAt: string;
}

export interface FeedTokenDetail {
  token: string;
  feedUrl: string;
  isActive: boolean;
  lastAccessedAt: string | null;
  createdAt: string;
}
