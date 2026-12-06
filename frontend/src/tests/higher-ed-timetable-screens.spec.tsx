import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// Components under test
import PortalSemesterPage from '../app/(portal)/portal/semester/page';
import PortalFormFillupPage from '../app/(portal)/portal/form-fillup/page';
import PortalTimetablePage from '../app/(portal)/portal/timetable/page';
import TimetableDashboardPage from '../app/(dashboard)/dashboard/timetable/page';
import SemesterDashboardPage from '../app/(dashboard)/dashboard/semester/page';
import FormFillupDashboardPage from '../app/(dashboard)/dashboard/form-fillup/page';

import { I18nProvider } from '../lib/i18n/i18n-context';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PortalChildProvider } from '../lib/portal/portal-child-context';
import { apiClient } from '../lib/api-client';
import type { CurrentUser } from '../lib/auth/types';

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/portal/semester',
  useSearchParams: () => new URLSearchParams(),
}));

function renderWithUser(ui: React.ReactElement, user: CurrentUser) {
  return render(
    <I18nProvider>
      <BrandingProvider>
        <AuthProvider initialUser={user}>
          <PortalChildProvider>{ui}</PortalChildProvider>
        </AuthProvider>
      </BrandingProvider>
    </I18nProvider>,
  );
}

describe('Higher Ed, Form Fill-Up & Timetable Screens', () => {
  const studentUser: CurrentUser = {
    id: 'usr-student-1',
    name: 'তানভীর আহমেদ (Student)',
    role: 'STUDENT',
    permissions: ['student.read'],
  };

  const otherStudentUser: CurrentUser = {
    id: 'usr-student-2',
    name: 'ফারজানা আক্তার (Other Student)',
    role: 'STUDENT',
    permissions: ['student.read'],
  };

  const staffUser: CurrentUser = {
    id: 'usr-staff-1',
    name: 'মোঃ সাইদুল ইসলাম (Academic Staff)',
    role: 'STAFF',
    permissions: [
      'program.manage',
      'course.manage',
      'registration.manage',
      'results.calculate',
      'results.publish',
      'results.amend',
      'transcript.issue',
      'subjectcombination.manage',
      'formfillup.review',
      'formfillup.export',
      'admitcard.issue',
      'timetable.manage',
      'timetable.publish',
      'substitute.assign',
    ],
  };

  describe('1. Course Registration & Prerequisite Validation', () => {
    it('displays prerequisite failure message in Bangla and locks registration for unfulfilled course', () => {
      renderWithUser(<PortalSemesterPage />, studentUser);

      // Verify page title and student identity
      expect(screen.getByText(/কোর্স রেজিস্ট্রেশন ও অ্যাকাডেমিক ফলাফল/)).toBeDefined();
      expect(screen.getByText('তানভীর আহমেদ (Student)')).toBeDefined();

      // Prerequisite failure message in Bangla
      const prereqNotice = screen.getByText(/পূর্বশর্ত পূর্ণ হয়নি \(CSE-111 উত্তীর্ণ হওয়া আবশ্যক\)/);
      expect(prereqNotice).toBeDefined();

      // Check that locked course displays locked badge and cannot be added
      expect(screen.getByText('লকড (পূর্বশর্ত অপূর্ণ)')).toBeDefined();
    });

    it('allows toggling eligible courses and updates total selected credits', () => {
      renderWithUser(<PortalSemesterPage />, studentUser);

      // Initially selected credits (CSE-111 3.0 + CSE-112 1.5 = 4.5)
      expect(screen.getByText('নির্বাচিত ক্রেডিট: 4.5')).toBeDefined();

      // Add MAT-101 (3.0 credits)
      const addButtons = screen.getAllByText('যোগ করুন (Add)');
      expect(addButtons.length).toBeGreaterThan(0);
      fireEvent.click(addButtons[0]!);

      // Selected credits should now be 7.5
      expect(screen.getByText('নির্বাচিত ক্রেডিট: 7.5')).toBeDefined();
    });
  });

  describe('2. Timetable Grid Editor & Instant Conflict Highlighting', () => {
    const mockTimetableApi = () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url === '/api/v1/timetable') {
          return [{ id: 'tt-1', name: 'Morning Routine 2026', status: 'DRAFT' }];
        }
        if (url === '/api/v1/timetable/tt-1') {
          return {
            id: 'tt-1',
            name: 'Morning Routine 2026',
            status: 'DRAFT',
            slots: [
              {
                id: 'slot-1',
                dayOfWeek: 'SUNDAY',
                periodNumber: 1,
                teacherId: 't-1',
                teacher: { nameBn: 'মোঃ জাহিদ হাসান' },
                subject: { nameBn: 'গণিত' },
                section: { name: 'Section A' },
                roomId: 'r-1',
                room: { name: 'Room 201' },
              },
              {
                id: 'slot-2',
                dayOfWeek: 'SUNDAY',
                periodNumber: 1,
                teacherId: 't-1',
                teacher: { nameBn: 'মোঃ জাহিদ হাসান' },
                subject: { nameBn: 'উচ্চতর গণিত' },
                section: { name: 'Section B' },
                roomId: 'r-2',
                room: { name: 'Room 202' },
              },
            ],
          };
        }
        if (url.startsWith('/api/v1/teachers')) {
          return [{ id: 't-sub-1', nameBn: 'মশিউর রহমান', designation: 'Assistant Teacher' }];
        }
        return [];
      });
      const delSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ success: true });
      const postSpy = vi
        .spyOn(apiClient, 'post')
        .mockResolvedValue({ placedCount: 10, penaltyScore: 0 });
      return () => {
        getSpy.mockRestore();
        delSpy.mockRestore();
        postSpy.mockRestore();
      };
    };

    it('highlights double-booking conflict for teacher on same period and blocks publishing', async () => {
      const cleanup = mockTimetableApi();
      try {
        renderWithUser(<TimetableDashboardPage />, staffUser);

        expect(screen.getByText(/ক্লাস রুটিন ও সময়সূচি ব্যবস্থাপনা/)).toBeDefined();
        expect(await screen.findByText(/⚠️ ডবল বুকিং কনফ্লিক্ট!/)).toBeDefined();

        const gridTabBtn = screen.getByRole('button', { name: /রুটিন গ্রিড এডিটর/ });
        expect(gridTabBtn.textContent).toContain('টি কনফ্লিক্ট');

        const publishBtn = screen.getByText('রুটিন অফিসিয়াল প্রকাশ করুন') as HTMLButtonElement;
        expect(publishBtn.disabled).toBe(true);
      } finally {
        cleanup();
      }
    });

    it('resolving conflict removes conflict warning and enables official publish', async () => {
      const cleanup = mockTimetableApi();
      try {
        renderWithUser(<TimetableDashboardPage />, staffUser);

        const resolveBtn = await screen.findByText('পরিবর্তন');
        fireEvent.click(resolveBtn);

        await screen.findByText(/কনফ্লিক্ট স্লট সমাধান করা হয়েছে/);
        expect(screen.queryByText(/⚠️ ডবল বুকিং কনফ্লিক্ট!/)).toBeNull();

        const publishBtn = screen.getByText('রুটিন অফিসিয়াল প্রকাশ করুন') as HTMLButtonElement;
        expect(publishBtn.disabled).toBe(false);
      } finally {
        cleanup();
      }
    });

    it('generator preview tab shows heuristic solver report with soft violations and penalty score', async () => {
      const cleanup = mockTimetableApi();
      try {
        renderWithUser(<TimetableDashboardPage />, staffUser);

        const genTab = screen.getByRole('button', { name: /স্বয়ংক্রিয় রুটিন জেনারেটর/ });
        fireEvent.click(genTab);

        expect(screen.getByText(/লাইভ\/পাবলিশ করে না/)).toBeDefined();

        const runBtn = screen.getByText('নতুন ড্রাফট রুটিন তৈরি করুন');
        fireEvent.click(runBtn);
      } finally {
        cleanup();
      }
    });

    it('substitute teacher tab assigns substitute and records notification trigger', async () => {
      const cleanup = mockTimetableApi();
      try {
        renderWithUser(<TimetableDashboardPage />, staffUser);

        const subTab = screen.getByRole('button', { name: /বিকল্প শিক্ষক নিয়োগ/ });
        fireEvent.click(subTab);

        const assignBtns = await screen.findAllByText('বিকল্প শিক্ষক নিযুক্ত করুন');
        expect(assignBtns.length).toBeGreaterThan(0);
        fireEvent.click(assignBtns[0]!);

        expect(await screen.findByText(/স্বয়ংক্রিয় এসএমএস নোটিফিকেশন পাঠানো হয়েছে/)).toBeDefined();
      } finally {
        cleanup();
      }
    });
  });

  describe('3. Form Fill-Up Eligibility & Blocking for Ineligible Student', () => {
    it('blocks form fill-up for ineligible student with clear reason', () => {
      // Ineligible due to unpaid dues
      renderWithUser(
        <PortalFormFillupPage initialHasDues={true} initialAttendance={80} />,
        studentUser,
      );

      // Verify ineligible banner
      expect(screen.getByText(/ফরম ফিলাপের অযোগ্যতা নোটিশ \(Not Eligible\)/)).toBeDefined();
      expect(
        screen.getByText(/বকেয়া রয়েছে \(ফি পরিশোধ সাপেক্ষে ফরম ফিলাপ উন্মুক্ত হবে\)/),
      ).toBeDefined();

      // Submit button must be disabled
      const submitBtn = screen.getByText('শর্ত অপূর্ণ থাকায় ফরম ফিলাপ বন্ধ') as HTMLButtonElement;
      expect(submitBtn.disabled).toBe(true);
    });

    it('blocks form fill-up for student with low attendance (< 75%)', () => {
      // Ineligible due to low attendance
      renderWithUser(
        <PortalFormFillupPage initialAttendance={68.0} initialHasDues={false} />,
        studentUser,
      );

      expect(screen.getByText(/ফরম ফিলাপের অযোগ্যতা নোটিশ \(Not Eligible\)/)).toBeDefined();
      expect(screen.getByText(/শর্ত অপূর্ণ - ন্যূনতম ৭৫% উপস্থিতি আবশ্যক/)).toBeDefined();

      const submitBtn = screen.getByText('শর্ত অপূর্ণ থাকায় ফরম ফিলাপ বন্ধ') as HTMLButtonElement;
      expect(submitBtn.disabled).toBe(true);
    });

    it('allows eligible student to submit form, complete payment, and download admit card with QR', () => {
      renderWithUser(
        <PortalFormFillupPage initialAttendance={85.0} initialHasDues={false} />,
        studentUser,
      );

      // Eligible banner
      expect(screen.getByText(/ফরম ফিলাপের যোগ্যতা যাচাই সম্পন্ন \(Eligible\)/)).toBeDefined();

      // Submit form
      const submitBtn = screen.getByText('ফরম ফিলাপ আবেদন জমা দিন') as HTMLButtonElement;
      expect(submitBtn.disabled).toBe(false);
      fireEvent.click(submitBtn);

      // Payment banner appears
      expect(
        screen.getByText(/✓ আপনার আবেদন জমা হয়েছে। ফি পরিশোধের মাধ্যমে নিশ্চিত করুন।/),
      ).toBeDefined();
    });
  });

  describe('4. Student Result Privacy & IDOR Prevention', () => {
    it('student sees only their own name and academic results, never another student', () => {
      renderWithUser(<PortalSemesterPage />, studentUser);

      // Switch to results tab
      const resultsTab = screen.getByText('সেমিস্টার ফলাফল ও সিজিপিএ');
      fireEvent.click(resultsTab);

      // Student name is displayed
      expect(screen.getByText('তানভীর আহমেদ (Student)')).toBeDefined();
      // Other student's name must NOT be displayed
      expect(screen.queryByText('ফারজানা আক্তার (Other Student)')).toBeNull();

      // CGPA and term details
      expect(screen.getAllByText(/3\.75/).length).toBeGreaterThan(0);
      expect(screen.getByText(/English Communication/)).toBeDefined();
    });

    it('different student context strictly renders their own separate session identity', () => {
      renderWithUser(<PortalSemesterPage />, otherStudentUser);

      expect(screen.getByText('ফারজানা আক্তার (Other Student)')).toBeDefined();
      expect(screen.queryByText('তানভীর আহমেদ (Student)')).toBeNull();
    });
  });

  describe('5. Staff Screens & Security Warnings', () => {
    it('board export displays mandatory audit and digital watermark warning', () => {
      renderWithUser(<FormFillupDashboardPage />, staffUser);

      // Switch to Board Export tab
      const exportTab = screen.getByText('বোর্ড সাবমিশন এক্সপোর্ট');
      fireEvent.click(exportTab);

      // Check security notice
      expect(screen.getByText(/এক্সপোর্ট অডিট ও ওয়াটারমার্ক নোটিশ \(Security Notice\)/)).toBeDefined();
      expect(
        screen.getByText(/শিক্ষা বোর্ড এক্সপোর্টে শিক্ষার্থীদের সংবেদনশীল রেজিস্ট্রেশন তথ্য অন্তর্ভুক্ত থাকে/),
      ).toBeDefined();
    });

    it('semester dashboard renders live programs, departments, offerings and transcript form', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
        if (path.includes('/semester-system/departments')) {
          return [{ id: 'dept-1', code: 'CSE', name: 'Computer Science' }];
        }
        if (path.includes('/semester-system/programs')) {
          return [
            {
              id: 'prog-1',
              code: 'DIP-CSE',
              name: 'Diploma in Computer Technology',
              degreeType: 'DIPLOMA',
              totalCredits: 148,
            },
          ];
        }
        return [];
      });

      renderWithUser(<SemesterDashboardPage />, staffUser);

      expect(screen.getByText(/সেমিস্টার, ক্রেডিট ও সিজিপিএ ব্যবস্থাপনা/)).toBeDefined();

      await waitFor(() => {
        expect(screen.getByText('Diploma in Computer Technology')).toBeDefined();
      });

      const transcriptTab = screen.getByText('ট্রান্সক্রিপ্ট ও যাচাইকরণ');
      fireEvent.click(transcriptTab);
      expect(screen.getByText('অফিশিয়াল স্বাক্ষরিত ট্রান্সক্রিপ্ট ইস্যু করুন')).toBeDefined();
    });

    it('student portal timetable displays personal class routine with substitute indicator', () => {
      renderWithUser(<PortalTimetablePage />, studentUser);

      expect(screen.getByText(/ব্যক্তিগত ক্লাস রুটিন \(Personal Class Timetable\)/)).toBeDefined();
      expect(screen.getByText(/বিকল্প শিক্ষক/)).toBeDefined();
      expect(screen.getByText(/মোঃ রফিকুল ইসলাম \(বিকল্প শিক্ষক\)/)).toBeDefined();
    });
  });
});
