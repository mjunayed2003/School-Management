export type ComplaintCategory =
  | 'ACADEMIC'
  | 'FACILITY'
  | 'TRANSPORT'
  | 'DISCIPLINE'
  | 'FINANCIAL'
  | 'BULLYING'
  | 'HARASSMENT'
  | 'INFRASTRUCTURE'
  | 'CANTEEN'
  | 'SAFETY'
  | 'OTHER';

export type ComplaintType = 'COMPLAINT' | 'SUGGESTION' | 'INQUIRY';

export type ComplaintPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' | 'NORMAL';

export type ComplaintStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

export interface ComplaintAttachmentDetail {
  id: string;
  complaintId: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  downloadUrl?: string;
  createdAt: string;
}

export interface ComplaintNoteDetail {
  id: string;
  complaintId: string;
  authorId: string;
  authorName: string | null;
  note: string;
  isInternal: boolean;
  createdAt: string;
}

export interface ComplaintDetail {
  id: string;
  tenantId: string;
  trackingCode: string;
  isAnonymous: boolean;
  submitterUserId: string | null;
  submitterRole: string | null;
  submitterName?: string | null;
  category: ComplaintCategory;
  type: ComplaintType;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  assignedRole: string;
  assignedUserId: string | null;
  assignedUserName?: string | null;
  title: string;
  description: string;
  resolutionSummary: string | null;
  dueDate: string | null;
  resolvedAt: string | null;
  notes?: ComplaintNoteDetail[];
  attachments: ComplaintAttachmentDetail[];
  createdAt: string;
  updatedAt: string;
}

export interface ComplaintSummary {
  open: number;
  inProgress: number;
  resolved: number;
  closed: number;
  overdue: number;
  total: number;
}

export interface ComplaintListResponse {
  data: ComplaintDetail[];
  total: number;
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: ComplaintSummary;
}

export interface PublicComplaintStatus {
  trackingCode: string;
  category: ComplaintCategory;
  type: ComplaintType;
  status: ComplaintStatus;
  title: string;
  resolutionSummary: string | null;
  createdAt: string;
  resolvedAt: string | null;
}
