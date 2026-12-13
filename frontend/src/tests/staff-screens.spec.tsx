import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import FinancePage from '../app/(dashboard)/dashboard/finance/page';
import AttendancePage from '../app/(dashboard)/dashboard/attendance/page';
import ExamsPage from '../app/(dashboard)/dashboard/exams/page';
import { PeopleClientShell } from '../app/(dashboard)/dashboard/people/_components/people-client-shell';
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

    it('maps backend invoiceId and remainingDuePoisha cleanly and sends invoiceId on collect', async () => {
      const studentUuid = 'aaaa1111-1111-4111-8111-111111111111';
      const invoiceUuid = 'bbbb1111-1111-4111-8111-111111111111';

      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/students')) {
          return {
            data: [{ id: studentUuid, studentCode: 'STD-101', nameEn: 'Rahim', nameBn: 'রহিম' }],
          };
        }
        if (url.startsWith('/api/v1/finance/reports/due-list')) {
          return {
            items: [
              {
                invoiceId: invoiceUuid,
                invoiceNumber: 'INV-2026-009',
                studentId: studentUuid,
                studentName: 'রহিম',
                period: 'DEC-2026',
                dueDate: '2026-12-20',
                totalAmountPoisha: '250000',
                paidAmountPoisha: '50000',
                remainingDuePoisha: '200000',
                status: 'PARTIALLY_PAID',
              },
            ],
          };
        }
        if (url.startsWith('/api/v1/finance/reports/daily-collection')) {
          return {
            totalCollectedPoisha: '150000',
            totalTransactions: 2,
            isDayClosed: false,
            byMethod: {
              CASH: '100000',
              BANK_TRANSFER: '50000',
              BKASH_MANUAL: '0',
              NAGAD_MANUAL: '0',
              CARD: '0',
              OTHER: '0',
            },
          };
        }
        if (url.startsWith('/api/v1/finance/cash-book/summary')) {
          return null;
        }
        return [];
      });
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
        id: 'pay-999',
        receiptNumber: 'REC-2026-000101',
      });

      try {
        renderWithUser(<FinancePage />, accountantUser);

        expect(await screen.findByText(/INV-2026-009/)).toBeDefined();
        fireEvent.click(screen.getByRole('button', { name: /ফি সংগ্রহ ও রসিদ তৈরি/i }));

        await waitFor(() => {
          expect(postSpy).toHaveBeenCalledWith(
            '/api/v1/finance/payments/collect',
            expect.objectContaining({
              studentId: studentUuid,
              invoiceId: invoiceUuid,
              amountPoisha: 200000,
              paymentMethod: 'CASH',
            }),
          );
        });

        fireEvent.click(screen.getByRole('button', { name: /ক্যাশ-বুক সমাপনী/i }));
        expect(await screen.findByText(/খোলা \(2 টি লেনদেন\)/)).toBeDefined();
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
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

        const markInputs = (await screen.findAllByPlaceholderText('0–100')) as HTMLInputElement[];
        expect(markInputs.length).toBeGreaterThan(0);

        // Attempt to enter 105 (> 100)
        fireEvent.change(markInputs[0]!, { target: { value: '105' } });

        const alert = screen.getByRole('alert');
        expect(alert.textContent).toContain('প্রাপ্ত নম্বর অবশ্যই ০ থেকে ১০০ এর মধ্যে হতে হবে');
      } finally {
        getSpy.mockRestore();
      }
    });
  });

  describe('Attendance Bulk Marking Controls', () => {
    it('marks all students as present when quick action is triggered', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.includes('/api/academic-structure/levels')) {
          return [
            { id: '11111111-1111-4111-8111-111111111111', name: 'Class 1', nameBn: '১ম শ্রেণি' },
          ];
        }
        if (url.includes('/api/academic-structure/sections')) {
          return [
            {
              id: '22222222-2222-4222-8222-222222222222',
              name: 'Section A',
              levelId: '11111111-1111-4111-8111-111111111111',
            },
          ];
        }
        if (url.includes('/api/students')) {
          return {
            data: [
              {
                id: '33333333-3333-4333-8333-333333333333',
                studentCode: 'STU-001',
                nameEn: 'Student One',
                nameBn: 'শিক্ষার্থী ১',
                currentRollNumber: '1',
              },
            ],
          };
        }
        return [];
      });
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true });

      try {
        renderWithUser(<AttendancePage />, teacherUser);

        await screen.findByText('শিক্ষার্থী ১');

        const markAllBtn = screen.getByRole('button', {
          name: /সবাইকে উপস্থিত চিহ্নিত করুন/i,
        });
        fireEvent.click(markAllBtn);

        const presentBtns = screen.getAllByRole('button', { name: 'উপস্থিত' });
        expect(presentBtns.length).toBeGreaterThan(0);
        presentBtns.forEach((btn) => {
          expect(btn.className).toContain('bg-emerald-600');
        });
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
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

        renderWithUser(<PeopleClientShell />, adminUser);

        // Wait for mocked student row to render and click profile modal
        const profileBtns = await screen.findAllByRole('button', { name: /প্রোফাইল দেখুন/i });
        fireEvent.click(profileBtns[0]!);

        // Check masked phone
        expect(screen.getAllByText('017****5678').length).toBeGreaterThan(0);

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

    it('lets Principal view full student details and edit/save student profile', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.includes('/api/students/std-1')) {
          return {
            id: 'std-1',
            studentCode: 'STU-2026-0001',
            nameBn: 'আব্দুর রহমান',
            nameEn: 'Abdur Rahman',
            fatherName: 'Md. Abdul Karim',
            motherName: 'Mst. Halima Begum',
            dateOfBirth: '2016-03-15',
            gender: 'MALE',
            religion: 'ISLAM',
            bloodGroup: 'B_POSITIVE',
            status: 'ACTIVE',
            previousInstitution: 'Dhaka Model KG',
            address: { present: 'Mirpur, Dhaka', permanent: 'Bogura' },
            currentRollNumber: '01',
            birthRegNo: '20161234567890123',
            guardians: [
              {
                guardianId: 'g-1',
                relationship: 'FATHER',
                isPrimary: true,
                isEmergencyContact: true,
                nameEn: 'Abdul Karim',
                nameBn: 'আব্দুল করিম',
                email: 'karim@example.com',
                phone: '01712345678',
              },
            ],
          };
        }
        if (url.includes('/api/students')) {
          return {
            data: [
              {
                id: 'std-1',
                studentCode: 'STU-2026-0001',
                nameBn: 'আব্দুর রহমান',
                nameEn: 'Abdur Rahman',
                currentRollNumber: '01',
                birthRegNo: '2016**********123',
                guardians: [
                  {
                    guardianId: 'g-1',
                    relationship: 'FATHER',
                    isPrimary: true,
                    isEmergencyContact: true,
                    nameEn: 'Abdul Karim',
                    nameBn: 'আব্দুল করিম',
                    phone: '017****5678',
                  },
                ],
              },
            ],
            total: 1,
          };
        }
        return [];
      });

      const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({
        id: 'std-1',
        studentCode: 'STU-2026-0001',
        nameBn: 'আব্দুর রহমান',
        nameEn: 'Abdur Rahman Edited',
        dateOfBirth: '2016-03-15',
        gender: 'MALE',
        religion: 'ISLAM',
        bloodGroup: 'B_POSITIVE',
        status: 'ACTIVE',
        previousInstitution: 'Dhaka Model KG',
        address: { present: 'Mirpur, Dhaka', permanent: 'Bogura' },
        currentRollNumber: '01',
        birthRegNo: '2016**********123',
        guardians: [],
      });

      try {
        const principalUser: CurrentUser = {
          id: 'prin-01',
          name: 'অধ্যক্ষ',
          role: 'PRINCIPAL',
          permissions: ['student.read', 'student.update', 'pii.reveal'],
        };

        renderWithUser(<PeopleClientShell />, principalUser);

        const profileBtns = await screen.findAllByRole('button', { name: /প্রোফাইল দেখুন/i });
        fireEvent.click(profileBtns[0]!);

        // Full details loaded from GET /api/students/:id (including parent names, unmasked phone & birth reg)
        expect(await screen.findByText('Dhaka Model KG')).toBeDefined();
        expect(screen.getByText('Md. Abdul Karim')).toBeDefined();
        expect(screen.getByText('Mst. Halima Begum')).toBeDefined();
        expect(screen.getByText('2016-03-15')).toBeDefined();
        expect(screen.getByText('B+')).toBeDefined();
        expect(screen.getByText('karim@example.com')).toBeDefined();
        expect(screen.getAllByText('01712345678').length).toBeGreaterThan(0);
        expect(screen.getByText('20161234567890123')).toBeDefined();

        // Enter Edit mode and save
        const editBtn = screen.getByRole('button', { name: /প্রোফাইল এডিট করুন/i });
        fireEvent.click(editBtn);

        const nameEnInput = screen.getByDisplayValue('Abdur Rahman');
        fireEvent.change(nameEnInput, { target: { value: 'Abdur Rahman Edited' } });
        const fatherInput = screen.getByDisplayValue('Md. Abdul Karim');
        fireEvent.change(fatherInput, { target: { value: 'Md. Karim Updated' } });

        const saveBtn = screen.getByRole('button', { name: /পরিবর্তন সংরক্ষণ করুন/i });
        fireEvent.click(saveBtn);

        await waitFor(() => {
          expect(patchSpy).toHaveBeenCalledWith(
            '/api/students/std-1',
            expect.objectContaining({
              nameEn: 'Abdur Rahman Edited',
              fatherName: 'Md. Karim Updated',
              guardianPhone: '01712345678',
              birthRegNo: '20161234567890123',
            }),
          );
        });
      } finally {
        getSpy.mockRestore();
        patchSpy.mockRestore();
      }
    });

    it('renders SSR-hydrated initialData immediately without extra client list fetch', () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);
      try {
        const principalUser: CurrentUser = {
          id: 'prin-01',
          name: 'অধ্যক্ষ',
          role: 'PRINCIPAL',
          permissions: ['student.read', 'student.update', 'pii.reveal'],
        };

        renderWithUser(
          <PeopleClientShell
            initialData={{
              hydratedFromServer: true,
              levels: [{ id: 'lvl-1', name: 'Class 1', nameBn: '১ম শ্রেণি', code: 'C1' }],
              sections: [
                { id: 'sec-1', name: 'Section A', levelId: 'lvl-1', academicYearId: 'yr-1' },
              ],
              academicYears: [{ id: 'yr-1', name: '2026', status: 'ACTIVE' }],
              activeYear: { id: 'yr-1', name: '2026', status: 'ACTIVE' },
              students: [
                {
                  id: 'ssr-std-1',
                  studentId: 'STU-2026-0099',
                  nameBn: 'এসএসআর শিক্ষার্থী',
                  nameEn: 'SSR Student',
                  level: 'Class 1',
                  levelBn: '১ম শ্রেণি',
                  section: 'Section A',
                  sectionBn: 'Section A',
                  roll: '99',
                  phoneMasked: '017****9999',
                  nidOrBirthMasked: '2016**********999',
                  guardianName: 'SSR Guardian',
                  guardianNameBn: 'এসএসআর অভিভাবক',
                },
              ],
              totalStudents: 1,
              teachers: [],
              guardians: [],
            }}
          />,
          principalUser,
        );

        expect(screen.getByText('STU-2026-0099')).toBeDefined();
        expect(screen.getByText('এসএসআর শিক্ষার্থী')).toBeDefined();
        expect(getSpy).not.toHaveBeenCalled();
      } finally {
        getSpy.mockRestore();
      }
    });

    it('lazy-loads Teachers tab once and avoids redundant API calls when switching tabs back and forth', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/teachers')) {
          return {
            data: [
              {
                id: 't-1',
                nameBn: 'শিক্ষক ১',
                nameEn: 'Teacher One',
                designation: 'Assistant Teacher',
                subjects: ['Math'],
                phone: '01711111111',
              },
            ],
            total: 1,
          };
        }
        return [];
      });

      try {
        const principalUser: CurrentUser = {
          id: 'prin-01',
          name: 'অধ্যক্ষ',
          role: 'PRINCIPAL',
          permissions: ['student.read', 'teacher.read', 'student.update', 'pii.reveal'],
        };

        renderWithUser(
          <PeopleClientShell
            initialData={{
              hydratedFromServer: true,
              levels: [],
              sections: [],
              academicYears: [],
              activeYear: null,
              students: [],
              totalStudents: 0,
              teachers: [],
              guardians: [],
            }}
          />,
          principalUser,
        );

        // Initial Students tab: 0 API calls (hydrated from SSR)
        expect(getSpy).not.toHaveBeenCalled();

        // Click Teachers tab -> fetches /api/teachers once
        const teachersTabBtn = screen.getByRole('button', { name: /শিক্ষক তালিকা ও গাইড শিক্ষক/i });
        fireEvent.click(teachersTabBtn);
        expect(await screen.findByText('শিক্ষক ১')).toBeDefined();
        expect(getSpy).toHaveBeenCalledTimes(1);

        // Switch back to Students and then to Teachers again -> 0 additional API calls
        const studentsTabBtn = screen.getByRole('button', { name: /শিক্ষার্থী তালিকা/i });
        fireEvent.click(studentsTabBtn);
        fireEvent.click(teachersTabBtn);
        expect(screen.getByText('শিক্ষক ১')).toBeDefined();
        expect(getSpy).toHaveBeenCalledTimes(1);
      } finally {
        getSpy.mockRestore();
      }
    });
  });
});
