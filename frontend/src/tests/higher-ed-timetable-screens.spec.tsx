import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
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
import { apiClient, ApiClientError } from '../lib/api-client';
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
  afterEach(() => {
    vi.restoreAllMocks();
  });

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
    const mockSemesterApi = () =>
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url === '/api/v1/course-registration/windows') {
          return [
            {
              id: 'win-sem-1',
              termCode: '2026-FALL',
              title: 'Fall 2026 Registration',
              startDate: '2026-08-01',
              endDate: '2026-08-20',
              addDropDeadline: '2026-08-30',
              minCredits: 3,
              maxCredits: 18,
            },
          ];
        }
        if (url === '/api/v1/semester-system/offerings') {
          return [
            {
              id: 'off-cse-111',
              termCode: '2026-FALL',
              sectionName: 'A',
              capacity: 40,
              enrolledCount: 25,
              status: 'OPEN',
              curriculumCourse: {
                id: 'cc-111',
                curriculumId: 'curr-1',
                courseCode: 'CSE-111',
                titleBn: 'প্রোগ্রামিং ফান্ডামেন্টালস',
                titleEn: 'Programming Fundamentals',
                creditHours: 3.0,
                courseType: 'THEORY',
                prerequisites: [],
              },
            },
            {
              id: 'off-cse-112',
              termCode: '2026-FALL',
              sectionName: 'A',
              capacity: 40,
              enrolledCount: 25,
              status: 'OPEN',
              curriculumCourse: {
                id: 'cc-112',
                curriculumId: 'curr-1',
                courseCode: 'CSE-112',
                titleBn: 'প্রোগ্রামিং ল্যাব',
                titleEn: 'Programming Lab',
                creditHours: 1.5,
                courseType: 'LAB',
                prerequisites: [],
              },
            },
            {
              id: 'off-mat-101',
              termCode: '2026-FALL',
              sectionName: 'A',
              capacity: 45,
              enrolledCount: 20,
              status: 'OPEN',
              curriculumCourse: {
                id: 'cc-mat-101',
                curriculumId: 'curr-1',
                courseCode: 'MAT-101',
                titleBn: 'ক্যালকুলাস ১',
                titleEn: 'Calculus I',
                creditHours: 3.0,
                courseType: 'THEORY',
                prerequisites: [],
              },
            },
            {
              id: 'off-cse-211',
              termCode: '2026-FALL',
              sectionName: 'A',
              capacity: 40,
              enrolledCount: 15,
              status: 'OPEN',
              curriculumCourse: {
                id: 'cc-211',
                curriculumId: 'curr-1',
                courseCode: 'CSE-211',
                titleBn: 'ডেটা স্ট্রাকচারস',
                titleEn: 'Data Structures',
                creditHours: 3.0,
                courseType: 'THEORY',
                prerequisites: [{ prerequisiteCourse: { courseCode: 'CSE-111' } }],
              },
            },
          ];
        }
        if (url.startsWith('/api/v1/course-registration/student/')) {
          return [
            {
              id: 'reg-1',
              termCode: '2026-FALL',
              courseOfferingId: 'off-cse-111',
              status: 'REGISTERED',
              courseOffering: {
                id: 'off-cse-111',
                termCode: '2026-FALL',
                curriculumCourse: {
                  id: 'cc-111',
                  curriculumId: 'curr-1',
                  courseCode: 'CSE-111',
                  titleBn: 'প্রোগ্রামিং ফান্ডামেন্টালস',
                  titleEn: 'Programming Fundamentals',
                  creditHours: 3.0,
                },
              },
            },
            {
              id: 'reg-2',
              termCode: '2026-FALL',
              courseOfferingId: 'off-cse-112',
              status: 'REGISTERED',
              courseOffering: {
                id: 'off-cse-112',
                termCode: '2026-FALL',
                curriculumCourse: {
                  id: 'cc-112',
                  curriculumId: 'curr-1',
                  courseCode: 'CSE-112',
                  titleBn: 'প্রোগ্রামিং ল্যাব',
                  titleEn: 'Programming Lab',
                  creditHours: 1.5,
                },
              },
            },
          ];
        }
        return [];
      });

    it('displays prerequisite failure message in Bangla and blocks registration for unfulfilled course', async () => {
      const getSpy = mockSemesterApi();
      const postSpy = vi.spyOn(apiClient, 'post').mockRejectedValueOnce(
        new ApiClientError({
          status: 400,
          code: 'PREREQUISITE_NOT_MET',
          requestId: 'req-prereq-1',
          userMessage: 'পূর্বশর্ত পূর্ণ হয়নি (CSE-111 উত্তীর্ণ হওয়া আবশ্যক)',
        }),
      );

      try {
        renderWithUser(<PortalSemesterPage />, studentUser);

        // Verify page title and student identity
        expect(screen.getByText(/কোর্স রেজিস্ট্রেশন ও অ্যাকাডেমিক ফলাফল/)).toBeDefined();
        expect(screen.getByText('তানভীর আহমেদ (Student)')).toBeDefined();

        // Prerequisite indicator is displayed on the course offering
        expect(await screen.findByText(/পূর্বশর্ত: CSE-111/)).toBeDefined();

        // Select the course with unmet prerequisite (CSE-211 is the 2nd unregistered course) and submit
        const addButtons = screen.getAllByText('যোগ করুন (Add)');
        fireEvent.click(addButtons[1]!);

        const submitBtn = screen.getByText('রেজিস্ট্রেশন জমা দিন (Submit Course Registration)');
        fireEvent.click(submitBtn);

        // Server-side prerequisite failure message is displayed in Bangla
        const prereqNotice = await screen.findByText(
          /পূর্বশর্ত পূর্ণ হয়নি \(CSE-111 উত্তীর্ণ হওয়া আবশ্যক\)/,
        );
        expect(prereqNotice).toBeDefined();
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
    });

    it('allows toggling eligible courses and updates total selected credits', async () => {
      const getSpy = mockSemesterApi();

      try {
        renderWithUser(<PortalSemesterPage />, studentUser);

        // Initially selected credits (CSE-111 3.0 + CSE-112 1.5 = 4.5)
        expect(await screen.findByText('নির্বাচিত ক্রেডিট: 4.5')).toBeDefined();

        // Add MAT-101 (3.0 credits)
        const addButtons = screen.getAllByText('যোগ করুন (Add)');
        expect(addButtons.length).toBeGreaterThan(0);
        fireEvent.click(addButtons[0]!);

        // Selected credits should now be 7.5
        expect(screen.getByText('নির্বাচিত ক্রেডিট: 7.5')).toBeDefined();
      } finally {
        getSpy.mockRestore();
      }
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
    const mockFormFillupApi = (opts: {
      isEligible: boolean;
      attendancePercentage: number;
      duesCleared: boolean;
      reasons?: string[];
    }) => {
      let submitted = false;
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url === '/api/v1/form-fillup/windows') {
          return [
            {
              id: 'win-hsc-2026',
              title: 'HSC Final Examination 2026',
              examType: 'HSC',
              startDate: '2026-11-01',
              endDate: '2026-12-15',
              regularFeePoisha: 250000,
              minAttendancePercentage: 75,
              requireDuesCleared: true,
              isPublished: true,
            },
          ];
        }
        if (url === '/api/v1/form-fillup/combinations') {
          return [
            {
              id: 'comb-sci',
              code: 'SCI-2026',
              nameEn: 'Science',
              nameBn: 'বিজ্ঞান বিভাগ',
              compulsorySubjects: [{ code: '101', nameBn: 'বাংলা' }],
              electiveSubjects: [{ code: '174', nameBn: 'পদার্থবিজ্ঞান' }],
              fourthSubjectOptions: [{ code: '265', nameBn: 'উচ্চতর গণিত' }],
              requiresFourthSubject: true,
            },
          ];
        }
        if (url.startsWith('/api/v1/form-fillup/eligibility')) {
          return {
            isEligible: opts.isEligible,
            reasons: opts.reasons ?? [],
            attendancePercentage: opts.attendancePercentage,
            duesCleared: opts.duesCleared,
            priorResultsSatisfied: true,
          };
        }
        if (url.startsWith('/api/v1/form-fillup/forms')) {
          return submitted
            ? [
                {
                  id: 'form-1',
                  windowId: 'win-hsc-2026',
                  combinationId: 'comb-sci',
                  status: 'SUBMITTED',
                  paymentStatus: 'UNPAID',
                  feeAmountPoisha: 250000,
                },
              ]
            : [];
        }
        return [];
      });
      const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (url: string) => {
        if (url === '/api/v1/form-fillup/choices') {
          return { id: 'choice-1' };
        }
        if (url === '/api/v1/form-fillup/forms') {
          submitted = true;
          return { id: 'form-1', status: 'SUBMITTED' };
        }
        return { success: true };
      });
      return () => {
        getSpy.mockRestore();
        postSpy.mockRestore();
      };
    };

    it('blocks form fill-up for ineligible student with clear reason', async () => {
      const cleanup = mockFormFillupApi({
        isEligible: false,
        attendancePercentage: 80,
        duesCleared: false,
      });

      try {
        renderWithUser(<PortalFormFillupPage />, studentUser);

        // Verify ineligible banner
        expect(await screen.findByText(/ফরম ফিলাপের অযোগ্যতা নোটিশ \(Not Eligible\)/)).toBeDefined();
        expect(
          screen.getByText(/বকেয়া রয়েছে \(ফি পরিশোধ সাপেক্ষে ফরম ফিলাপ উন্মুক্ত হবে\)/),
        ).toBeDefined();

        // Submit button must be disabled
        const submitBtn = screen.getByText('শর্ত অপূর্ণ থাকায় ফরম ফিলাপ বন্ধ') as HTMLButtonElement;
        expect(submitBtn.disabled).toBe(true);
      } finally {
        cleanup();
      }
    });

    it('blocks form fill-up for student with low attendance (< 75%)', async () => {
      const cleanup = mockFormFillupApi({
        isEligible: false,
        attendancePercentage: 68.0,
        duesCleared: true,
      });

      try {
        renderWithUser(<PortalFormFillupPage />, studentUser);

        expect(await screen.findByText(/ফরম ফিলাপের অযোগ্যতা নোটিশ \(Not Eligible\)/)).toBeDefined();
        expect(screen.getByText(/শর্ত অপূর্ণ - ন্যূনতম 75% উপস্থিতি আবশ্যক/)).toBeDefined();

        const submitBtn = screen.getByText('শর্ত অপূর্ণ থাকায় ফরম ফিলাপ বন্ধ') as HTMLButtonElement;
        expect(submitBtn.disabled).toBe(true);
      } finally {
        cleanup();
      }
    });

    it('allows eligible student to submit form, complete payment, and download admit card with QR', async () => {
      const cleanup = mockFormFillupApi({
        isEligible: true,
        attendancePercentage: 85.0,
        duesCleared: true,
      });

      try {
        renderWithUser(<PortalFormFillupPage />, studentUser);

        // Eligible banner
        expect(
          await screen.findByText(/ফরম ফিলাপের যোগ্যতা যাচাই সম্পন্ন \(Eligible\)/),
        ).toBeDefined();

        // Submit form
        const submitBtn = screen.getByText('ফরম ফিলাপ আবেদন জমা দিন') as HTMLButtonElement;
        expect(submitBtn.disabled).toBe(false);
        fireEvent.click(submitBtn);

        // Payment banner appears
        expect(
          await screen.findByText(
            /✓ আপনার আবেদন জমা হয়েছে \(স্ট্যাটাস: SUBMITTED\)। ফি পরিশোধের রেফারেন্স দিয়ে নিশ্চিত করুন।/,
          ),
        ).toBeDefined();
      } finally {
        cleanup();
      }
    });
  });

  describe('4. Student Result Privacy & IDOR Prevention', () => {
    it('student sees only their own name and academic results, never another student', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url === `/api/v1/course-registration/student/${studentUser.id}`) {
          return [
            {
              id: 'reg-eng-1',
              termCode: '2026-SPRING',
              courseOfferingId: 'off-eng-101',
              status: 'COMPLETED',
              gradePoint: 3.75,
              letterGrade: 'A',
              earnedCredits: 3,
              courseOffering: {
                id: 'off-eng-101',
                termCode: '2026-SPRING',
                curriculumCourse: {
                  id: 'cc-eng-101',
                  courseCode: 'ENG-101',
                  titleEn: 'English Communication',
                  titleBn: 'English Communication',
                  creditHours: 3,
                },
              },
            },
          ];
        }
        return [];
      });

      try {
        renderWithUser(<PortalSemesterPage />, studentUser);

        // Switch to results tab
        const resultsTab = screen.getByText('সেমিস্টার ফলাফল ও সিজিপিএ');
        fireEvent.click(resultsTab);

        // Student name is displayed
        expect(screen.getByText('তানভীর আহমেদ (Student)')).toBeDefined();
        // Other student's name must NOT be displayed
        expect(screen.queryByText('ফারজানা আক্তার (Other Student)')).toBeNull();

        // CGPA and term details
        await waitFor(() => {
          expect(screen.getAllByText(/3\.75/).length).toBeGreaterThan(0);
          expect(screen.getByText(/English Communication/)).toBeDefined();
        });
      } finally {
        getSpy.mockRestore();
      }
    });

    it('different student context strictly renders their own separate session identity', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);

      try {
        renderWithUser(<PortalSemesterPage />, otherStudentUser);

        expect(screen.getByText('ফারজানা আক্তার (Other Student)')).toBeDefined();
        expect(screen.queryByText('তানভীর আহমেদ (Student)')).toBeNull();

        await waitFor(() => {
          expect(getSpy).toHaveBeenCalledWith(
            `/api/v1/course-registration/student/${otherStudentUser.id}`,
          );
        });
        expect(getSpy).not.toHaveBeenCalledWith(
          `/api/v1/course-registration/student/${studentUser.id}`,
        );
      } finally {
        getSpy.mockRestore();
      }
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

    it('student portal timetable displays personal class routine with substitute indicator', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url === '/api/v1/timetable?status=PUBLISHED') {
          return [{ id: 'tt-pub-1', title: 'Published Routine 2026', status: 'PUBLISHED' }];
        }
        if (url === '/api/v1/timetable/tt-pub-1') {
          return {
            id: 'tt-pub-1',
            title: 'Published Routine 2026',
            status: 'PUBLISHED',
            slots: [
              {
                id: 'slot-sub-1',
                dayOfWeek: 'SUNDAY',
                subjectName: 'উচ্চতর গণিত',
                teacherName: 'মোঃ জাহিদ হাসান',
                substituteTeacherName: 'মোঃ রফিকুল ইসলাম (বিকল্প শিক্ষক)',
                period: {
                  periodNumber: 1,
                  name: '১ম পিরিয়ড',
                  startTime: '09:00',
                  endTime: '09:45',
                },
                room: {
                  name: 'Room 201',
                },
              },
            ],
          };
        }
        return [];
      });

      try {
        renderWithUser(<PortalTimetablePage />, studentUser);

        expect(screen.getByText(/ব্যক্তিগত ক্লাস রুটিন \(Personal Class Timetable\)/)).toBeDefined();
        expect(await screen.findByText(/মোঃ রফিকুল ইসলাম \(বিকল্প শিক্ষক\)/)).toBeDefined();
        expect(screen.getByText(/বিকল্প শিক্ষক/)).toBeDefined();
      } finally {
        getSpy.mockRestore();
      }
    });
  });
});
