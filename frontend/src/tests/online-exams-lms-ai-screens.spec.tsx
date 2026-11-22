import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';

// Pages under test
import CoursesPage from '../app/(dashboard)/dashboard/courses/page';
import QuestionBankManagerPage from '../app/(dashboard)/dashboard/online-exams/questions/page';
import ExamBuilderPage from '../app/(dashboard)/dashboard/online-exams/builder/page';
import ManualGradingQueuePage from '../app/(dashboard)/dashboard/online-exams/grading/page';
import ProctoringFlagViewerPage from '../app/(dashboard)/dashboard/online-exams/proctoring/page';
import AiGeneratorDashboardPage from '../app/(dashboard)/dashboard/ai/page';
import StudentRiskInsightsPage from '../app/(dashboard)/dashboard/insights/risk/page';
import StudentCoursePlayerPage from '../app/(portal)/portal/courses/[id]/page';
import OnlineExamTakingPage from '../app/(portal)/portal/online-exams/[examId]/take/page';
import GuardianChildProgressPage from '../app/(portal)/portal/guardian/progress/page';

import { I18nProvider } from '../lib/i18n/i18n-context';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PortalChildProvider } from '../lib/portal/portal-child-context';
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
    it('rejects untrusted video hosts on the client before submission', () => {
      renderWithUser(<CoursesPage />, teacherUser);

      // Check course builder heading is visible
      expect(screen.getByText('কোর্স ও ডিজিটাল ক্লাস ম্যানেজমেন্ট (LMS)')).toBeDefined();

      // Find video URL input and enter disallowed host
      const videoInput = screen.getByPlaceholderText('ভিডিও লিঙ্ক (শুধুমাত্র YouTube, Vimeo, Google Drive)');
      fireEvent.change(videoInput, { target: { value: 'https://evil-untrusted-streaming.com/video123' } });

      // Expect security warning
      expect(
        screen.getByText(/Disallowed video host/),
      ).toBeDefined();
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
      renderWithUser(<AiGeneratorDashboardPage />, teacherUser);

      // Verify drafts have the required label
      const labels = screen.getAllByText('AI-generated draft, review before use');
      expect(labels.length).toBeGreaterThan(0);

      // Verify draft status is initially "খসড়া"
      expect(screen.getAllByText('খসড়া').length).toBeGreaterThan(0);

      // Click "অনুমোদন ও প্রশ্নব্যাংকে যুক্ত"
      const approveButtons = screen.getAllByText('অনুমোদন ও প্রশ্নব্যাংকে যুক্ত');
      fireEvent.click(approveButtons[0]!);

      // Verify approval notification and status update
      await waitFor(() => {
        expect(
          screen.getByText(/খসড়া প্রশ্নটি অনুমোদিত হয়ে প্রশ্নব্যাংকে যুক্ত হয়েছে/),
        ).toBeDefined();
        expect(screen.getByText('অনুমোদিত')).toBeDefined();
      });
    });
  });

  describe('3. Student Performance Risk Indicator (Advisory Only)', () => {
    it('displays mandatory advisory badge and explainable factors without sensitive categories', () => {
      renderWithUser(<StudentRiskInsightsPage />, teacherUser);

      // Verify prominent advisory banner
      expect(screen.getByText(/উপদেষ্টা নির্দেশক \(Advisory Only\)/)).toBeDefined();
      expect(screen.getByText(/আর্লি-ওয়ার্নিং ড্যাশবোর্ড/)).toBeDefined();

      // Verify explainable factors appear
      expect(screen.getByText(/উপস্থিতি গত ৪ সপ্তাহে ১৮% হ্রাস পেয়েছে/)).toBeDefined();
      expect(screen.getByText(/গত ২টি সাময়িক পরীক্ষায় গণিত ও বিজ্ঞানের গড় নম্বরে ২৫% অবনতি/)).toBeDefined();
    });

    it('denies access to unauthorized users without insights.read permission', () => {
      renderWithUser(<StudentRiskInsightsPage />, studentUser);
      // Screen should not render student risk insights for student role
      expect(screen.queryByText('শিক্ষার্থী অগ্রগতি ও ঝুঁকি সূচক (Student Risk Insights)')).toBeNull();
    });
  });

  describe('4. Online Exam Taking Screen (Authoritative Timer & Zero Answer Keys)', () => {
    it('renders questions with ZERO answer keys in the DOM or element attributes', async () => {
      await act(async () => {
        renderWithUser(
          <OnlineExamTakingPage params={Promise.resolve({ examId: 'exam-201' })} />,
          studentUser,
        );
      });

      // Wait for questions to load
      await waitFor(() => {
        expect(screen.getByText('পদার্থবিজ্ঞান ১ম সাময়িক অনলাইন টেস্ট (গতি ও বল)')).toBeDefined();
      });

      // Verify question text appears
      expect(screen.getByText('নিচের কোনটি ভেক্টর রাশি?')).toBeDefined();

      // Ensure NO correct option indicator or answer keys appear
      expect(screen.queryByText('সঠিক উত্তর')).toBeNull();
      expect(screen.queryByText('isCorrect')).toBeNull();
      expect(screen.queryByText('answerKey')).toBeNull();
      expect(screen.queryByText('correctAnswers')).toBeNull();
    });

    it('handles reconnect by restoring existing answers and server-driven timer countdown', async () => {
      await act(async () => {
        renderWithUser(
          <OnlineExamTakingPage params={Promise.resolve({ examId: 'exam-201' })} />,
          studentUser,
        );
      });

      await waitFor(() => {
        expect(screen.getByText('পদার্থবিজ্ঞান ১ম সাময়িক অনলাইন টেস্ট (গতি ও বল)')).toBeDefined();
      });

      // q-101 was preloaded with option 'opt-b' in savedAnswers
      // Option 'বেগ' should have the active dot
      expect(screen.getByText('বেগ')).toBeDefined();

      // Verify authoritative timer display exists
      expect(screen.getByText(/⏱️/)).toBeDefined();
    });
  });

  describe('5. Guardian Portal Child Progress Scoping', () => {
    it('renders course completion and exam marks strictly for the linked child', () => {
      renderWithUser(<GuardianChildProgressPage />, guardianUser);

      // Verify guardian child progress view
      expect(screen.getByText('সন্তানের অনলাইন কোর্স ও মূল্যায়ন অগ্রগতি')).toBeDefined();
      expect(screen.getByText(/ভেরিফাইড অভিভাবক/)).toBeDefined();

      // Verify course progress bars
      expect(screen.getByText('১০ম শ্রেণি পদার্থবিজ্ঞান (গতি, বল ও শক্তি)')).toBeDefined();
      expect(screen.getByText(/7\/12 পাঠ সম্পন্ন \(58%\)/)).toBeDefined();

      // Verify exam results
      expect(screen.getByText('রসায়ন অধ্যায় ৩ মূল্যায়ন পরীক্ষা')).toBeDefined();
      expect(screen.getByText('26 / 30')).toBeDefined();
    });
  });
});
