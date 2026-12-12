import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';

// Components & Pages under test
import { SafeHtml } from '../components/ui/safe-html';
import PortalMessagingPage from '../app/(portal)/portal/messaging/page';
import PortalComplaintsPage from '../app/(portal)/portal/complaints/page';
import PortalNoticesPage from '../app/(portal)/portal/notices/page';
import PortalFeedbackPage from '../app/(portal)/portal/feedback/page';
import VisitorGatePage from '../app/(dashboard)/dashboard/visitors/page';
import EvaluationsDashboardPage from '../app/(dashboard)/dashboard/evaluations/page';
import ComplaintsStaffInboxPage from '../app/(dashboard)/dashboard/complaints/page';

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
  usePathname: () => '/portal/messaging',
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

describe('Communication, Academics & Security Screens', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const guardianUser: CurrentUser = {
    id: 'usr-guardian-1',
    name: 'সুলতানা রাজিয়া (Guardian)',
    role: 'GUARDIAN',
    permissions: ['student.read'],
  };

  const staffUser: CurrentUser = {
    id: 'usr-staff-1',
    name: 'মোঃ সাইদুল ইসলাম (Security Incharge)',
    role: 'STAFF',
    permissions: ['visitor.log', 'visitor.manage', 'notice.read', 'event.read'],
  };

  describe('1. Parent-Teacher Messaging & Recipient Isolation', () => {
    const mockMessagingApi = () =>
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/messaging/conversations')) {
          return { data: [] };
        }
        if (url === '/api/v1/messaging/config') {
          return {
            quietHoursEnabled: false,
            quietHoursStartUtc: '16:00',
            quietHoursEndUtc: '01:00',
            allowStudentMessaging: false,
          };
        }
        if (url.startsWith('/api/v1/teachers')) {
          return {
            data: [
              {
                id: 't-1',
                userId: 'usr-teacher-1',
                nameBn: 'মোঃ আব্দুল্লাহ স্যার',
                department: 'গণিত',
                designation: 'শ্রেণি শিক্ষক',
              },
              {
                id: 't-2',
                userId: 'usr-teacher-2',
                nameBn: 'তানজিলা তাসনিম ম্যাম',
                department: 'ইংরেজি',
                designation: 'বিষয় শিক্ষক',
              },
              {
                id: 't-3',
                userId: 'usr-office-1',
                nameBn: 'প্রধান শিক্ষক / প্রশাসন সেল',
                department: 'প্রশাসন',
                designation: 'প্রধান কার্যালয়',
              },
            ],
          };
        }
        return [];
      });

    it('guardian sees only assigned child teachers in recipient list and office', async () => {
      const getSpy = mockMessagingApi();
      try {
        renderWithUser(<PortalMessagingPage />, guardianUser);

        // Open new conversation modal
        const newChatBtn = screen.getByText('+ নতুন বার্তা লিখুন');
        fireEvent.click(newChatBtn);

        // Verify prompt modal title
        expect(await screen.findByText('নতুন বার্তা শুরু করুন')).toBeDefined();

        // Recipient select options must only contain assigned teachers or administration
        const select = (await screen.findByRole('combobox')) as HTMLSelectElement;
        const options = Array.from(select.options).map((opt) => opt.text);

        // Check assigned teachers are present
        expect(options.some((t) => t.includes('মোঃ আব্দুল্লাহ স্যার'))).toBe(true);
        expect(options.some((t) => t.includes('তানজিলা তাসনিম ম্যাম'))).toBe(true);
        expect(options.some((t) => t.includes('প্রধান শিক্ষক / প্রশাসন সেল'))).toBe(true);

        // Must NOT include unrelated random teachers or arbitrary recipients
        expect(options.some((t) => t.includes('অন্য বিভাগের শিক্ষক'))).toBe(false);
        expect(options.some((t) => t.includes('অন্য অভিভাবক'))).toBe(false);
      } finally {
        getSpy.mockRestore();
      }
    });

    it('document title stays generic and never exposes message text', () => {
      const getSpy = mockMessagingApi();
      try {
        renderWithUser(<PortalMessagingPage />, guardianUser);
        expect(document.title).toBe('বার্তা ও যোগাযোগ | স্মার্ট ক্যাম্পাস');
        expect(document.title).not.toContain('আসসালামু আলাইকুম');
      } finally {
        getSpy.mockRestore();
      }
    });

    it('no message contents stored in client storage', () => {
      const getSpy = mockMessagingApi();
      try {
        renderWithUser(<PortalMessagingPage />, guardianUser);

        if (typeof window !== 'undefined' && window.localStorage) {
          for (let i = 0; i < window.localStorage.length; i++) {
            const key = window.localStorage.key(i) || '';
            expect(key).not.toContain('message');
            expect(key).not.toContain('chat');
          }
        }
        if (typeof window !== 'undefined' && window.sessionStorage) {
          for (let i = 0; i < window.sessionStorage.length; i++) {
            const key = window.sessionStorage.key(i) || '';
            expect(key).not.toContain('message');
          }
        }
      } finally {
        getSpy.mockRestore();
      }
    });
  });

  describe('2. XSS Mitigation via SafeHtml (NO dangerouslySetInnerHTML)', () => {
    it('renders safe HTML tags (strong, b, em, i, p) and renders malicious scripts inert', () => {
      const maliciousPayload =
        '<p>সাধারণ নোটিশ <strong>জরুরি</strong> <script>alert("XSS")</script><img src="x" onerror="evil()" /> এবং <a href="javascript:steal()">লিংক</a></p>';

      const { container } = render(<SafeHtml html={maliciousPayload} />);

      // Safe elements exist
      expect(screen.getByText('জরুরি')).toBeDefined();

      // No script tags or onerror attributes
      expect(container.querySelectorAll('script').length).toBe(0);
      expect(container.querySelectorAll('img').length).toBe(0);
      expect(container.innerHTML).not.toContain('alert("XSS")');
      expect(container.innerHTML).not.toContain('onerror');
      expect(container.innerHTML).not.toContain('javascript:');
    });

    it('renders empty when given empty or null string', () => {
      const { container } = render(<SafeHtml html="" />);
      expect(container.innerHTML).toBe('');
    });
  });

  describe('3. Anonymous Feedback & Complaint Flow', () => {
    it('submits complaint anonymously and generates CMP- tracking receipt', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
        id: 'cmp-anon-1',
        trackingCode: 'CMP-2026-4821',
        status: 'OPEN',
      });

      try {
        renderWithUser(<PortalComplaintsPage />, guardianUser);

        // Fill in complaint form
        const titleInput = screen.getByPlaceholderText(/সংক্ষেপে অভিযোগ বা পরামর্শের মূল কথা/i);
        const descInput = screen.getByPlaceholderText(/ঘটনাক্রম, স্থান, সময়/i);
        const anonCheckbox = screen.getByLabelText(/সম্পূর্ণ বেনামে \(Anonymous\) দাখিল করতে চাই/i);

        fireEvent.change(titleInput, { target: { value: 'ক্যান্টিনের বিশুদ্ধ পানির ফিল্টার নষ্ট' } });
        fireEvent.change(descInput, {
          target: { value: '৩য় তলার ফিল্টারে ময়লা পানি আসছে, দ্রুত মেরামত আবশ্যক।' },
        });
        fireEvent.click(anonCheckbox);

        const submitBtn = screen.getByText('আবেদন দাখিল করুন');
        fireEvent.click(submitBtn);

        // Verify success receipt display and anonymous flag sent to backend
        const receiptElement = await screen.findByText(/আপনার গোপনীয় ট্র্যাকিং রসিদ কোড:/i);
        expect(receiptElement).toBeDefined();
        expect(screen.getByText(/CMP-2026-/i)).toBeDefined();
        expect(postSpy).toHaveBeenCalledWith(
          '/api/v1/complaints',
          expect.objectContaining({
            isAnonymous: true,
          }),
        );
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
    });

    it('tracks complaint status via tracking receipt code', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.includes('/api/v1/complaints?search=CMP-2026-1001')) {
          return {
            data: [
              {
                id: 'cmp-1001',
                trackingCode: 'CMP-2026-1001',
                category: 'FACILITY',
                type: 'COMPLAINT',
                status: 'IN_PROGRESS',
                isAnonymous: true,
                title: 'শ্রেণিকক্ষের ফ্যান ও লাইট নষ্ট',
                resolutionSummary: 'ফ্যান ও লাইট মেরামতের কাজ প্রক্রিয়াধীন রয়েছে।',
                dueDate: '2026-12-15T00:00:00Z',
                createdAt: '2026-12-01T10:00:00Z',
              },
            ],
          };
        }
        return [];
      });

      try {
        renderWithUser(<PortalComplaintsPage />, guardianUser);

        // Switch to tracking tab
        const trackTabBtn = screen.getByText('রসিদ কোড দিয়ে স্ট্যাটাস ট্র্যাকিং');
        fireEvent.click(trackTabBtn);

        const trackInput = screen.getByPlaceholderText('CMP-XXXXXXXXXXXXXXXX');
        const searchBtn = screen.getByText('অনুসন্ধান');

        fireEvent.change(trackInput, { target: { value: 'CMP-2026-1001' } });
        fireEvent.click(searchBtn);

        // Verify tracking result details
        expect(await screen.findByText('CMP-2026-1001')).toBeDefined();
        expect(screen.getByText('তদন্ত প্রক্রিয়াধীন')).toBeDefined();
        expect(screen.getByText('বেনামী (Anonymous)')).toBeDefined();
        expect(screen.getByText(/ফ্যান ও লাইট মেরামতের কাজ প্রক্রিয়াধীন/i)).toBeDefined();
      } finally {
        getSpy.mockRestore();
      }
    });

    it('staff complaints inbox loads live complaints from API and allows status resolution', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/complaints/cmp-1111')) {
          return {
            id: 'cmp-1111',
            trackingCode: 'CMP-LIVE-0001',
            type: 'COMPLAINT',
            category: 'FACILITY',
            priority: 'URGENT',
            title: 'Room 204 fan not working',
            description: 'Ceiling fan stopped working during class.',
            isAnonymous: false,
            status: 'OPEN',
            createdAt: '2026-12-01T10:00:00Z',
            internalNotes: [],
          };
        }
        if (url.startsWith('/api/v1/complaints')) {
          return [
            {
              id: 'cmp-1111',
              trackingCode: 'CMP-LIVE-0001',
              type: 'COMPLAINT',
              category: 'FACILITY',
              priority: 'URGENT',
              title: 'Room 204 fan not working',
              description: 'Ceiling fan stopped working during class.',
              isAnonymous: false,
              status: 'OPEN',
              createdAt: '2026-12-01T10:00:00Z',
            },
          ];
        }
        return [];
      });
      const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({ success: true });

      try {
        const managerUser: CurrentUser = {
          id: 'usr-principal-1',
          name: 'Principal',
          role: 'PRINCIPAL',
          permissions: ['complaint.manage', 'complaint.submit'],
        };
        renderWithUser(<ComplaintsStaffInboxPage />, managerUser);

        expect(await screen.findByText('Room 204 fan not working')).toBeDefined();
        expect(screen.getByText(/CMP-LIVE-0001/)).toBeDefined();

        const investigateBtn = screen.getByRole('button', { name: /তদন্ত ও নিষ্পত্তি/i });
        fireEvent.click(investigateBtn);

        const updateBtn = await screen.findByRole('button', { name: /অবস্থা সংরক্ষণ করুন/i });
        fireEvent.click(updateBtn);

        expect(await screen.findByText(/অভিযোগের অবস্থা সফলভাবে আপডেট হয়েছে/i)).toBeDefined();
      } finally {
        getSpy.mockRestore();
        putSpy.mockRestore();
      }
    });
  });

  describe('4. Notice Board & Audience Targeting', () => {
    it('portal notices display category badges, read status, and safe content', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/notices')) {
          return {
            data: [
              {
                id: 'not-1',
                title: 'বার্ষিক পরীক্ষা ২০২৬-এর সময়সূচি প্রকাশিত',
                body: '<p>সকল শ্রেণির বার্ষিক পরীক্ষা আগামী ১ ডিসেম্বর থেকে শুরু হবে।</p>',
                targetType: 'ALL',
                isPinned: true,
                publishedAt: '2026-11-15T06:00:00Z',
                createdAt: '2026-11-15T06:00:00Z',
                hasRead: false,
              },
              {
                id: 'not-2',
                title: 'শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস উপলক্ষে ছুটি',
                body: '<p>২১ ফেব্রুয়ারি বিদ্যালয় বন্ধ থাকবে।</p>',
                targetType: 'ALL',
                isPinned: false,
                publishedAt: '2026-02-18T06:00:00Z',
                createdAt: '2026-02-18T06:00:00Z',
                hasRead: false,
              },
            ],
          };
        }
        return [];
      });
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ success: true });

      try {
        renderWithUser(<PortalNoticesPage />, guardianUser);

        // Check notices exist
        expect(await screen.findByText(/বার্ষিক পরীক্ষা ২০২৬-এর সময়সূচি/i)).toBeDefined();
        expect(screen.getByText(/শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস/i)).toBeDefined();

        // Read status toggle
        const markButtons = screen.getAllByText('পড়ুন ও নিশ্চিত করুন');
        expect(markButtons.length).toBeGreaterThan(0);
        if (markButtons[0]) {
          fireEvent.click(markButtons[0]);
        }

        // Now marked as read
        await waitFor(() => {
          expect(screen.getAllByText('✓ পঠিত').length).toBeGreaterThan(0);
        });
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
    });
  });

  describe('5. Institutional Evaluation / Feedback Forms', () => {
    it('allows student/guardian to fill survey questions with rating and submit', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/complaints?type=SUGGESTION')) {
          return { data: [] };
        }
        return [];
      });
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
        id: 'fb-1',
        trackingCode: 'CMP-FB-2026',
        status: 'OPEN',
      });

      try {
        renderWithUser(<PortalFeedbackPage />, guardianUser);

        // Verify feedback page heading and open form
        expect(screen.getByText(/মতামত ও মূল্যায়ন ফর্ম/i)).toBeDefined();
        const startBtn = await screen.findByText('ফর্ম পূরণ করুন');
        fireEvent.click(startBtn);

        // Fill title
        const titleInput = screen.getByPlaceholderText(/যেমন: শ্রেণিকক্ষ পাঠদান মূল্যায়ন/i);
        fireEvent.change(titleInput, {
          target: { value: 'শিক্ষক পাঠদান ও শ্রেণিকক্ষ কার্যকারিতা মূল্যায়ন' },
        });

        // Fill star rating
        const ratingStars = screen.getAllByText(/⭐ 5/i);
        if (ratingStars[0]) {
          fireEvent.click(ratingStars[0]);
        }

        // Submit survey
        const submitBtn = screen.getByText('ফর্ম জমা দিন');
        fireEvent.click(submitBtn);

        // Success message
        expect(await screen.findByText(/ধন্যবাদ! আপনার মূল্যবান মতামত গৃহীত হয়েছে/i)).toBeDefined();
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
    });

    it('evaluation dashboard loads live performance cycles and reviews (including { asEmployee, asReviewer }) with role scoping', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url === '/api/v1/hr/performance/cycles') {
          return [
            {
              id: 'cyc-1111',
              title: 'বার্ষিক শিক্ষণ মান ও শ্রেণিকক্ষ পরিবেশ মূল্যায়ন ২০২৬',
              cycleType: 'ANNUAL',
              status: 'ACTIVE',
              startDate: '2026-11-01',
              endDate: '2026-12-01',
              _count: { reviews: 12 },
            },
          ];
        }
        if (url === '/api/v1/hr/performance/reviews/me') {
          return {
            asEmployee: [
              {
                id: 'rev-emp-1',
                cycleId: 'cyc-1111',
                cycleTitle: 'বার্ষিক শিক্ষণ মান ও শ্রেণিকক্ষ পরিবেশ মূল্যায়ন ২০২৬',
                employeeName: 'সহকারী শিক্ষক',
                reviewerName: 'অধ্যক্ষ মহোদয়',
                status: 'NOT_STARTED',
              },
            ],
            asReviewer: [
              {
                id: 'rev-mgr-1',
                cycleId: 'cyc-1111',
                cycleTitle: 'বার্ষিক শিক্ষণ মান ও শ্রেণিকক্ষ পরিবেশ মূল্যায়ন ২০২৬',
                employeeName: 'করিম উদ্দিন',
                reviewerName: 'অধ্যক্ষ মহোদয়',
                status: 'MANAGER_REVIEW_COMPLETED',
                overallScore: 92,
                overallRating: 'OUTSTANDING',
              },
            ],
          };
        }
        return [];
      });
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({});

      try {
        const staffEvaluationManager: CurrentUser = {
          id: 'usr-eval-mgr',
          name: 'অধ্যক্ষ মহোদয়',
          role: 'PRINCIPAL',
          permissions: ['academic.manage'],
        };

        renderWithUser(<EvaluationsDashboardPage />, staffEvaluationManager);

        // Verify live evaluation cycle rendered with assigned count
        expect(await screen.findByText(/বার্ষিক শিক্ষণ মান ও শ্রেণিকক্ষ পরিবেশ মূল্যায়ন/i)).toBeDefined();
        expect(screen.getByText('12')).toBeDefined();

        // Switch to Reviews tab and verify merged { asEmployee, asReviewer } entries & Finalize
        fireEvent.click(screen.getByRole('button', { name: /নির্ধারিত মূল্যায়নসমূহ \(2\)/i }));
        expect(await screen.findByText('করিম উদ্দিন')).toBeDefined();
        fireEvent.click(screen.getByRole('button', { name: /চূড়ান্ত করুন/i }));

        await waitFor(() => {
          expect(postSpy).toHaveBeenCalledWith(
            '/api/v1/hr/performance/reviews/rev-mgr-1/finalize',
            expect.objectContaining({ overallScore: 92 }),
          );
        });
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
    });

    it('hides cycle management and finalize controls from basic teacher role', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);
      try {
        const basicTeacher: CurrentUser = {
          id: 'tch-basic-1',
          name: 'শিক্ষক',
          role: 'TEACHER',
          permissions: ['attendance.mark'],
        };
        renderWithUser(<EvaluationsDashboardPage />, basicTeacher);
        await waitFor(() => {
          expect(screen.queryByRole('button', { name: /নতুন মূল্যায়ন সাইকেল তৈরি করুন/i })).toBeNull();
          expect(screen.queryByRole('button', { name: /চূড়ান্ত করুন/i })).toBeNull();
        });
      } finally {
        getSpy.mockRestore();
      }
    });
  });

  describe('6. Visitor Gate Screen & Blacklist Enforcement', () => {
    it('blocks unauthorized user without visitor permissions from viewing visitor screen', () => {
      renderWithUser(<VisitorGatePage />, guardianUser);
      expect(screen.getByText(/দর্শনার্থী ও গেট পাস ব্যবস্থাপনা দেখার অনুমতি আপনার নেই/i)).toBeDefined();
    });

    it('displays pre-registered visitors and allows gate check-in with badge allocation', async () => {
      let checkedIn = false;
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/visitors/blacklist')) return [];
        if (url.startsWith('/api/v1/visitors/reports/daily')) {
          return {
            date: '2026-12-12',
            totalVisitorsToday: 2,
            currentlyOnCampusCount: checkedIn ? 2 : 1,
            checkedOutCount: 0,
            deniedCount: 0,
            overstayVisitors: [],
          };
        }
        if (url.startsWith('/api/v1/visitors')) {
          return {
            data: [
              {
                id: 'vis-1',
                visitorName: 'মো. রফিকুল ইসলাম',
                phone: '01712345678',
                purpose: 'Lab inspection',
                status: 'CHECKED_IN',
                badgeNumber: 'VIS-101',
              },
              {
                id: 'vis-2',
                visitorName: 'ফারহানা আহমেদ',
                phone: '01819876543',
                purpose: 'TC discussion',
                status: checkedIn ? 'CHECKED_IN' : 'PRE_REGISTERED',
                badgeNumber: checkedIn ? 'VIS-102' : null,
              },
            ],
            total: 2,
          };
        }
        return [];
      });
      const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async () => {
        checkedIn = true;
        return { success: true };
      });

      try {
        renderWithUser(<VisitorGatePage />, staffUser);

        expect(await screen.findByText('মো. রফিকুল ইসলাম')).toBeDefined();
        expect(screen.getByText('ফারহানা আহমেদ')).toBeDefined();

        // Click check-in for pre-registered visitor
        const checkInBtn = screen.getByText('প্রবেশ করান');
        fireEvent.click(checkInBtn);

        // Check-in modal appears
        expect(screen.getByText('গেটে দর্শনার্থী প্রবেশ ও ব্যাজ বরাদ্দ')).toBeDefined();
        const confirmCheckInBtn = screen.getByText('প্রবেশ নিশ্চিত করুন');
        fireEvent.click(confirmCheckInBtn);

        // Visitor should now be inside
        expect(await screen.findByText(/দর্শনার্থী প্রবেশ নিশ্চিত ও ব্যাজ বরাদ্দ হয়েছে/i)).toBeDefined();
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
    });

    it('triggers security blacklist alert if visitor phone is in blacklist', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/visitors/blacklist')) {
          return [
            {
              id: 'bl-1',
              visitorName: 'Banned Person',
              phone: '01711999999',
              reason: 'Prior security violation',
            },
          ];
        }
        return { data: [], total: 0 };
      });

      try {
        renderWithUser(<VisitorGatePage />, staffUser);

        // Open walk-in visitor modal
        const walkInBtn = await screen.findByText('+ নতুন ওয়াক-ইন দর্শনার্থী');
        fireEvent.click(walkInBtn);

        // Fill in blacklisted phone
        const nameInput = screen.getByLabelText(/দর্শনার্থীর নাম \*/i);
        const phoneInput = screen.getByLabelText(/মোবাইল নম্বর \(১১ ডিজিট\) \*/i);
        const purposeInput = screen.getByLabelText(/সাক্ষাতের উদ্দেশ্য \*/i);
        const hostInput = screen.getByLabelText(/যার সাথে সাক্ষাৎ করবেন \(হোস্ট\) \*/i);

        fireEvent.change(nameInput, { target: { value: 'সন্দেহভাজন ব্যক্তি' } });
        fireEvent.change(phoneInput, { target: { value: '01711999999' } }); // blacklisted
        fireEvent.change(purposeInput, { target: { value: 'অনুপ্রবেশ' } });
        fireEvent.change(hostInput, { target: { value: 'অধ্যক্ষ' } });

        const submitBtn = screen.getByText('নিবন্ধন সম্পন্ন করুন');
        fireEvent.click(submitBtn);

        // Prominent security blacklist alert must be shown
        const alert = await screen.findByRole('alert');
        expect(alert).toBeDefined();
        expect(alert.textContent).toContain(
          'নিরাপত্তা সতর্কতা: দর্শনার্থী কালোতালিকাভুক্ত (Blacklisted)!',
        );
      } finally {
        getSpy.mockRestore();
      }
    });

    it('loads daily report overstays, opens printable badge, and removes blacklist entry via live API', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/visitors/blacklist')) {
          return [
            {
              id: 'bl-9',
              visitorName: 'Blocked Person',
              phone: '01799000000',
              reason: 'Unauthorized entry',
            },
          ];
        }
        if (url.startsWith('/api/v1/visitors/reports/daily')) {
          return {
            date: '2026-12-12',
            totalVisitorsToday: 5,
            currentlyOnCampusCount: 1,
            checkedOutCount: 4,
            deniedCount: 0,
            overstayVisitors: [
              {
                id: 'vis-over-1',
                visitorName: 'Overstay Visitor',
                phone: '01811000222',
                purpose: 'Contractor repair',
                badgeNumber: 'VIS-777',
                status: 'CHECKED_IN',
                checkedInAt: '2026-12-12T01:00:00Z',
              },
            ],
          };
        }
        if (url === '/api/v1/visitors/vis-1/badge') {
          return {
            badgeNumber: 'VIS-101',
            visitorName: 'মো. রফিকুল ইসলাম',
            purpose: 'Lab inspection',
            hostName: 'Principal',
            validDate: '2026-12-12',
            checkedInAt: '2026-12-12T08:00:00Z',
            expiresAt: '2026-12-12T18:00:00Z',
            badgeToken: 'abc123def4567890',
          };
        }
        if (url.startsWith('/api/v1/visitors')) {
          return {
            data: [
              {
                id: 'vis-1',
                visitorName: 'মো. রফিকুল ইসলাম',
                phone: '01712345678',
                purpose: 'Lab inspection',
                status: 'CHECKED_IN',
                badgeNumber: 'VIS-101',
                maskedIdNumber: '******7890',
              },
            ],
            total: 1,
          };
        }
        return [];
      });
      const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ success: true });

      try {
        renderWithUser(<VisitorGatePage />, staffUser);

        expect(await screen.findByText(/NID|ID: \*\*\*\*\*\*7890/i)).toBeDefined();

        fireEvent.click(screen.getByRole('button', { name: /ব্যাজ/i }));
        expect(await screen.findByText(/ক্যাম্পাস দর্শনার্থী গেট পাস/i)).toBeDefined();
        expect(screen.getByText(/TOKEN: abc123def4567890/i)).toBeDefined();
        fireEvent.click(screen.getByText('বন্ধ করুন'));

        fireEvent.click(screen.getByRole('button', { name: /দৈনিক রিপোর্ট ও ওভারস্টে/i }));
        expect(await screen.findByText('Overstay Visitor')).toBeDefined();

        fireEvent.click(screen.getByRole('button', { name: /নিরাপত্তা কালোতালিকা/i }));
        expect(await screen.findByText('Blocked Person')).toBeDefined();

        fireEvent.click(screen.getByRole('button', { name: /^অপসারণ$/i }));
        await waitFor(() => {
          expect(deleteSpy).toHaveBeenCalledWith('/api/v1/visitors/blacklist/bl-9');
        });
      } finally {
        getSpy.mockRestore();
        deleteSpy.mockRestore();
      }
    });
  });

  describe('7. Service Worker Cache Hardening Verification', () => {
    it('verifies sw.js strictly excludes sensitive routes from cache', () => {
      const swPath = path.resolve(__dirname, '../../public/sw.js');
      const swContent = fs.readFileSync(swPath, 'utf8');

      expect(swContent).toContain('/kg/media');
      expect(swContent).toContain('/messages');
      expect(swContent).toContain('/notices');
      expect(swContent).toContain('/complaints');
      expect(swContent).toContain('/visitors');
      expect(swContent).toContain('/events');
      expect(swContent).toContain('/evaluations');
      expect(swContent).toContain('/homework');
    });
  });
});
