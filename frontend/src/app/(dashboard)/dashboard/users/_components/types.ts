import { ApiClientError } from '@/lib/api-client';

export type UserTab = 'users' | 'roles' | 'audit';

export interface UserListItem {
  id: string;
  name: string;
  email: string;
  role: string;
  twoFactorEnrolled: boolean;
  status: 'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'INACTIVE';
  isInvitation?: boolean;
}

export interface RoleItem {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entityName: string;
  actorEmail: string;
  actorRole: string;
  ipAddress: string;
  timestamp: string;
  diffSummary: string;
}

export const REQUIRED_PERMISSION = 'security.manage';
export const ADMIN_USERS_ENDPOINT = '/api/v1/auth/admin/users';
export const ADMIN_ROLES_ENDPOINT = '/api/v1/auth/admin/roles';
export const AUDIT_LOGS_ENDPOINT = '/api/v1/audit-logs?limit=50';

export const CARD_CLASS = 'bg-white border border-slate-200 rounded-none';
export const INPUT_CLASS =
  'w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2E7D32] focus:ring-1 focus:ring-[#2E7D32]';
export const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 mb-1';
export const PRIMARY_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#2E7D32] hover:bg-[#256628] text-white rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const OUTLINE_BTN_CLASS =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

export const DEFAULT_ASSIGNABLE_PERMISSIONS = [
  'academic.read',
  'academic.manage',
  'student.read',
  'student.create',
  'student.update',
  'attendance.read',
  'attendance.mark',
  'invoice.read',
  'payment.collect',
  'results.read',
  'results.publish',
  'notification.read',
  'security.manage',
];

export function extractErrorMessage(
  err: unknown,
  fallback: string,
): { message: string; requestId: string | null } {
  if (err instanceof ApiClientError) {
    return {
      message: err.userMessage || err.message || fallback,
      requestId: err.requestId ?? null,
    };
  }
  if (err instanceof Error && err.message) {
    return { message: err.message, requestId: null };
  }
  return { message: fallback, requestId: null };
}
