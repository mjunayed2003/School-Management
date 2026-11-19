/**
 * Notices Module Domain Types & Interfaces
 */

export type NoticeTargetType = 'ALL' | 'ROLE' | 'LEVEL' | 'SECTION' | 'INDIVIDUAL';

export type NoticeStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'ARCHIVED' | 'REJECTED';

export interface NoticeAttachmentDetail {
  id: string;
  noticeId: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  downloadUrl?: string;
  createdAt: string;
}

export interface NoticeVersionDetail {
  id: string;
  noticeId: string;
  versionNumber: number;
  title: string;
  body: string;
  editedById: string;
  changeSummary: string | null;
  createdAt: string;
}

export interface NoticeReadReceiptDetail {
  id: string;
  noticeId: string;
  userId: string;
  userName?: string;
  readAt: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface NoticeSummary {
  id: string;
  tenantId: string;
  title: string;
  body: string;
  isRichText: boolean;
  targetType: NoticeTargetType;
  targetRoles: string[];
  targetLevelIds: string[];
  targetSectionIds: string[];
  targetUserIds: string[];
  status: NoticeStatus;
  isPinned: boolean;
  isPublic: boolean;
  trackReadReceipts: boolean;
  publishedAt: string | null;
  expiresAt: string | null;
  authorId: string;
  authorName?: string;
  approvedById: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  currentVersion: number;
  smsSent: boolean;
  smsCostMinor: number | null;
  smsRecipientCount: number | null;
  createdAt: string;
  updatedAt: string;
  attachments?: NoticeAttachmentDetail[];
  readCount?: number;
  hasRead?: boolean;
}

export interface EstimateSmsCostResult {
  recipientCount: number;
  charCount: number;
  segmentCount: number;
  costPerRecipientMinor: number;
  totalCostMinor: number;
  walletBalanceMinor: number;
  canAfford: boolean;
  isUnicode: boolean;
}
