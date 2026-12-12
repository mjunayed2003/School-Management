import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ComplaintsStaffInboxPage from '../app/(dashboard)/dashboard/complaints/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/complaints',
  useSearchParams: () => new URLSearchParams(),
}));

const MANAGER_USER: CurrentUser = {
  id: 'usr-principal-1',
  name: 'Principal Rahman',
  role: 'PRINCIPAL',
  permissions: ['complaint.manage', 'complaint.submit'],
};

const TEACHER_USER: CurrentUser = {
  id: 'usr-teacher-1',
  name: 'Abdullah Sir',
  role: 'TEACHER',
  permissions: ['complaint.submit'],
};

function renderComplaints(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <ComplaintsStaffInboxPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Complaints Dashboard Page (/dashboard/complaints)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('denies access when user lacks complaint.manage and skips API requests', () => {
    const getSpy = vi.spyOn(apiClient, 'get');
    renderComplaints(TEACHER_USER);

    expect(screen.getByText('Complaints Inbox Restricted')).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('loads real complaints, renders summary KPIs, and applies status/priority/search filters', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/complaints')) {
        return {
          data: [
            {
              id: 'cmp-1',
              trackingCode: 'CMP-1122334455667788',
              type: 'COMPLAINT',
              category: 'FACILITY',
              priority: 'URGENT',
              status: 'OPEN',
              assignedRole: 'PRINCIPAL',
              title: 'Broken lab cooling fan',
              description: 'Science lab fan stopped running.',
              isAnonymous: false,
              submitterName: 'Tasnim Student',
              dueDate: '2026-01-01T10:00:00.000Z',
              createdAt: '2026-12-01T10:00:00.000Z',
              notes: [
                {
                  id: 'note-1',
                  note: 'Electrician scheduled for inspection.',
                  authorName: 'Principal Rahman',
                  createdAt: '2026-12-02T10:00:00.000Z',
                },
              ],
            },
          ],
          total: 1,
          meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
          summary: { open: 3, inProgress: 2, resolved: 4, closed: 1, overdue: 1, total: 10 },
        };
      }
      return {};
    });

    renderComplaints(MANAGER_USER);

    await waitFor(() => {
      expect(screen.getByTestId('complaint-card-cmp-1')).toBeTruthy();
    });

    expect(screen.getByTestId('complaints-open-count').textContent).toBe('3');
    expect(screen.getByTestId('complaints-progress-count').textContent).toBe('2');
    expect(screen.getByTestId('complaints-overdue-count').textContent).toBe('1');
    expect(screen.getByTestId('complaints-resolved-count').textContent).toBe('5');
    expect(screen.getByText('Tasnim Student')).toBeTruthy();
    expect(screen.getByText(/SLA Overdue/)).toBeTruthy();

    // Verify PeopleDesk green button styling
    const createBtn = screen.getByRole('button', { name: /\+ Log Complaint \/ Suggestion/i });
    expect(createBtn.className).toContain('bg-[#2E7D32]');
    expect(createBtn.className).toContain('rounded-none');

    // Switch status tab to OPEN and submit search
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    const searchInput = screen.getByPlaceholderText(/Search title or CMP code/i);
    fireEvent.change(searchInput, { target: { value: 'CMP-1122' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/complaints?page=1&limit=20&status=OPEN&search=CMP-1122'),
      );
    });
  });

  it('creates complaint, adds internal note, and updates status + assignedRole via real APIs', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/complaints/cmp-2')) {
        return {
          id: 'cmp-2',
          trackingCode: 'CMP-AABBCCDD11223344',
          type: 'COMPLAINT',
          category: 'DISCIPLINE',
          priority: 'HIGH',
          status: 'OPEN',
          assignedRole: 'PRINCIPAL',
          title: 'Bus gate congestion',
          description: 'School gate crowded during dismissal.',
          isAnonymous: true,
          createdAt: '2026-12-01T10:00:00.000Z',
          notes: [
            {
              id: 'n-existing',
              note: 'Security alerted.',
              authorName: 'Principal Rahman',
              createdAt: '2026-12-01T11:00:00.000Z',
            },
          ],
        };
      }
      if (url.startsWith('/api/v1/complaints')) {
        return {
          data: [
            {
              id: 'cmp-2',
              trackingCode: 'CMP-AABBCCDD11223344',
              type: 'COMPLAINT',
              category: 'DISCIPLINE',
              priority: 'HIGH',
              status: 'OPEN',
              assignedRole: 'PRINCIPAL',
              title: 'Bus gate congestion',
              description: 'School gate crowded during dismissal.',
              isAnonymous: true,
              createdAt: '2026-12-01T10:00:00.000Z',
              notes: [],
            },
          ],
          total: 1,
          meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
          summary: { open: 1, inProgress: 0, resolved: 0, closed: 0, overdue: 0, total: 1 },
        };
      }
      return {};
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      id: 'cmp-3',
      trackingCode: 'CMP-NEW00001',
    });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({ success: true });

    renderComplaints(MANAGER_USER);

    await waitFor(() => {
      expect(screen.getByTestId('complaint-card-cmp-2')).toBeTruthy();
    });

    // Open Create Modal and submit
    fireEvent.click(screen.getByRole('button', { name: /\+ Log Complaint \/ Suggestion/i }));
    fireEvent.change(screen.getByPlaceholderText(/Broken classroom fan/i), {
      target: { value: 'Library light flickering' },
    });
    const modalTextboxes = screen.getAllByRole('textbox');
    fireEvent.change(modalTextboxes[1]!, {
      target: { value: 'Second floor study hall tube light needs replacement.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/complaints', {
        title: 'Library light flickering',
        description: 'Second floor study hall tube light needs replacement.',
        category: 'FACILITY',
        type: 'COMPLAINT',
        priority: 'MEDIUM',
        isAnonymous: false,
      });
    });

    // Open Investigate Modal
    fireEvent.click(screen.getByRole('button', { name: /Investigate & Resolve/i }));

    await waitFor(() => {
      expect(screen.getByText('Security alerted.')).toBeTruthy();
    });

    // Add internal note
    fireEvent.change(screen.getByPlaceholderText(/Investigation update/i), {
      target: { value: 'Assigned discipline officer on duty.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/complaints/cmp-2/notes', {
        note: 'Assigned discipline officer on duty.',
        isInternal: true,
      });
    });

    await waitFor(() => {
      expect(
        (screen.getByRole('button', { name: 'Update Status' }) as HTMLButtonElement).disabled,
      ).toBe(false);
    });

    // Update status + assignedRole + resolutionSummary
    const dialog = screen.getByRole('dialog');
    const selects = dialog.querySelectorAll('select');
    fireEvent.change(selects[0]!, { target: { value: 'RESOLVED' } });
    fireEvent.change(selects[1]!, { target: { value: 'DISCIPLINE_COMMITTEE' } });
    const summaryArea = dialog.querySelector('textarea')!;
    fireEvent.change(summaryArea, { target: { value: 'Added two crossing guards at gate.' } });
    fireEvent.submit(dialog.querySelector('form')!);

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith('/api/v1/complaints/cmp-2/status', {
        status: 'RESOLVED',
        assignedRole: 'DISCIPLINE_COMMITTEE',
        resolutionSummary: 'Added two crossing guards at gate.',
      });
    });
  });
});
