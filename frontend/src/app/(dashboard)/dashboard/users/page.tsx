'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Can } from '@/components/auth/can';
import { useAuth } from '@/lib/auth/auth-context';
import { Button, Input, Select, Modal } from '@/components/ui/index';
import { CheckIcon, LockIcon, XIcon } from '@/components/ui/icons';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { UserProfileModal } from './_components/user-profile-modal';

type UserTab = 'users' | 'roles' | 'audit';

interface UserListItem {
  id: string;
  name: string;
  email: string;
  role: string;
  twoFactorEnrolled: boolean;
  status: 'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'INACTIVE';
  isInvitation?: boolean;
}

interface RoleItem {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
}

interface AuditLogEntry {
  id: string;
  action: string;
  entityName: string;
  actorEmail: string;
  actorRole: string;
  ipAddress: string;
  timestamp: string;
  diffSummary: string;
}

const DEFAULT_ASSIGNABLE_PERMISSIONS = [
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

export default function UsersAndRolesPage() {
  const { user } = useAuth();
  const { bi } = useDashboardI18n();
  const [activeTab, setActiveTab] = useState<UserTab>('users');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // 1. User Management State
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [viewingProfileUserId, setViewingProfileUserId] = useState<string | null>(null);

  // Invite Modal
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteRole, setInviteRole] = useState('TEACHER');
  const [isInviting, setIsInviting] = useState(false);
  const [lastInviteLink, setLastInviteLink] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // 2. Custom Role Editor State
  const actorPermissions =
    user?.permissions && user.permissions.length > 0
      ? user.permissions
      : DEFAULT_ASSIGNABLE_PERMISSIONS;
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [customRoleName, setCustomRoleName] = useState('');
  const [customRoleDescription, setCustomRoleDescription] = useState('');
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [isSavingRole, setIsSavingRole] = useState(false);

  // 3. Audit Log Viewer State
  const [auditFilterAction, setAuditFilterAction] = useState('');
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const loadAllData = useCallback(async () => {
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
        }>('/api/v1/auth/admin/users'),
        apiClient.get<RoleItem[]>('/api/v1/auth/admin/roles'),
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
        >('/api/v1/audit-logs?limit=50'),
      ]);

      if (usersRes.status === 'fulfilled') {
        const activeUsers: UserListItem[] = (usersRes.value.users ?? []).map((u) => ({
          ...u,
          isInvitation: false,
        }));
        const pendingInvites: UserListItem[] = (usersRes.value.invitations ?? []).map((inv) => ({
          id: inv.id,
          name: bi('Pending Invitation', 'অপেক্ষমান আমন্ত্রণ'),
          email: inv.email,
          role: inv.role,
          twoFactorEnrolled: false,
          status: 'INVITED',
          isInvitation: true,
        }));
        setUsers([...activeUsers, ...pendingInvites]);
      } else {
        setUsers([]);
        const err = usersRes.reason;
        if (err instanceof ApiClientError) {
          setErrorMessage(err.userMessage || err.message);
          setErrorRequestId(err.requestId || null);
        }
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
  }, [bi]);

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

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
      setSuccessMessage(
        bi(
          `2-Factor Authentication has been ${newStatus ? 'enabled' : 'disabled'} for ${targetUser.name}.`,
          `${targetUser.name} এর জন্য ২-ফ্যাক্টর অথেন্টিকেশন সফলভাবে ${newStatus ? 'চালু' : 'বন্ধ'} করা হয়েছে।`,
        ),
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage || err.message);
        setErrorRequestId(err.requestId || null);
      } else {
        setErrorMessage(
          bi(
            'Unable to update 2-Factor Authentication status',
            '২-ফ্যাক্টর অথেন্টিকেশন স্ট্যাটাস পরিবর্তন করা সম্ভব হয়নি',
          ),
        );
      }
    }
  };

  const handleTogglePermission = (perm: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsInviting(true);
    setErrorMessage(null);
    setErrorRequestId(null);

    try {
      const res = await apiClient.post<{
        invitation?: { id?: string; email?: string; invitationToken?: string };
      }>('/api/v1/auth/invitations', {
        email: inviteEmail.trim(),
        ...(invitePhone.trim() ? { phone: invitePhone.trim() } : {}),
        role: inviteRole,
      });

      const token = res?.invitation?.invitationToken;
      if (token && typeof window !== 'undefined') {
        setLastInviteLink(`${window.location.origin}/invite/${token}`);
        setCopiedInvite(false);
      }

      setSuccessMessage(
        bi(
          `Invitation created for "${inviteEmail.trim()}" (${inviteRole})! Share the activation link below.`,
          `"${inviteEmail.trim()}" (${inviteRole})-এর জন্য আমন্ত্রণপত্র তৈরি হয়েছে! নিচের লিংকটি শেয়ার করুন।`,
        ),
      );
      setShowInviteModal(false);
      setInviteEmail('');
      setInvitePhone('');
      await loadAllData();
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage || err.message);
        setErrorRequestId(err.requestId || null);
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : bi('Failed to send invitation.', 'আমন্ত্রণপত্র পাঠাতে ব্যর্থ হয়েছে।'),
        );
      }
    } finally {
      setIsInviting(false);
    }
  };

  const handleSaveCustomRole = async () => {
    if (!customRoleName.trim()) {
      setErrorMessage(bi('Please enter a custom role name', 'কাস্টম রোলের নাম প্রদান করুন'));
      return;
    }
    setIsSavingRole(true);
    setErrorMessage(null);
    setErrorRequestId(null);
    try {
      const created = await apiClient.post<RoleItem>('/api/v1/auth/admin/roles', {
        name: customRoleName.trim(),
        ...(customRoleDescription.trim() ? { description: customRoleDescription.trim() } : {}),
        permissionCodes: selectedPermissions,
      });
      setSuccessMessage(
        bi(
          `Custom role "${created.name}" (${created.permissions.length} permissions) saved successfully.`,
          `কাস্টম রোল "${created.name}" (${created.permissions.length} টি পারমিশন সহ) সফলভাবে সংরক্ষিত হয়েছে।`,
        ),
      );
      setCustomRoleName('');
      setCustomRoleDescription('');
      setSelectedPermissions([]);
      await loadAllData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.userMessage || err.message);
        setErrorRequestId(err.requestId || null);
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : bi('Failed to save custom role.', 'কাস্টম রোল সংরক্ষণ করতে ব্যর্থ হয়েছে।'),
        );
      }
    } finally {
      setIsSavingRole(false);
    }
  };

  return (
    <Can
      permission="security.manage"
      fallback={
        <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
          <p className="text-rose-600 font-bold text-base">
            {bi('Access Restricted', 'প্রবেশাধিকার সংরক্ষিত')}
          </p>
          <p className="text-slate-500 text-xs mt-1">
            {bi(
              'Your account does not have permission to view users and security audits.',
              'ব্যবহারকারী ও নিরাপত্তা অডিট দেখার অনুমতি আপনার অ্যাকাউন্টে নেই।',
            )}
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {bi('Users, Roles & Security Audit', 'ব্যবহারকারী, রোল ও নিরাপত্তা অডিট')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {bi(
                'User invitations, scoped permission role editor, and centralized audit logs',
                'ব্যবহারকারী আমন্ত্রণ, নিয়ন্ত্রিত পারমিশন রোল এডিটর ও কেন্দ্রীয় অডিট লগ',
              )}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadAllData()}
            disabled={isLoading}
          >
            {isLoading ? bi('Refreshing...', 'লোড হচ্ছে...') : bi('Refresh', 'রিফ্রেশ')}
          </Button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm space-y-1"
          >
            <p className="font-semibold">{errorMessage}</p>
            {errorRequestId && (
              <p className="text-[11px] font-mono text-rose-600">
                {bi('Request ID:', 'অনুরোধ আইডি (Request ID):')} {errorRequestId}
              </p>
            )}
          </div>
        )}

        {successMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium space-y-2">
            <div className="flex items-center justify-between">
              <p>{successMessage}</p>
              <button
                type="button"
                onClick={() => setSuccessMessage(null)}
                className="text-emerald-600 hover:text-emerald-900 ml-3 inline-flex items-center"
                aria-label={bi('Dismiss', 'বন্ধ করুন')}
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            {lastInviteLink && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-emerald-200">
                <input
                  type="text"
                  readOnly
                  value={lastInviteLink}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 font-mono text-xs text-slate-800"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(lastInviteLink);
                      setCopiedInvite(true);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    {copiedInvite ? (
                      <span className="inline-flex items-center gap-1">
                        <CheckIcon className="w-3.5 h-3.5" />
                        {bi('Copied', 'কপি হয়েছে')}
                      </span>
                    ) : (
                      bi('Copy Link', 'লিংক কপি করুন')
                    )}
                  </button>
                  <a
                    href={lastInviteLink}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg border border-emerald-400 bg-white hover:bg-emerald-100 text-emerald-900 text-xs font-semibold"
                  >
                    {bi('Open Link', 'লিংক খুলুন')}
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 overflow-x-auto no-scrollbar space-x-2 rtl:space-x-reverse pb-1">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'users'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi(`Staff & Users (${users.length})`, `স্টাফ ও ব্যবহারকারী (${users.length})`)}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('roles')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'roles'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi(`Custom Role Editor (${roles.length})`, `কাস্টম রোল এডিটর (${roles.length})`)}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === 'audit'
                ? 'border-b-2 border-brand-primary text-brand-primary font-bold bg-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {bi(
              `Security Audit Log (${auditLogs.length})`,
              `নিরাপত্তা অডিট লগ (${auditLogs.length})`,
            )}
          </button>
        </div>

        {/* Tab 1: Staff & Users */}
        {activeTab === 'users' && (
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">
                {bi('Registered & Invited Users', 'নিবন্ধিত ও আমন্ত্রিত ব্যবহারকারী তালিকা')}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder={bi('Search by name, email or role...', 'নাম, ইমেইল বা রোল খুঁজুন...')}
                  className="px-3 py-1.5 text-xs border border-slate-300 bg-white text-slate-900 w-56"
                />
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setShowInviteModal(true)}
                >
                  {bi('+ Invite User', '+ ব্যবহারকারী আমন্ত্রণ জানান')}
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              {isLoading ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  {bi('Loading users...', 'ব্যবহারকারী লোড হচ্ছে...')}
                </p>
              ) : users.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  {bi('No staff accounts found.', 'কোনো স্টাফ অ্যাকাউন্ট পাওয়া যায়নি।')}
                </p>
              ) : (
                <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Name & Email', 'নাম ও ইমেইল')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Assigned Role', 'বরাদ্দকৃত রোল')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold text-center">
                        {bi('2-Step Verification (2FA)', '২-স্টেপ ভেরিফিকেশন (2FA)')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">{bi('Status', 'স্ট্যাটাস')}</th>
                      <th className="py-2.5 px-4 font-semibold text-right">
                        {bi('Actions', 'অ্যাকশন')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users
                      .filter((u) => {
                        const q = userSearch.trim().toLowerCase();
                        if (!q) return true;
                        return [u.name, u.email, u.role, u.status]
                          .join(' ')
                          .toLowerCase()
                          .includes(q);
                      })
                      .map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-4">
                            {u.isInvitation ? (
                              <p className="font-semibold text-slate-900">{u.name}</p>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setViewingProfileUserId(u.id)}
                                className="font-semibold text-slate-900 hover:text-[#2E7D32] hover:underline text-left cursor-pointer"
                              >
                                {u.name}
                              </button>
                            )}
                            <p className="text-xs text-slate-500 font-mono">{u.email}</p>
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="font-mono font-semibold text-brand-primary bg-brand-primary/10 px-2 py-0.5 rounded text-xs">
                              {u.role}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                                u.twoFactorEnrolled
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {u.twoFactorEnrolled ? (
                                <span className="inline-flex items-center gap-1">
                                  <CheckIcon className="w-3 h-3" />
                                  {bi('Active (On)', 'সক্রিয় (অন)')}
                                </span>
                              ) : (
                                bi('Inactive (Off)', 'নিষ্ক্রিয় (অফ)')
                              )}
                            </span>
                          </td>
                          <td className="py-2.5 px-4">
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                                u.status === 'ACTIVE'
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-slate-100 text-slate-800'
                              }`}
                            >
                              {u.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {u.isInvitation ? (
                              <span className="text-[11px] text-slate-400">
                                {bi('Awaiting signup', 'নিবন্ধনের অপেক্ষায়')}
                              </span>
                            ) : (
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setViewingProfileUserId(u.id)}
                                  className="text-[11px] px-2.5 py-1 font-bold border border-[#2E7D32] text-[#2E7D32] bg-white hover:bg-[#2E7D32] hover:text-white transition-colors cursor-pointer"
                                >
                                  {bi('View Profile', 'প্রোফাইল দেখুন')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleTwoFactor(u)}
                                  className={`text-[11px] px-2.5 py-1 font-bold border transition-colors cursor-pointer ${
                                    u.twoFactorEnrolled
                                      ? 'border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100'
                                      : 'border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                                  }`}
                                >
                                  {u.twoFactorEnrolled
                                    ? bi('Disable 2FA', '২FA বন্ধ করুন')
                                    : bi('Enable 2FA', '২FA চালু করুন')}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Custom Role Editor */}
        {activeTab === 'roles' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-6">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {bi(
                    'Create Custom Role & Permission Matrix',
                    'কাস্টম রোল তৈরি ও পারমিশন ম্যাট্রিক্স',
                  )}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                  <LockIcon className="w-3.5 h-3.5 text-[#2E7D32] shrink-0" />
                  <span>
                    {bi(
                      'Security Rule: You can only grant permissions that you possess yourself.',
                      'নিরাপত্তা নিয়ম: আপনি শুধুমাত্র নিজের অর্জিত পারমিশনসমূহ অন্য কাস্টম রোলে বরাদ্দ করতে পারেন।',
                    )}
                  </span>
                </p>
              </div>

              <div className="space-y-4">
                <Input
                  label={bi('Custom Role Name', 'কাস্টম রোলের নাম')}
                  value={customRoleName}
                  onChange={(e) => setCustomRoleName(e.target.value)}
                  placeholder={bi(
                    'e.g., Senior Math Teacher & Exam Assistant',
                    'যেমন: সিনিয়র গণিত শিক্ষক ও পরীক্ষা সহকারী',
                  )}
                  required
                />
                <Input
                  label={bi('Role Description', 'রোলের বিবরণ')}
                  value={customRoleDescription}
                  onChange={(e) => setCustomRoleDescription(e.target.value)}
                  placeholder={bi(
                    'Briefly describe responsibilities and scope...',
                    'দায়িত্ব ও পরিধি সংক্ষেপে লিখুন...',
                  )}
                />

                <div className="space-y-2 pt-2">
                  <span className="text-xs font-bold text-slate-700 block">
                    {bi(
                      `Assignable Permissions (${actorPermissions.length} permissions available):`,
                      `বরাদ্দযোগ্য পারমিশন তালিকা (${actorPermissions.length} টি পারমিশন উপলব্ধ):`,
                    )}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50 p-4 rounded-xl border border-slate-200 max-h-64 overflow-y-auto">
                    {actorPermissions.map((perm) => (
                      <label
                        key={perm}
                        className="flex items-center space-x-2 rtl:space-x-reverse text-xs cursor-pointer p-1.5 hover:bg-slate-100 rounded"
                      >
                        <input
                          type="checkbox"
                          checked={selectedPermissions.includes(perm)}
                          onChange={() => handleTogglePermission(perm)}
                          className="rounded text-brand-primary focus:ring-brand-primary"
                        />
                        <span className="font-mono text-slate-800">{perm}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <Button
                  type="button"
                  variant="primary"
                  isLoading={isSavingRole}
                  onClick={() => void handleSaveCustomRole()}
                >
                  {bi('Save Custom Role', 'কাস্টম রোল সংরক্ষণ করুন')}
                </Button>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                {bi('Existing Institution Roles', 'বিদ্যমান প্রাতিষ্ঠানিক রোলসমূহ')}
              </h2>
              {roles.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  {bi('No roles found.', 'কোনো রোল পাওয়া যায়নি।')}
                </p>
              ) : (
                <div className="space-y-3 max-h-[420px] overflow-y-auto">
                  {roles.map((r) => (
                    <div
                      key={r.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-slate-900 font-mono">{r.name}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                          {r.isSystem ? bi('System', 'সিস্টেম') : bi('Custom', 'কাস্টম')}
                        </span>
                      </div>
                      {r.description && <p className="text-xs text-slate-600">{r.description}</p>}
                      <div className="flex flex-wrap gap-1">
                        {r.permissions.slice(0, 8).map((p) => (
                          <span
                            key={p}
                            className="text-[10px] font-mono bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-600"
                          >
                            {p}
                          </span>
                        ))}
                        {r.permissions.length > 8 && (
                          <span className="text-[10px] text-slate-400">
                            +{r.permissions.length - 8} more
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Security Audit Log Viewer */}
        {activeTab === 'audit' && (
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {bi('Central Audit Trail (Audit Logs)', 'সেন্ট্রাল অডিট ট্রেইল (Audit Logs)')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bi(
                    'Every sensitive change and PII reveal is preserved via a tamper-evident hash chain',
                    'প্রতিটি সংবেদনশীল পরিবর্তন ও পিআইআই উন্মোচন হ্যাশ-চেইন দ্বারা সংরক্ষিত',
                  )}
                </p>
              </div>
              <div className="w-full sm:w-64">
                <Input
                  label={bi('Filter by Action', 'অ্যাকশন দিয়ে ফিল্টার করুন')}
                  value={auditFilterAction}
                  onChange={(e) => setAuditFilterAction(e.target.value)}
                  placeholder="e.g. LOGIN, PII_REVEAL..."
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              {auditLogs.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  {bi('No audit log records found yet.', 'এখনো কোনো অডিট লগ রেকর্ড পাওয়া যায়নি।')}
                </p>
              ) : (
                <table className="w-full text-xs sm:text-sm text-left rtl:text-right">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">{bi('Timestamp', 'টাইমস্ট্যাম্প')}</th>
                      <th className="py-2.5 px-4 font-semibold">{bi('Action', 'অ্যাকশন')}</th>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Target Entity', 'লক্ষ্য এনটিটি')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('User & Role', 'ব্যবহারকারী ও রোল')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('IP Address', 'আইপি ঠিকানা')}
                      </th>
                      <th className="py-2.5 px-4 font-semibold">
                        {bi('Description / Details', 'বিবরণ / ডিটেইলস')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditLogs
                      .filter(
                        (a) =>
                          !auditFilterAction.trim() ||
                          a.action.toLowerCase().includes(auditFilterAction.trim().toLowerCase()),
                      )
                      .map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-4 font-mono text-slate-500">{log.timestamp}</td>
                          <td className="py-2.5 px-4">
                            <span className="font-mono font-bold text-xs bg-slate-100 text-slate-900 px-2 py-0.5 rounded">
                              {log.action}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-medium text-slate-800">
                            {log.entityName}
                          </td>
                          <td className="py-2.5 px-4">
                            <p className="font-medium text-slate-900">{log.actorEmail}</p>
                            <p className="text-[10px] text-slate-500 font-mono">{log.actorRole}</p>
                          </td>
                          <td className="py-2.5 px-4 font-mono text-slate-600">{log.ipAddress}</td>
                          <td className="py-2.5 px-4 text-xs text-slate-700 max-w-xs">
                            {log.diffSummary}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* Invite User Modal */}
        <Modal
          isOpen={showInviteModal}
          onClose={() => setShowInviteModal(false)}
          title={bi('Invite New Staff or Teacher', 'নতুন স্টাফ বা শিক্ষককে আমন্ত্রণ জানান')}
          size="md"
        >
          <form onSubmit={(e) => void handleInviteUser(e)} className="space-y-4">
            <Input
              label={bi('Email Address', 'ইমেইল ঠিকানা')}
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="staff@school.edu.bd"
              required
            />
            <Input
              label={bi('Mobile Number (Optional)', 'মোবাইল নম্বর (ঐচ্ছিক)')}
              type="tel"
              value={invitePhone}
              onChange={(e) => setInvitePhone(e.target.value)}
              placeholder="017XXXXXXXX"
            />
            <Select
              label={bi('Assigned Role', 'বরাদ্দকৃত ভূমিকা (Role)')}
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              options={[
                { value: 'TEACHER', label: bi('Teacher', 'শিক্ষক (Teacher)') },
                {
                  value: 'CLASS_TEACHER',
                  label: bi('Class Teacher', 'শ্রেণি শিক্ষক (Class Teacher)'),
                },
                {
                  value: 'ACCOUNTANT',
                  label: bi('Accountant (Mandatory 2FA)', 'হিসাবরক্ষক (Accountant - Mandatory 2FA)'),
                },
                { value: 'LIBRARIAN', label: bi('Librarian', 'গ্রন্থাগারিক (Librarian)') },
              ]}
            />
            <div className="flex justify-end space-x-2 rtl:space-x-reverse pt-2">
              <Button type="button" variant="outline" onClick={() => setShowInviteModal(false)}>
                {bi('Cancel', 'বাতিল')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isInviting}>
                {bi('Send Invitation', 'আমন্ত্রণপত্র পাঠান')}
              </Button>
            </div>
          </form>
        </Modal>
        {/* Full User Profile Modal */}
        <UserProfileModal
          userId={viewingProfileUserId}
          onClose={() => setViewingProfileUserId(null)}
        />
      </div>
    </Can>
  );
}
