import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardAttendanceHub } from '@/app/(dashboard)/dashboard/_components/dashboard-attendance-hub';

const mockGet = vi.fn();
const mockPost = vi.fn();
let mockRole = 'PRINCIPAL';

vi.mock('@/lib/api-client', () => ({
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
  ApiClientError: class ApiClientError extends Error {
    constructor(message: string) {
      super(message);
    }
  },
}));

vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({
    user: {
      id: 'user-1',
      tenantId: 'tenant-1',
      role: mockRole,
      fullName: 'Test User',
    },
  }),
}));

vi.mock('@/lib/i18n/dashboard-i18n', () => ({
  useDashboardI18n: () => ({
    locale: 'en',
    bi: (en: string) => en,
  }),
}));

vi.mock('@/components/attendance/peopledesk-attendance-calendar', () => ({
  PeopleDeskAttendanceCalendar: ({ titleEn }: { titleEn: string }) => (
    <div data-testid="mock-calendar">{titleEn}</div>
  ),
}));

vi.mock('@/components/attendance/my-staff-attendance-view', () => ({
  MyStaffAttendanceView: () => <div data-testid="mock-self-cal" />,
}));

vi.mock('@/app/(dashboard)/dashboard/attendance/_components/attendance-setup-panel', () => ({
  AttendanceSetupPanel: () => <div data-testid="mock-setup" />,
  formatTime12h: (t: string) => t,
}));

vi.mock('@/app/(dashboard)/dashboard/attendance/_components/daily-operations-panel', () => ({
  DailyOperationsPanel: () => <div data-testid="mock-ops" />,
}));

vi.mock('@/app/(dashboard)/dashboard/attendance/_components/student-calendar-panel', () => ({
  StudentCalendarPanel: () => <div data-testid="mock-student-cal" />,
}));

describe('DashboardAttendanceHub — Staff Daily List Quick Mark (Device-Offline Fallback)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRole = 'PRINCIPAL';

    mockGet.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/attendance/staff/roster')) {
        return {
          staff: [
            {
              staffKey: 't-1',
              userId: '11111111-1111-4111-8111-111111111111',
              teacherId: '22222222-2222-4222-8222-222222222222',
              name: 'Md. Karim',
              nameBn: 'মো. করিম',
              role: 'TEACHER',
              designation: 'Senior Teacher',
              record: { status: 'PRESENT', markMethod: 'BIOMETRIC' },
              monthSummary: { attendancePercentage: 95 },
            },
            {
              staffKey: 't-2',
              userId: '33333333-3333-4333-8333-333333333333',
              teacherId: '44444444-4444-4444-8444-444444444444',
              name: 'Mrs. Salma',
              nameBn: 'মিসেস সালমা',
              role: 'TEACHER',
              designation: 'Assistant Teacher',
              record: null,
              monthSummary: { attendancePercentage: 90 },
            },
          ],
        };
      }
      if (url.startsWith('/api/v1/attendance/staff/calendar')) {
        return {
          staff: {
            userId: '11111111-1111-4111-8111-111111111111',
            teacherId: '22222222-2222-4222-8222-222222222222',
            name: 'Md. Karim',
            nameBn: 'মো. করিম',
            role: 'TEACHER',
            designation: 'Senior Teacher',
          },
          weeklyOffDays: ['FRIDAY'],
          holidays: [],
          summary: {
            presentDays: 18,
            lateDays: 0,
            onLeaveDays: 0,
            absentDays: 0,
            halfDayDays: 0,
            holidayDays: 0,
            totalMarkedDays: 18,
            attendancePercentage: 95,
          },
          records: [],
        };
      }
      return {};
    });

    mockPost.mockResolvedValue({ ok: true });
  });

  it('switches to Daily List, updates teacher status immediately on click, and supports Mark All Present', async () => {
    render(<DashboardAttendanceHub />);

    await waitFor(() => {
      expect(screen.getByTestId('staff-view-list-btn')).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId('staff-view-list-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('staff-daily-list-panel')).toBeTruthy();
      expect(screen.getByTestId('staff-row-t-1')).toBeTruthy();
      expect(screen.getByTestId('staff-row-t-2')).toBeTruthy();
    });

    // Click Late on Mrs. Salma (t-2) -> instant POST /api/v1/attendance/staff
    fireEvent.click(screen.getByTestId('staff-mark-t-2-LATE'));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        '/api/v1/attendance/staff',
        expect.objectContaining({
          userId: '33333333-3333-4333-8333-333333333333',
          teacherId: '44444444-4444-4444-8444-444444444444',
          status: 'LATE',
        }),
      );
    });

    // Click Mark All Present -> POST /api/v1/attendance/staff/bulk
    fireEvent.click(screen.getByTestId('staff-mark-all-present-btn'));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        '/api/v1/attendance/staff/bulk',
        expect.objectContaining({
          records: expect.arrayContaining([
            expect.objectContaining({
              userId: '11111111-1111-4111-8111-111111111111',
              status: 'PRESENT',
            }),
            expect.objectContaining({
              userId: '33333333-3333-4333-8333-333333333333',
              status: 'PRESENT',
            }),
          ]),
        }),
      );
    });
  });

  it('NEGATIVE ERROR: rolls back optimistic status and shows error alert when POST fails', async () => {
    mockPost.mockRejectedValueOnce(new Error('Permission denied'));
    render(<DashboardAttendanceHub />);

    await waitFor(() => {
      expect(screen.getByTestId('staff-view-list-btn')).toBeTruthy();
    });
    fireEvent.click(screen.getByTestId('staff-view-list-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('staff-mark-t-2-ABSENT')).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId('staff-mark-t-2-ABSENT'));

    await waitFor(() => {
      expect(screen.getByText('Failed to update attendance.')).toBeTruthy();
    });
    // Rolled back to unmarked (still shows Unmarked badge)
    expect(screen.getByText('Unmarked')).toBeTruthy();
  });

  it('NEGATIVE RBAC: non-principal Teacher never sees Staff Daily List controls', async () => {
    mockRole = 'TEACHER';
    render(<DashboardAttendanceHub />);

    await waitFor(() => {
      expect(screen.getByTestId('mock-student-cal')).toBeTruthy();
    });

    expect(screen.queryByTestId('staff-view-list-btn')).toBeNull();
    expect(screen.queryByTestId('staff-daily-list-panel')).toBeNull();
  });
});
