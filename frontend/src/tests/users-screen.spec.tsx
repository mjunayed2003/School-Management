import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import UsersAndRolesPage from '../app/(dashboard)/dashboard/users/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/users',
  useSearchParams: () => new URLSearchParams(),
}));

const ADMIN: CurrentUser = {
  id: 'usr-admin-1',
  name: 'Principal Admin',
  role: 'ADMIN',
  permissions: ['security.manage', 'student.read', 'attendance.mark'],
};

const TEACHER: CurrentUser = {
  id: 'usr-teacher-1',
  name: 'Teacher',
  role: 'TEACHER',
  permissions: ['student.read'],
};

function renderPage(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <UsersAndRolesPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Users, Roles & Security Audit Page (/dashboard/users)', () => {
  afterEach(() => {
    cleanup();
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('blocks users without security.manage and fires zero API requests', () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({});
    renderPage(TEACHER);
    expect(screen.getByText(/Access Restricted/i)).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('loads users, toggles 2FA, sends invitations, creates custom roles, and filters audit logs', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path === '/api/v1/auth/admin/users') {
        return {
          users: [
            {
              id: 'u-1',
              name: 'Kamrul Hasan',
              email: 'kamrul@school.edu.bd',
              role: 'TEACHER',
              twoFactorEnrolled: false,
              status: 'ACTIVE',
            },
          ],
          invitations: [{ id: 'inv-1', email: 'newstaff@school.edu.bd', role: 'ACCOUNTANT' }],
        };
      }
      if (path === '/api/v1/auth/admin/roles') {
        return [
          {
            id: 'role-1',
            name: 'TEACHER',
            description: 'Faculty role',
            isSystem: true,
            permissions: ['student.read'],
          },
        ];
      }
      if (path.includes('/audit-logs')) {
        return {
          data: [
            {
              id: 'aud-1',
              action: 'USER_LOGIN',
              entityType: 'User',
              entityId: 'u-1-12345678',
              actorEmail: 'kamrul@school.edu.bd',
              actorRole: 'TEACHER',
              ipAddress: '103.145.10.1',
              createdAt: '2026-12-05T10:00:00Z',
              summary: 'Successful login',
            },
            {
              id: 'aud-2',
              action: 'PII_REVEAL',
              entityType: 'Student',
              entityId: 'stu-1-123456',
              actorEmail: 'admin@school.edu.bd',
              actorRole: 'ADMIN',
              ipAddress: '103.145.10.2',
              createdAt: '2026-12-05T10:05:00Z',
              summary: 'Viewed guardian phone',
            },
          ],
        };
      }
      return [];
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (path: string) => {
      if (path.endsWith('/2fa')) return { success: true };
      if (path === '/api/v1/auth/invitations') {
        return {
          invitation: { id: 'inv-2', email: 'lib@school.edu.bd', invitationToken: 'tok-99' },
        };
      }
      if (path === '/api/v1/auth/admin/roles') {
        return {
          id: 'role-2',
          name: 'Exam Coordinator',
          description: 'Handles exams',
          isSystem: false,
          permissions: ['student.read'],
        };
      }
      return {};
    });

    renderPage(ADMIN);

    await waitFor(() => expect(screen.getByText('Kamrul Hasan')).toBeTruthy());
    expect(screen.getByText('newstaff@school.edu.bd')).toBeTruthy();

    // Toggle 2FA
    fireEvent.click(screen.getByTestId('toggle-2fa-u-1'));
    await waitFor(() =>
      expect(postSpy).toHaveBeenCalledWith('/api/v1/auth/admin/users/u-1/2fa', { enabled: true }),
    );

    // Invite user
    fireEvent.click(screen.getByTestId('open-invite-user-btn'));
    fireEvent.change(screen.getByPlaceholderText('staff@school.edu.bd'), {
      target: { value: 'lib@school.edu.bd' },
    });
    fireEvent.click(screen.getByTestId('submit-invite-user-btn'));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/auth/invitations', {
        email: 'lib@school.edu.bd',
        role: 'TEACHER',
      });
      expect((screen.getByTestId('invite-link-input') as HTMLInputElement).value).toContain(
        '/invite/tok-99',
      );
    });

    // Custom role editor
    fireEvent.click(screen.getByText(/Custom Role Editor/i));
    fireEvent.change(screen.getByLabelText(/Custom Role Name/i), {
      target: { value: 'Exam Coordinator' },
    });
    fireEvent.click(screen.getByLabelText('student.read'));
    fireEvent.click(screen.getByTestId('save-custom-role-btn'));
    await waitFor(() =>
      expect(postSpy).toHaveBeenCalledWith('/api/v1/auth/admin/roles', {
        name: 'Exam Coordinator',
        permissionCodes: ['student.read'],
      }),
    );

    // Security Audit Log filter
    fireEvent.click(screen.getByText(/Security Audit Log/i));
    await waitFor(() => expect(screen.getByText('PII_REVEAL')).toBeTruthy());
    fireEvent.change(screen.getByLabelText(/Filter by Action/i), { target: { value: 'PII' } });
    expect(screen.getByText('PII_REVEAL')).toBeTruthy();
    expect(screen.queryByText('USER_LOGIN')).toBeNull();
  });
});
