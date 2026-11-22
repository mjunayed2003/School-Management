import type { PlanTier, TicketPriority } from '@prisma/client';

export const SUPPORT_PERMISSIONS = {
  CREATE: 'support.create',
  READ: 'support.read',
  PLATFORM_AGENT: 'platform.support.agent',
  PLATFORM_MANAGE: 'platform.support.manage',
} as const;

export type SupportPermission = (typeof SUPPORT_PERMISSIONS)[keyof typeof SUPPORT_PERMISSIONS];

export interface SlaTargetHours {
  firstResponseHours: number;
  resolutionHours: number;
}

export const SLA_POLICIES_HOURS: Record<PlanTier, Record<TicketPriority, SlaTargetHours>> = {
  PREMIUM: {
    URGENT: { firstResponseHours: 1, resolutionHours: 6 },
    HIGH: { firstResponseHours: 2, resolutionHours: 12 },
    MEDIUM: { firstResponseHours: 4, resolutionHours: 24 },
    LOW: { firstResponseHours: 8, resolutionHours: 48 },
  },
  STANDARD: {
    URGENT: { firstResponseHours: 2, resolutionHours: 12 },
    HIGH: { firstResponseHours: 4, resolutionHours: 24 },
    MEDIUM: { firstResponseHours: 8, resolutionHours: 48 },
    LOW: { firstResponseHours: 24, resolutionHours: 72 },
  },
  BASIC: {
    URGENT: { firstResponseHours: 4, resolutionHours: 24 },
    HIGH: { firstResponseHours: 8, resolutionHours: 48 },
    MEDIUM: { firstResponseHours: 24, resolutionHours: 72 },
    LOW: { firstResponseHours: 48, resolutionHours: 120 },
  },
};

export const ATTACHMENT_SECURITY = {
  ALLOWED_MIME_TYPES: [
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
  ] as const,
  ALLOWED_EXTENSIONS: ['.pdf', '.png', '.jpg', '.jpeg', '.webp'] as const,
  MAX_FILE_SIZE_BYTES: 5 * 1024 * 1024, // 5MB
  MAX_ATTACHMENTS_PER_MESSAGE: 3,
  FORBIDDEN_EXTENSIONS: [
    '.exe',
    '.bat',
    '.cmd',
    '.sh',
    '.php',
    '.phtml',
    '.js',
    '.svg',
    '.html',
    '.htm',
    '.jar',
    '.vbs',
  ],
} as const;

export const SUPPORT_AUDIT_ACTIONS = {
  TICKET_CREATED: 'SUPPORT_TICKET_CREATED',
  TICKET_UPDATED: 'SUPPORT_TICKET_UPDATED',
  MESSAGE_POSTED: 'SUPPORT_MESSAGE_POSTED',
  INTERNAL_NOTE_POSTED: 'SUPPORT_INTERNAL_NOTE_POSTED',
  STATUS_CHANGED: 'SUPPORT_TICKET_STATUS_CHANGED',
  TICKET_ASSIGNED: 'SUPPORT_TICKET_ASSIGNED',
  SLA_BREACH_DETECTED: 'SUPPORT_SLA_BREACH_DETECTED',
  IMPERSONATION_STARTED: 'SUPPORT_IMPERSONATION_STARTED',
  SATISFACTION_RATED: 'SUPPORT_SATISFACTION_RATED',
} as const;
