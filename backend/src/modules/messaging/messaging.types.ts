export type ConversationType =
  'PARENT_TEACHER' | 'PARENT_OFFICE' | 'PARENT_PRINCIPAL' | 'STUDENT_TEACHER';

export type ModerationStatus = 'NONE' | 'PENDING_REVIEW' | 'APPROVED' | 'BLOCKED';

export type ReportStatus = 'PENDING' | 'REVIEWED' | 'DISMISSED' | 'ACTION_TAKEN';

export interface ConversationParticipantInfo {
  userId: string;
  name: string;
  role: string;
}

export interface ConversationSummary {
  id: string;
  tenantId: string;
  guardianUserId: string;
  staffUserId: string;
  studentId: string | null;
  studentName?: string | null;
  conversationType: ConversationType;
  subject: string | null;
  isArchived: boolean;
  isBlocked: boolean;
  blockedByUserId: string | null;
  blockedReason: string | null;
  lastMessageAt: string | null;
  unreadCount?: number;
  otherParticipant?: ConversationParticipantInfo;
  createdAt: string;
  updatedAt: string;
}

export interface MessageAttachmentDetail {
  id: string;
  messageId: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  downloadUrl?: string;
  createdAt: string;
}

export interface MessageDetail {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderName?: string;
  content: string; // Decrypted plaintext
  isAbuseFlagged: boolean;
  abuseFlags: string[];
  isModerated: boolean;
  moderationStatus: ModerationStatus;
  hiddenBySender: boolean;
  readAt: string | null;
  deliveredAt: string | null;
  notificationHeldUntil: string | null;
  attachments: MessageAttachmentDetail[];
  createdAt: string;
}

export interface ModerationActorInfo {
  id: string;
  fullName: string;
  role: string;
}

export interface ModerationMessageInfo {
  id: string;
  content: string;
  senderUserId: string;
  moderationStatus: ModerationStatus;
  isAbuseFlagged: boolean;
  abuseFlags: string[];
  deletedAt: string | null;
  sender?: ModerationActorInfo;
}

export interface MessageReportDetail {
  id: string;
  messageId: string;
  conversationId: string;
  reportedByUserId: string;
  reporterName?: string;
  reporter?: ModerationActorInfo;
  reason: string;
  details: string | null;
  status: ReportStatus;
  reviewedById: string | null;
  reviewer?: ModerationActorInfo;
  reviewedAt: string | null;
  actionTaken: string | null;
  messagePreview?: string;
  message?: ModerationMessageInfo;
  createdAt: string;
}

export interface ModerationQueueSummary {
  pending: number;
  reviewed: number;
  actionTaken: number;
  dismissed: number;
  total: number;
}

export interface ModerationQueueResponse {
  data: MessageReportDetail[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: ModerationQueueSummary;
}

export interface MessagingConfigDetail {
  id: string;
  tenantId: string;
  quietHoursEnabled: boolean;
  quietHoursStartUtc: string; // "16:00" = 10:00 PM BST
  quietHoursEndUtc: string; // "01:00" = 7:00 AM BST
  retentionDays: number;
  allowStudentMessaging: boolean;
  profanityFilterEnabled: boolean;
  customBlockedWords: string[];
}
