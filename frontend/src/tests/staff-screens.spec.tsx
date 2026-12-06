import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import FinancePage from '../app/(dashboard)/dashboard/finance/page';
import AttendancePage from '../app/(dashboard)/dashboard/attendance/page';
import ExamsPage from '../app/(dashboard)/dashboard/exams/page';
import PeoplePage from '../app/(dashboard)/dashboard/people/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { AuthProvider } from '../lib/auth/auth-context';
import { apiClient } from '../lib/api-client';
import type { CurrentUser } from '../lib/auth/types';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
}));

function renderWithUser(ui: React.ReactElement, user: CurrentUser) {
  return render(
    <I18nProvider>
      <AuthProvider initialUser={user}>{ui}</AuthProvider>
    </I18nProvider>,
  );
}

describe('Staff Dashboard Screens (Unit & Integration)', () => {
  const teacherUser: CurrentUser = {
    id: 'tch-01',
    name: 'সহকারী শিক্ষক',
    role: 'TEACHER',
    permissions: [
      'attendance.read',
      'attendance.mark',
      'marks.enter',
      'results.read',
      'student.read',
    ],
  };

  const accountantUser: CurrentUser = {
    id: 'acc-01',
    name: 'প্রধান হিসাবরক্ষক',
    role: 'ACCOUNTANT',
    permissions: [
      'invoice.read',
      'invoice.generate',
      'payment.collect',
      'payment.approve',
      'report.finance',
    ],
  };

  describe('Finance Access Control via <Can>', () => {
    it('blocks a teacher from accessing finance screens and displays permission fallback', () => {
      renderWithUser(<FinancePage />, teacherUser);

      expect(screen.getByText(/প্রবেশাধিকার সংরক্ষিত/i)).toBeDefined();
      expect(screen.getByText(/আপনার অ্যাকাউন্টে হিসাব ও আর্থিক তথ্য দেখার অনুমতি/i)).toBeDefined();

      // Ensure collection buttons and tables are NOT rendered
      expect(screen.queryByText(/ফি কালেকশন \(Payment Collection\)/i)).toBeNull();
      expect(screen.queryByRole('button', { name: /ফি সংগ্রহ ও রসিদ তৈরি/i })).toBeNull();
    });

    it('allows an accountant with invoice.read to see finance collection and forms', () => {
      renderWithUser(<FinancePage />, accountantUser);

      expect(screen.getByText(/হিসাব, ফি কালেকশন ও লেজার/i)).toBeDefined();
      expect(screen.getByRole('button', { name: /ফি সংগ্রহ ও রসিদ তৈরি/i })).toBeDefined();
      expect(screen.queryByText(/প্রবেশাধিকার সংরক্ষিত/i)).toBeNull();
    });
  });

  describe('Marks Entry Validation', () => {
    it('validates obtained marks against max allowed marks (0 - 100)', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url === '/api/v1/exams') {
          return [{ id: 'exam-1', name: 'Annual Exam 2026' }];
        }
        if (url === '/api/v1/exams/exam-1/schedules') {
          return [
            {
              id: 'sched-1',
              examId: 'exam-1',
              levelId: 'lvl-1',
              subjectId: 'sub-1',
              maxMarks: 10000,
              passMarks: 3300,
              level: { name: 'Class 10' },
              subject: { name: 'Mathematics' },
            },
          ];
        }
        if (url.startsWith('/api/v1/students')) {
          return {
            data: [
              {
                id: 'stu-1',
                studentCode: 'STD-1',
                nameEn: 'Abdur Rahman',
                nameBn: 'আব্দুর রহমান',
                currentRollNumber: 1,
              },
            ],
          };
        }
        return [];
      });

      try {
        renderWithUser(<ExamsPage />, teacherUser);

        const markInputs = (await screen.findAllByPlaceholderText('0-100')) as HTMLInputElement[];
        expect(markInputs.length).toBeGreaterThan(0);

        // Attempt to enter 105 (> 100)
        fireEvent.change(markInputs[0]!, { target: { value: '105' } });

        const alert = screen.getByRole('alert');
        expect(alert.textContent).toContain('প্রাপ্ত নম্বর অবশ্যই ০ হতে 100 এর মধ্যে হতে হবে');
      } finally {
        getSpy.mockRestore();
      }
    });
  });

  describe('Attendance Bulk Marking Controls', () => {
    it('marks all students as present when quick action is triggered', () => {
      renderWithUser(<AttendancePage />, teacherUser);

      const markAllBtn = screen.getByRole('button', {
        name: /সবাইকে উপস্থিত চিহ্নিত করুন/i,
      });
      fireEvent.click(markAllBtn);

      const presentBtns = screen.getAllByRole('button', { name: 'উপস্থিত' });
      // All present buttons should have active class styling
      presentBtns.forEach((btn) => {
        expect(btn.className).toContain('bg-emerald-600');
      });
    });
  });

  describe('People PII Reveal Audit Flow', () => {
    it('shows masked PII by default and displays reveal warning dialog on trigger', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/students')) {
          return {
            data: [
              {
                id: 'stu-test-01',
                studentIdNumber: 'STU-2026-0001',
                nameEn: 'Tanvir Ahmed',
                nameBn: 'তানভীর আহমেদ',
                maskedPhone: '017****5678',
                maskedBirthReg: '2008**********123',
                status: 'ACTIVE',
                enrollments: [
                  {
                    rollNumber: 1,
                    level: { id: 'lvl-1', nameBn: 'নবম শ্রেণি', nameEn: 'Class 9' },
                    section: { id: 'sec-1', nameBn: 'ক', nameEn: 'A' },
                  },
                ],
                guardians: [{ nameBn: 'আব্দুল করিম', phone: '017****5678' }],
              },
            ],
            total: 1,
          };
        }
        return [];
      });

      try {
        const adminUser: CurrentUser = {
          id: 'adm-01',
          name: 'সুপার এডমিন',
          role: 'SUPER_ADMIN',
          permissions: ['student.read', 'pii.reveal'],
        };

        renderWithUser(<PeoplePage />, adminUser);

        // Wait for mocked student row to render and click profile modal
        const profileBtns = await screen.findAllByRole('button', { name: /প্রোফাইল দেখুন/i });
        fireEvent.click(profileBtns[0]!);

        // Check masked phone
        expect(screen.getByText('017****5678')).toBeDefined();

        // Trigger reveal
        const revealBtn = screen.getAllByRole('button', { name: /উন্মোচন করুন \(Reveal\)/i })[0]!;
        fireEvent.click(revealBtn);

        // Expect audit confirmation dialog to warn about immutable audit logging
        expect(screen.getByText(/সংবেদনশীল ডেটা \(PII\) উন্মোচন নিশ্চিতকরণ/i)).toBeDefined();
        expect(screen.getByText(/কেন্দ্রীয় অডিট লগে অপরিবর্তনীয়ভাবে রেকর্ড করা হবে/i)).toBeDefined();
      } finally {
        getSpy.mockRestore();
      }
    });
  });
});
