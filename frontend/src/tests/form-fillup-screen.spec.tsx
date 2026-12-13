import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import FormFillupDashboardPage from '../app/(dashboard)/dashboard/form-fillup/page';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { apiClient, clearApiCache } from '../lib/api-client';
import type { CurrentUser } from '../lib/auth/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/dashboard/form-fillup',
  useSearchParams: () => new URLSearchParams(),
}));

const staffUser: CurrentUser = {
  id: 'usr-exam-ctrl',
  name: 'Prof. Mahmud Hasan',
  role: 'ADMIN',
  permissions: ['formfillup.review', 'formfillup.export', 'admitcard.issue'],
};

const unauthorizedStudent: CurrentUser = {
  id: 'usr-student-1',
  name: 'Tanvir Ahmed',
  role: 'STUDENT',
  permissions: ['student.read'],
};

function renderPage(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <BrandingProvider>
        <AuthProvider initialUser={user}>
          <FormFillupDashboardPage />
        </AuthProvider>
      </BrandingProvider>
    </I18nProvider>,
  );
}

const sampleWindows = [
  {
    id: 'win-hsc-2026',
    title: 'HSC Final Form Fill-Up 2026',
    examType: 'HSC',
    startDate: '2026-03-01T00:00:00.000Z',
    endDate: '2026-03-31T23:59:59.000Z',
    regularFeePoisha: 250000,
    lateFeePoisha: 50000,
    minAttendancePercentage: 75,
    requireDuesCleared: true,
    requirePriorPassed: false,
    isPublished: true,
  },
];

const sampleCombinations = [
  {
    id: 'combo-sci-1',
    code: 'HSC-SCI',
    nameEn: 'Science Group',
    nameBn: 'বিজ্ঞান বিভাগ',
    stream: 'SCIENCE',
    compulsorySubjects: [{ code: 'BAN-101', nameEn: 'Bangla', nameBn: 'বাংলা' }],
    electiveSubjects: [
      { code: 'PHY-101', nameEn: 'Physics', nameBn: 'পদার্থবিজ্ঞান' },
      { code: 'CHE-101', nameEn: 'Chemistry', nameBn: 'রসায়ন' },
      { code: 'MAT-101', nameEn: 'Math', nameBn: 'গণিত' },
    ],
    fourthSubjectOptions: [{ code: 'BIO-101', nameEn: 'Biology', nameBn: 'জীববিজ্ঞান' }],
    minElectives: 3,
    maxElectives: 3,
    requiresFourthSubject: true,
    isActive: true,
  },
];

const sampleForms = [
  {
    id: 'form-sub-1',
    studentId: 'stu-101',
    windowId: 'win-hsc-2026',
    combinationId: 'combo-sci-1',
    attendancePercentage: 88.5,
    duesCleared: true,
    feeAmountPoisha: 250000,
    lateFeeApplied: false,
    paymentStatus: 'UNPAID',
    status: 'SUBMITTED',
    submittedAt: '2026-03-10T10:00:00.000Z',
    window: sampleWindows[0],
    combination: sampleCombinations[0],
    admitCard: null,
  },
  {
    id: 'form-paid-2',
    studentId: 'stu-102',
    windowId: 'win-hsc-2026',
    combinationId: 'combo-sci-1',
    attendancePercentage: 92,
    duesCleared: true,
    feeAmountPoisha: 250000,
    lateFeeApplied: false,
    paymentStatus: 'PAID',
    paymentReference: 'RCPT-009',
    status: 'PAID',
    submittedAt: '2026-03-08T10:00:00.000Z',
    window: sampleWindows[0],
    combination: sampleCombinations[0],
    admitCard: null,
  },
];

describe('FormFillupDashboardPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearApiCache();
  });

  it('denies access to unauthorized users without firing backend requests', () => {
    const getSpy = vi.spyOn(apiClient, 'get');
    renderPage(unauthorizedStudent);

    expect(screen.getByText(/Access Denied/i)).toBeDefined();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('loads real data and sends DTO-compliant decision payload on Approve & Reject', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('/form-fillup/windows')) return sampleWindows;
      if (url.includes('/form-fillup/forms')) return sampleForms;
      if (url.includes('/form-fillup/combinations')) return sampleCombinations;
      return [];
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({});

    renderPage(staffUser);

    await waitFor(() => {
      expect(screen.getByText('stu-101')).toBeDefined();
    });

    // Click Approve
    fireEvent.click(screen.getByRole('button', { name: /Approve/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/form-fillup/forms/form-sub-1/review', {
        decision: 'APPROVE',
      });
    });

    // Click Reject -> requires reason modal
    fireEvent.click(screen.getByRole('button', { name: /Reject/i }));
    const reasonInput = screen.getByLabelText(/Rejection Reason/i);
    fireEvent.change(reasonInput, { target: { value: 'Practical notebook incomplete' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Reject/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/form-fillup/forms/form-sub-1/review', {
        decision: 'REJECT',
        rejectionReason: 'Practical notebook incomplete',
      });
    });
  });

  it('issues admit card with optional center metadata and refreshes cleanly', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('/form-fillup/windows')) return sampleWindows;
      if (url.includes('/form-fillup/forms')) return sampleForms;
      if (url.includes('/form-fillup/combinations')) return sampleCombinations;
      return [];
    });
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ id: 'card-new-1' });

    renderPage(staffUser);

    await waitFor(() => {
      expect(screen.getByText('stu-102')).toBeDefined();
    });

    // Switch to Admit Card Issuance tab
    fireEvent.click(screen.getByRole('button', { name: /Admit Card Issuance/i }));
    fireEvent.click(screen.getByRole('button', { name: /Issue Admit Card/i }));

    fireEvent.change(screen.getByLabelText(/Exam Center Name/i), {
      target: { value: 'Dhaka College Center' },
    });
    fireEvent.change(screen.getByLabelText(/Center Code/i), {
      target: { value: 'DHK-101' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Issue & Generate QR/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/form-fillup/admit-cards', {
        formFillupId: 'form-paid-2',
        centerName: 'Dhaka College Center',
        centerCode: 'DHK-101',
      });
    });

    const beforeCalls = getSpy.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: /^Refresh$/i }));
    await waitFor(() => {
      expect(getSpy.mock.calls.length).toBeGreaterThan(beforeCalls);
    });
  });
});
