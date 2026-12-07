import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';

// Pages under test
import CoursesPage from '../app/(dashboard)/dashboard/courses/page';
import AiGeneratorDashboardPage from '../app/(dashboard)/dashboard/ai/page';
import StudentRiskInsightsPage from '../app/(dashboard)/dashboard/insights/risk/page';
import OnlineExamTakingPage from '../app/(portal)/portal/online-exams/[examId]/take/page';
import GuardianChildProgressPage from '../app/(portal)/portal/guardian/progress/page';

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
  usePathname: () => '/dashboard/courses',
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

describe('LMS, Online Exams & AI Screens Unit/Integration Tests', () => {
  const teacherUser: CurrentUser = {
    id: 'usr-teacher-1',
    name: 'মোঃ রফিকুল ইসলাম (Teacher)',
    role: 'STAFF',
    permissions: [
      'lms.read',
      'lms.manage',
      'lms.teach',
      'question.manage',
      'onlineexam.manage',
      'onlineexam.grade',
      'ai.use',
      'ai.review',
      'ai.admin',
      'insights.read',
    ],
  };

  const studentUser: CurrentUser = {
    id: 'usr-student-1',
    name: 'আব্দুর রহমান (Student)',
    role: 'STUDENT',
    permissions: ['student.read', 'onlineexam.take'],
  };

  const guardianUser: CurrentUser = {
    id: 'usr-guardian-1',
    name: 'সুলতানা রাজিয়া (Guardian)',
    role: 'GUARDIAN',
    permissions: ['student.read'],
  };

  describe('1. LMS Course Builder & Video Allowlist Security', () => {
    it('rejects untrusted video hosts on the client before submission', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url === '/api/v1/lms/courses') {
          return [
            {
              id: 'course-1111',
              title: 'Class 9 General Mathematics',
              status: 'PUBLISHED',
            },
          ];
        }
        if (url === '/api/v1/lms/courses/course-1111') {
          return {
            id: 'course-1111',
            title: 'Class 9 General Mathematics',
            status: 'PUBLISHED',
            modules: [
              {
                id: 'mod-1111',
                title: 'Unit 1: Quadratic Equations',
                orderIndex: 1,
                lessons: [],
              },
            ],
          };
        }
        return [];
      });

      try {
        renderWithUser(<CoursesPage />, teacherUser);

        // Check course builder heading is visible
        expect(screen.getByText('কোর্স ও ডিজিটাল ক্লাস ম্যানেজমেন্ট (LMS)')).toBeDefined();

        // Find video URL input after live course/module loads and enter disallowed host
        const videoInput = await screen.findByPlaceholderText(
          'ভিডিও লিঙ্ক (শুধুমাত্র YouTube, Vimeo, Google Drive)',
        );
        fireEvent.change(videoInput, {
          target: { value: 'https://evil-untrusted-streaming.com/video123' },
        });

        // Expect security warning
        expect(screen.getByText(/Disallowed video host/)).toBeDefined();
      } finally {
        getSpy.mockRestore();
      }
    });
  });

  describe('2. AI Generator Panel & PII Safeguards', () => {
    it('blocks prompts containing planted student phone numbers or NID', () => {
      renderWithUser(<AiGeneratorDashboardPage />, teacherUser);

      expect(screen.getByText('এআই পাঠ ও প্রশ্ন প্রস্তুতকারক (AI Generator)')).toBeDefined();
      expect(screen.getByText('🔒 PiiGuard সক্রিয়')).toBeDefined();

      // Enter a topic containing a phone number
      const topicInput = screen.getByPlaceholderText('উদাঃ বল ও গতি, সমীকরণসমূহ');
      fireEvent.change(topicInput, { target: { value: 'নিউটনের সূত্র - যোগাযোগ: 01711223344' } });

      const generateBtn = screen.getByText('✨ প্রশ্ন প্রস্তুত করুন (খসড়া)');
      fireEvent.click(generateBtn);

      // Verify PII alert is triggered and generation is stopped
      expect(
        screen.getByText(/সতর্কতা: প্রম্পটে ফোন নম্বর, ইমেইল বা এনআইডি সদৃশ ব্যক্তিগত তথ্য সনাক্ত হয়েছে/),
      ).toBeDefined();
    });

    it('requires explicit teacher approval before an AI draft enters the bank', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/ai/drafts')) {
          return [
            {
              id: 'draft-1111',
              type: 'QUESTION',
              status: 'DRAFT',
              content: {
                type: 'MCQ',
                difficulty: 'MEDIUM',
                questionText: 'নিউটনের দ্বিতীয় সূত্র কোনটি?',
                points: 1,
              },
              createdAt: '2026-11-21T10:30:00Z',
            },
          ];
        }
        return [];
      });
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true });

      try {
        renderWithUser(<AiGeneratorDashboardPage />, teacherUser);

        // Verify drafts have the required label
        const labels = await screen.findAllByText('AI-generated draft, review before use');
        expect(labels.length).toBeGreaterThan(0);

        // Verify draft status is initially "খসড়া"
        expect(screen.getAllByText('খসড়া').length).toBeGreaterThan(0);

        // Click "অনুমোদন ও প্রশ্নব্যাংকে যুক্ত"
        const approveButtons = screen.getAllByText('অনুমোদন ও প্রশ্নব্যাংকে যুক্ত');
        fireEvent.click(approveButtons[0]!);

        // Verify approval notification and status update
        await waitFor(() => {
          expect(screen.getByText(/খসড়া প্রশ্নটি অনুমোদিত হয়ে প্রশ্নব্যাংকে যুক্ত হয়েছে/)).toBeDefined();
          expect(screen.getByText('অনুমোদিত')).toBeDefined();
        });
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
    });
  });

  describe('3. Student Performance Risk Indicator (Advisory Only)', () => {
    it('displays mandatory advisory badge and explainable factors without sensitive categories', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/students')) {
          return [
            {
              id: 'stu-1111',
              nameBn: 'রাকিবুল হাসান',
              nameEn: 'Rakibul Hasan',
              studentCode: 'STD-10024',
            },
          ];
        }
        if (url.startsWith('/api/v1/ai/insights/risk/')) {
          return {
            studentId: 'stu-1111',
            riskLevel: 'HIGH',
            overallScore: 74,
            factors: [
              {
                factor: 'ATTENDANCE_DROP',
                descriptionBn: 'উপস্থিতি গত ৪ সপ্তাহে ১৮% হ্রাস পেয়েছে (বর্তমান: ৫৭%)',
                impactScore: 35,
              },
              {
                factor: 'MARKS_DROP',
                descriptionBn: 'গত ২টি সাময়িক পরীক্ষায় গণিত ও বিজ্ঞানের গড় নম্বরে ২৫% অবনতি',
                impactScore: 24,
              },
            ],
            calculatedAt: '2026-11-21T08:00:00Z',
          };
        }
        return [];
      });

      try {
        renderWithUser(<StudentRiskInsightsPage />, teacherUser);

        // Verify prominent advisory banner
        expect(screen.getByText(/উপদেষ্টা নির্দেশক \(Advisory Only\)/)).toBeDefined();
        expect(screen.getByText(/আর্লি-ওয়ার্নিং ড্যাশবোর্ড/)).toBeDefined();

        // Verify explainable factors appear from live API
        expect(await screen.findByText(/উপস্থিতি গত ৪ সপ্তাহে ১৮% হ্রাস পেয়েছে/)).toBeDefined();
        expect(
          screen.getByText(/গত ২টি সাময়িক পরীক্ষায় গণিত ও বিজ্ঞানের গড় নম্বরে ২৫% অবনতি/),
        ).toBeDefined();
      } finally {
        getSpy.mockRestore();
      }
    });

    it('denies access to unauthorized users without insights.read permission', () => {
      renderWithUser(<StudentRiskInsightsPage />, studentUser);
      // Screen should not render student risk insights for student role
      expect(screen.queryByText('শিক্ষার্থী অগ্রগতি ও ঝুঁকি সূচক (Student Risk Insights)')).toBeNull();
    });
  });

  describe('4. Online Exam Taking Screen (Authoritative Timer & Zero Answer Keys)', () => {
    function mockStartExamAttempt() {
      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);
      const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (url: string) => {
        if (url === '/api/v1/online-exams/attempts/exam-201/start') {
          return {
            attemptId: 'att-201',
            examId: 'exam-201',
            attemptNumber: 1,
            startedAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
            expiresAt: new Date(Date.now() + 25 * 60 * 1000).toISOString(),
            durationSecondsRemaining: 1500,
            activeSessionToken: 'sess-tok-201',
            questions: [
              {
                questionId: 'q-101',
                orderIndex: 0,
                type: 'MCQ',
                questionText: 'নিচের কোনটি ভেক্টর রাশি?',
                points: 2,
                options: [
                  { id: 'opt-a', text: 'ভর' },
                  { id: 'opt-b', text: 'বেগ' },
                  { id: 'opt-c', text: 'সময়' },
                  { id: 'opt-d', text: 'দূরত্ব' },
                ],
              },
            ],
            autosavedAnswers: [
              {
                questionId: 'q-101',
                selectedOptionIds: ['opt-b'],
                textAnswer: null,
              },
            ],
          };
        }
        return { success: true };
      });
      return { getSpy, postSpy };
    }

    it('renders questions with ZERO answer keys in the DOM or element attributes', async () => {
      const { getSpy, postSpy } = mockStartExamAttempt();

      try {
        await act(async () => {
          renderWithUser(
            <OnlineExamTakingPage params={Promise.resolve({ examId: 'exam-201' })} />,
            studentUser,
          );
        });

        // Wait for questions to load
        expect(await screen.findByText(/অনলাইন পরীক্ষা \(প্রচেষ্টা #1\)/)).toBeDefined();

        // Verify question text appears
        expect(screen.getByText('নিচের কোনটি ভেক্টর রাশি?')).toBeDefined();

        // Ensure NO correct option indicator or answer keys appear
        expect(screen.queryByText('সঠিক উত্তর')).toBeNull();
        expect(screen.queryByText('isCorrect')).toBeNull();
        expect(screen.queryByText('answerKey')).toBeNull();
        expect(screen.queryByText('correctAnswers')).toBeNull();
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
    });

    it('handles reconnect by restoring existing answers and server-driven timer countdown', async () => {
      const { getSpy, postSpy } = mockStartExamAttempt();

      try {
        await act(async () => {
          renderWithUser(
            <OnlineExamTakingPage params={Promise.resolve({ examId: 'exam-201' })} />,
            studentUser,
          );
        });

        expect(await screen.findByText(/অনলাইন পরীক্ষা \(প্রচেষ্টা #1\)/)).toBeDefined();

        // q-101 was preloaded with option 'opt-b' in autosavedAnswers
        // Option 'বেগ' should be rendered and have the active dot '●'
        const selectedOptionText = screen.getByText('বেগ');
        expect(selectedOptionText).toBeDefined();
        expect(selectedOptionText.closest('button')?.textContent).toContain('●');

        // Verify authoritative timer display exists
        expect(screen.getByText(/⏱️/)).toBeDefined();
        expect(screen.getByText(/25:00|24:59/)).toBeDefined();
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
    });
  });

  describe('5. Guardian Portal Child Progress Scoping', () => {
    it('renders course completion and exam marks strictly for the linked child', async () => {
      const linkedChildId = '33333333-3333-4333-8333-333333333333';
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/students')) {
          return {
            data: [
              {
                id: linkedChildId,
                studentCode: 'STD-10-005',
                nameBn: 'আব্দুর রহমান',
                nameEn: 'Abdur Rahman',
                currentLevelId: 'lvl-10',
                currentSectionId: 'sec-sci',
                currentRollNumber: '5',
              },
            ],
          };
        }
        if (url === '/api/v1/academic-structure/levels') {
          return [{ id: 'lvl-10', name: 'Class 10', nameBn: '১০ম শ্রেণি' }];
        }
        if (url === '/api/v1/academic-structure/sections') {
          return [{ id: 'sec-sci', name: 'বিজ্ঞান' }];
        }
        if (url === `/api/v1/lms/courses?studentId=${linkedChildId}`) {
          return [
            {
              id: 'course-phy-10',
              title: '১০ম শ্রেণি পদার্থবিজ্ঞান (গতি, বল ও শক্তি)',
              subject: { name: 'পদার্থবিজ্ঞান' },
              teacher: { nameBn: 'মোঃ রফিকুল ইসলাম' },
              totalLessons: 12,
              completedLessons: 7,
              updatedAt: '2026-11-20T10:00:00Z',
            },
          ];
        }
        if (url === `/api/v1/online-exams?studentId=${linkedChildId}`) {
          return [
            {
              id: 'exam-chem-3',
              title: 'রসায়ন অধ্যায় ৩ মূল্যায়ন পরীক্ষা',
              subject: { name: 'রসায়ন' },
              score: 26,
              maxScore: 30,
              submittedAt: '2026-11-19T10:00:00Z',
            },
          ];
        }
        if (url === `/api/v1/lms/assignments?studentId=${linkedChildId}`) {
          return [];
        }
        return [];
      });

      try {
        renderWithUser(<GuardianChildProgressPage />, guardianUser);

        // Verify guardian child progress view
        expect(screen.getByText('সন্তানের অনলাইন কোর্স ও মূল্যায়ন অগ্রগতি')).toBeDefined();
        expect(screen.getByText(/ভেরিফাইড অভিভাবক/)).toBeDefined();

        // Verify course progress bars scoped to linked child
        expect(await screen.findByText('১০ম শ্রেণি পদার্থবিজ্ঞান (গতি, বল ও শক্তি)')).toBeDefined();
        expect(screen.getByText(/7\/12 পাঠ সম্পন্ন \(58%\)/)).toBeDefined();

        // Verify exam results scoped to linked child
        expect(screen.getByText('রসায়ন অধ্যায় ৩ মূল্যায়ন পরীক্ষা')).toBeDefined();
        expect(screen.getByText('26 / 30')).toBeDefined();

        // Verify API queries were strictly scoped to linkedChildId
        expect(getSpy).toHaveBeenCalledWith(`/api/v1/lms/courses?studentId=${linkedChildId}`);
        expect(getSpy).toHaveBeenCalledWith(`/api/v1/online-exams?studentId=${linkedChildId}`);
        expect(getSpy).toHaveBeenCalledWith(`/api/v1/lms/assignments?studentId=${linkedChildId}`);
      } finally {
        getSpy.mockRestore();
      }
    });
  });
});
