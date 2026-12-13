'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Can } from '@/components/auth/can';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  CheckIcon,
  LockIcon,
  ShieldCheckIcon,
  XIcon,
} from '@/components/ui/icons';
import { apiClient, clearApiCache } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/auth-context';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { AuditLogTab } from './_components/AuditLogTab';
import { InviteUserModal, type InviteUserPayload } from './_components/InviteUserModal';
import { RolesEditorTab, type CreateRolePayload } from './_components/RolesEditorTab';
import { UsersTableTab } from './_components/UsersTableTab';
import { UserProfileModal } from './_components/user-profile-modal';
import {
  ADMIN_ROLES_ENDPOINT,
  ADMIN_USERS_ENDPOINT,
  AUDIT_LOGS_ENDPOINT,
  CARD_CLASS,
  DEFAULT_ASSIGNABLE_PERMISSIONS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  REQUIRED_PERMISSION,
  extractErrorMessage,
  type AuditLogEntry,
  type RoleItem,
  type UserListItem,
  type UserTab,
} from './_components/types';

export default function UsersAndRolesPage() {
  const { user, hasPermission } = useAuth();
  const { bi } = useDashboardI18n();
  const biRef = useRef(bi);
  biRef.current = bi;

  const canManage = hasPermission(REQUIRED_PERMISSION);

  const [activeTab, setActiveTab] = useState<UserTab>('users');
  const [isLoading, setIsLoading] = useState(canManage);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [users, setUsers] = useState<UserListItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [viewingProfileUserId, setViewingProfileUserId] = useState<string | null>(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [isInviting, setIsInviting] = useState(false);
  const [lastInviteLink, setLastInviteLink] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isSavingRole, setIsSavingRole] = useState(false);

  const actorPermissions =
    user?.permissions && user.permissions.length > 0
      ? user.permissions
      : DEFAULT_ASSIGNABLE_PERMISSIONS;

  const loadAllData = useCallback(async () => {
    if (!canManage) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    setErrorRequestId(null);

    try {
      const [usersRes, rolesRes, auditRes] = await Promise.allSettled([
        apiClient.get<{
          users?: Array<{
            id: string;
            name: string;
            email: string;
            role: string;
            twoFactorEnrolled: boolean;
            status: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE';
          }>;
          invitations?: Array<{
            id: string;
            email: string;
            role: string;
          }>;
        }>(ADMIN_USERS_ENDPOINT),
        apiClient.get<RoleItem[]>(ADMIN_ROLES_ENDPOINT),
        apiClient.get<
          | Array<{
              id: string;
              action: string;
              entityType?: string;
              entityId?: string;
              actorEmail?: string;
              userId?: string;
              actorId?: string;
              actorRole?: string;
              ipAddress?: string;
              createdAt?: string;
              summary?: string;
            }>
          | {
              data?: Array<{
                id: string;
                action: string;
                entityType?: string;
                entityId?: string;
                actorEmail?: string;
                userId?: string;
                actorId?: string;
                actorRole?: string;
                ipAddress?: string;
                createdAt?: string;
                summary?: string;
              }>;
            }
        >(AUDIT_LOGS_ENDPOINT),
      ]);

      if (usersRes.status === 'fulfilled') {
        const activeUsers: UserListItem[] = (usersRes.value.users ?? []).map((u) => ({
          ...u,
          isInvitation: false,
        }));
        const pendingInvites: UserListItem[] = (usersRes.value.invitations ?? []).map((inv) => ({
          id: inv.id,
          name: biRef.current('Pending Invitation', 'অপেক্ষমান আমন্ত্রণ'),
          email: inv.email,
          role: inv.role,
          twoFactorEnrolled: false,
          status: 'INVITED',
          isInvitation: true,
        }));
        setUsers([...activeUsers, ...pendingInvites]);
      } else {
        setUsers([]);
        const parsed = extractErrorMessage(
          usersRes.reason,
          biRef.current('Failed to load users.', 'ব্যবহারকারী লোড করতে ব্যর্থ হয়েছে।'),
        );
        setErrorMessage(parsed.message);
        setErrorRequestId(parsed.requestId);
      }

      if (rolesRes.status === 'fulfilled') {
        setRoles(Array.isArray(rolesRes.value) ? rolesRes.value : []);
      } else {
        setRoles([]);
      }

      if (auditRes.status === 'fulfilled') {
        const raw = auditRes.value;
        const rows = Array.isArray(raw) ? raw : (raw?.data ?? []);
        setAuditLogs(
          rows.map((r) => ({
            id: r.id,
            action: r.action,
            entityName: `${r.entityType || 'Record'}${r.entityId ? ` (${r.entityId.slice(0, 8)})` : ''}`,
            actorEmail: r.actorEmail || r.actorId || r.userId || 'system',
            actorRole: r.actorRole || 'STAFF',
            ipAddress: r.ipAddress || '-',
            timestamp: r.createdAt
              ? new Date(r.createdAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })
              : '-',
            diffSummary: r.summary || r.action,
          })),
        );
      } else {
        setAuditLogs([]);
      }
    } finally {
      setIsLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

  const reloadFresh = async () => {
    clearApiCache('/api/v1/auth/admin');
    clearApiCache('/api/v1/audit-logs');
    await loadAllData();
  };

  const handleToggleTwoFactor = async (targetUser: UserListItem) => {
    if (targetUser.isInvitation) return;
    const newStatus = !targetUser.twoFactorEnrolled;
    setErrorMessage(null);
    setErrorRequestId(null);
    try {
      await apiClient.post(`/api/v1/auth/admin/users/${targetUser.id}/2fa`, {
        enabled: newStatus,
      });
      setUsers((prev) =>
        prev.map((item) =>
          item.id === targetUser.id ? { ...item, twoFactorEnrolled: newStatus } : item,
        ),
      );
      clearApiCache('/api/v1/auth/admin');
      clearApiCache('/api/v1/audit-logs');
      setSuccessMessage(
        bi(
          `2-Factor Authentication has been ${newStatus ? 'enabled' : 'disabled'} for ${targetUser.name}.`,
          `${targetUser.name} এর জন্য ২-ফ্যাক্টর অথেন্টিকেশন সফলভাবে ${newStatus ? 'চালু' : 'বন্ধ'} করা হয়েছে।`,
        ),
      );
    } catch (err) {
      const parsed = extractErrorMessage(
        err,
        bi(
          'Unable to update 2-Factor Authentication status',
          '২-ফ্যাক্টর অথেন্টিকেশন স্ট্যাটাস পরিবর্তন করা সম্ভব হয়নি',
        ),
      );
      setErrorMessage(parsed.message);
      setErrorRequestId(parsed.requestId);
    }
  };

  const handleInviteUser = async (payload: InviteUserPayload): Promise<boolean> => {
    setIsInviting(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    try {
      const res = await apiClient.post<{
        invitation?: { id?: string; email?: string; invitationToken?: string };
      }>('/api/v1/auth/invitations', payload);

      const token = res?.invitation?.invitationToken;
      if (token && typeof window !== 'undefined') {
        setLastInviteLink(`${window.location.origin}/invite/${token}`);
        setCopiedInvite(false);
      }

      setSuccessMessage(
        bi(
          `Invitation created for "${payload.email}" (${payload.role})! Share the activation link below.`,
          `"${payload.email}" (${payload.role})-এর জন্য আমন্ত্রণপত্র তৈরি হয়েছে! নিচের লিংকটি শেয়ার করুন।`,
        ),
      );
      setShowInviteModal(false);
      await reloadFresh();
      return true;
    } catch (err) {
      const parsed = extractErrorMessage(
        err,
        bi('Failed to send invitation.', 'আমন্ত্রণপত্র পাঠাতে ব্যর্থ হয়েছে।'),
      );
      setErrorMessage(parsed.message);
      setErrorRequestId(parsed.requestId);
      return false;
    } finally {
      setIsInviting(false);
    }
  };

  const handleSaveCustomRole = async (payload: CreateRolePayload): Promise<boolean> => {
    if (!payload.name) {
      setErrorMessage(bi('Please enter a custom role name', 'কাস্টম রোলের নাম প্রদান করুন'));
      return false;
    }
    setIsSavingRole(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    try {
      const created = await apiClient.post<RoleItem>(ADMIN_ROLES_ENDPOINT, payload);
      setSuccessMessage(
        bi(
          `Custom role "${created.name}" (${created.permissions.length} permissions) saved successfully.`,
          `কাস্টম রোল "${created.name}" (${created.permissions.length} টি পারমিশন সহ) সফলভাবে সংরক্ষিত হয়েছে।`,
        ),
      );
      await reloadFresh();
      return true;
    } catch (err) {
      const parsed = extractErrorMessage(
        err,
        bi('Failed to save custom role.', 'কাস্টম রোল সংরক্ষণ করতে ব্যর্থ হয়েছে।'),
      );
      setErrorMessage(parsed.message);
      setErrorRequestId(parsed.requestId);
      return false;
    } finally {
      setIsSavingRole(false);
    }
  };

  return (
    <Can
      permission={REQUIRED_PERMISSION}
      fallback={
        <div className={`${CARD_CLASS} p-8 text-center space-y-2`}>
          <div className="mx-auto w-10 h-10 bg-slate-100 flex items-center justify-center">
            <LockIcon className="w-5 h-5 text-slate-600" />
          </div>
          <h1 className="text-base font-bold text-slate-900">
            {bi('Access Restricted', 'প্রবেশাধিকার সংরক্ষিত')}
          </h1>
          <p className="text-slate-500 text-xs">
            {bi(
              'Your account does not have permission to view users and security audits.',
              'ব্যবহারকারী ও নিরাপত্তা অডিট দেখার অনুমতি আপনার অ্যাকাউন্টে নেই।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-5">
        <div
          className={`${CARD_CLASS} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-[#EDF7EE] border border-[#2E7D32]/20 flex items-center justify-center shrink-0">
              <ShieldCheckIcon className="w-5 h-5 text-[#2E7D32]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {bi('Users, Roles & Security Audit', 'ব্যবহারকারী, রোল ও নিরাপত্তা অডিট')}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'User invitations, scoped permission role editor, and centralized audit logs',
                  'ব্যবহারকারী আমন্ত্রণ, নিয়ন্ত্রিত পারমিশন রোল এডিটর ও কেন্দ্রীয় অডিট লগ',
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void reloadFresh()}
            disabled={isLoading}
            className={OUTLINE_BTN_CLASS}
          >
            {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
          </button>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs flex items-center justify-between"
          >
            <div className="flex items-start gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold">{errorMessage}</p>
                {errorRequestId ? (
                  <p className="text-[11px] font-mono text-red-600">
                    {bi('Request ID:', 'অনুরোধ আইডি:')} {errorRequestId}
                  </p>
                ) : null}
              </div>
            </div>
            <button type="button" onClick={() => setErrorMessage(null)} aria-label="Dismiss">
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        ) : null}

        {successMessage ? (
          <div className="p-3 bg-[#EDF7EE] border border-[#2E7D32]/30 text-[#2E7D32] text-xs font-medium space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircleIcon className="w-4 h-4 shrink-0" />
                <p>{successMessage}</p>
              </div>
              <button
                type="button"
                onClick={() => setSuccessMessage(null)}
                aria-label={bi('Dismiss', 'বন্ধ করুন')}
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            {lastInviteLink ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-[#2E7D32]/20">
                <input
                  type="text"
                  readOnly
                  value={lastInviteLink}
                  data-testid="invite-link-input"
                  className="flex-1 px-2.5 py-1.5 rounded-none bg-white border border-[#2E7D32]/30 font-mono text-xs text-slate-800"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(lastInviteLink);
                      setCopiedInvite(true);
                    }}
                    className={PRIMARY_BTN_CLASS}
                  >
                    {copiedInvite ? (
                      <span className="inline-flex items-center gap-1">
                        <CheckIcon className="w-3.5 h-3.5" />
                        {bi('Copied', 'কপি হয়েছে')}
                      </span>
                    ) : (
                      bi('Copy Link', 'লিংক কপি করুন')
                    )}
                  </button>
                  <a
                    href={lastInviteLink}
                    target="_blank"
                    rel="noreferrer"
                    className={OUTLINE_BTN_CLASS}
                  >
                    {bi('Open Link', 'লিংক খুলুন')}
                  </a>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 overflow-x-auto gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-none transition-colors whitespace-nowrap ${
              activeTab === 'users'
                ? 'bg-[#EDF7EE] text-[#2E7D32] border-b-2 border-[#2E7D32]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi(`Staff & Users (${users.length})`, `স্টাফ ও ব্যবহারকারী (${users.length})`)}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('roles')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-none transition-colors whitespace-nowrap ${
              activeTab === 'roles'
                ? 'bg-[#EDF7EE] text-[#2E7D32] border-b-2 border-[#2E7D32]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi(`Custom Role Editor (${roles.length})`, `কাস্টম রোল এডিটর (${roles.length})`)}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-none transition-colors whitespace-nowrap ${
              activeTab === 'audit'
                ? 'bg-[#EDF7EE] text-[#2E7D32] border-b-2 border-[#2E7D32]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi(
              `Security Audit Log (${auditLogs.length})`,
              `নিরাপত্তা অডিট লগ (${auditLogs.length})`,
            )}
          </button>
        </div>

        {activeTab === 'users' ? (
          <UsersTableTab
            users={users}
            isLoading={isLoading}
            bi={bi}
            onOpenInvite={() => setShowInviteModal(true)}
            onViewProfile={setViewingProfileUserId}
            onToggleTwoFactor={(u) => void handleToggleTwoFactor(u)}
          />
        ) : null}

        {activeTab === 'roles' ? (
          <RolesEditorTab
            roles={roles}
            actorPermissions={actorPermissions}
            isSavingRole={isSavingRole}
            bi={bi}
            onSaveRole={handleSaveCustomRole}
          />
        ) : null}

        {activeTab === 'audit' ? <AuditLogTab auditLogs={auditLogs} bi={bi} /> : null}

        <InviteUserModal
          isOpen={showInviteModal}
          isInviting={isInviting}
          bi={bi}
          onClose={() => setShowInviteModal(false)}
          onSubmit={handleInviteUser}
        />

        <UserProfileModal
          userId={viewingProfileUserId}
          onClose={() => setViewingProfileUserId(null)}
        />
      </div>
    </Can>
  );
}
