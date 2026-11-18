import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';

// Components & Pages under test
import { KgAlbumUploadModal } from '../components/kg/kg-album-upload-modal';
import { KgPickupGateScreen } from '../components/kg/kg-pickup-gate-screen';
import { HifzDailyEntryModal } from '../components/madrasa/hifz-daily-entry-modal';
import { HijriDateToggle, getTabularHijriDate } from '../components/madrasa/hijri-date-toggle';
import { OutpassApprovalModal } from '../components/madrasa/outpass-approval-modal';
import GuardianKgPortalPage from '../app/(portal)/portal/kg/page';
import GuardianMadrasaPortalPage from '../app/(portal)/portal/madrasa/page';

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
  usePathname: () => '/portal/kg',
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

describe('KG & Madrasa Frontend Screens & Security Controls', () => {
  const guardianUser: CurrentUser = {
    id: 'usr-guardian-1',
    name: 'সুলতানা রাজিয়া (Guardian)',
    role: 'GUARDIAN',
    permissions: ['student.read'],
  };

  const _staffUser: CurrentUser = {
    id: 'usr-staff-1',
    name: 'উস্তাদ মাওলানা আব্দুর রহমান',
    role: 'TEACHER',
    permissions: [
      'kg.diary.write',
      'kg.diary.read',
      'kg.assess',
      'kg.media.upload',
      'kg.media.read',
      'kg.pickup.verify',
      'madrasa.hifz.write',
      'madrasa.hifz.read',
      'hostel.read',
      'hostel.manage',
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================================================
  // 1. Consent Blocks Tagging in KG Media Album
  // ==========================================================================
  describe('1. Consent Blocks Tagging (KG Media Privacy)', () => {
    it('disables tagging checkbox and renders blocked notice for students without media consent', () => {
      const mockSubmit = vi.fn();
      const mockClose = vi.fn();

      const students = [
        { id: 'stu-1', name: 'আফরিন জাহান', roll: 1, hasConsent: true, consentDate: '2025-01-10' },
        { id: 'stu-2', name: 'তাহমিদ হাসান', roll: 2, hasConsent: false }, // WITHOUT CONSENT
      ];

      render(
        <KgAlbumUploadModal
          isOpen={true}
          onClose={mockClose}
          onSubmit={mockSubmit}
          students={students}
        />,
      );

      // Student 1 (has consent) checkbox is ENABLED
      const student1Checkbox = screen.getByTestId('tag-student-stu-1') as HTMLInputElement;
      expect(student1Checkbox.disabled).toBe(false);

      // Student 2 (NO consent) checkbox is DISABLED
      const student2Checkbox = screen.getByTestId('tag-student-stu-2') as HTMLInputElement;
      expect(student2Checkbox.disabled).toBe(true);

      // Blocked badge and alert text are visible
      expect(screen.getByTestId('consent-blocked-stu-2')).toBeDefined();
      expect(screen.getByText(/ছবি প্রকাশের সম্মতি নেই/i)).toBeDefined();
    });
  });

  // ==========================================================================
  // 2. Guardian Sees Only Own Child Media & Controls
  // ==========================================================================
  describe("2. Guardian Portal: Own Child's Media & Privacy Toggle", () => {
    it("renders linked child's diary feed, signed photo gallery and allows consent revocation", async () => {
      renderWithUser(<GuardianKgPortalPage />, guardianUser);

      // Verify page loaded for linked child
      expect(screen.getByText(/কেজি ও শিশু বিকাশ পোর্টাল/i)).toBeDefined();
      expect(screen.getByText(/আজকের ডায়েরি ও ক্লাসরুম আপডেট/i)).toBeDefined();

      // Consent status initially active
      expect(screen.getByText(/সম্মতি সক্রিয়/i)).toBeDefined();

      // Revoke consent
      const revokeBtn = screen.getByRole('button', { name: /সম্মতি প্রত্যাহার করুন/i });
      fireEvent.click(revokeBtn);

      await waitFor(() => {
        expect(screen.getByText(/সম্মতি প্রত্যাহারকৃত/i)).toBeDefined();
        // Gallery shows hidden notice when consent is revoked
        expect(screen.getByText(/ছবি শেয়ারিং সম্মতি প্রত্যাহার করা রয়েছে/i)).toBeDefined();
      });
    });

    it('generates 10-minute countdown OTP pickup code for gate handover', async () => {
      renderWithUser(<GuardianKgPortalPage />, guardianUser);

      const generateBtn = screen.getByRole('button', {
        name: /নতুন পিকআপ ওটিপি জেনারেট করুন/i,
      });
      fireEvent.click(generateBtn);

      // Generates 6-digit OTP and starts timer
      await waitFor(() => {
        expect(screen.getByText(/আপনার ওটিপি কোড:/i)).toBeDefined();
        expect(screen.getByText(/মেয়াদ বাকি:/i)).toBeDefined();
      });
    });
  });

  // ==========================================================================
  // 3. Gate Screen Result States (ALLOWED / NOT ALLOWED / BLOCKED)
  // ==========================================================================
  describe('3. Gate Pickup Verification Result States', () => {
    it('displays ALLOWED banner when OTP is verified successfully', async () => {
      const mockVerifyOtp = vi.fn().mockResolvedValue({
        status: 'ALLOWED',
        message: 'ওটিপি কোড সফলভাবে যাচাইকৃত।',
        verifiedPerson: {
          id: 'auth-1',
          name: 'মোহাম্মদ রফিকুল ইসলাম',
          relation: 'বাবা',
          phone: '01711000001',
        },
        timestamp: '12:30 PM',
      });
      const mockManual = vi.fn();

      render(<KgPickupGateScreen onVerifyOtp={mockVerifyOtp} onManualVerify={mockManual} />);

      // Select student 1
      const studentButton = screen.getByText(/আফরিন জাহান মেহজাবিন/i);
      fireEvent.click(studentButton);

      // Enter OTP and submit
      const otpInput = screen.getByPlaceholderText(/৬ ডিজিটের ওটিপি নম্বর লিখুন/i);
      fireEvent.change(otpInput, { target: { value: '123456' } });

      const verifyBtn = screen.getByRole('button', { name: /কোড যাচাই/i });
      fireEvent.click(verifyBtn);

      await waitFor(() => {
        expect(screen.getByText(/অনুমোদিত \(ALLOWED\)/i)).toBeDefined();
        expect(screen.getByText(/হস্তান্তর গ্রহণকারী:/i)).toBeDefined();
        expect(screen.getAllByText(/মোহাম্মদ রফিকুল ইসলাম/i).length).toBeGreaterThan(0);
      });
    });

    it('displays NOT ALLOWED banner when OTP is invalid or expired', async () => {
      const mockVerifyOtp = vi.fn().mockResolvedValue({
        status: 'NOT_ALLOWED',
        message: 'ওটিপি কোড ভুল অথবা মেয়াদোত্তীর্ণ।',
        timestamp: '12:35 PM',
      });
      const mockManual = vi.fn();

      render(<KgPickupGateScreen onVerifyOtp={mockVerifyOtp} onManualVerify={mockManual} />);

      // Select student
      fireEvent.click(screen.getByText(/আফরিন জাহান মেহজাবিন/i));

      // Enter invalid OTP
      const otpInput = screen.getByPlaceholderText(/৬ ডিজিটের ওটিপি নম্বর লিখুন/i);
      fireEvent.change(otpInput, { target: { value: '000000' } });

      fireEvent.click(screen.getByRole('button', { name: /কোড যাচাই/i }));

      await waitFor(() => {
        expect(screen.getByText(/অনুমোদনহীন \(NOT ALLOWED\)/i)).toBeDefined();
      });
    });

    it('displays BLOCKED ALERT banner when person is court-restricted or prohibited', async () => {
      const mockVerifyOtp = vi.fn();
      const mockManual = vi.fn();

      render(<KgPickupGateScreen onVerifyOtp={mockVerifyOtp} onManualVerify={mockManual} />);

      // Select student with court order
      fireEvent.click(screen.getByText(/তাহমিদ হাসান আরহাম/i));

      // Attempt to authorize blocked person
      const blockedPersonBtn = screen.getByRole('button', {
        name: /নিষিদ্ধ ব্যক্তির সতর্ক সংকেত প্রদর্শন/i,
      });
      fireEvent.click(blockedPersonBtn);

      await waitFor(() => {
        expect(screen.getByText(/নিষিদ্ধ ব্যক্তি \/ সতর্কতা \(BLOCKED ALERT\)/i)).toBeDefined();
        expect(screen.getByText(/কোনো অবস্থাতেই শিশু হস্তান্তর করা যাবে না!/i)).toBeDefined();
      });
    });
  });

  // ==========================================================================
  // 4. RTL Rendering & Bilingual Arabic Inputs
  // ==========================================================================
  describe('4. RTL Rendering & Bilingual Arabic Inputs', () => {
    it('applies dir="rtl" on Arabic Surah input and remarks in HifzDailyEntryModal', () => {
      const mockSubmit = vi.fn();
      const mockClose = vi.fn();

      render(
        <HifzDailyEntryModal
          isOpen={true}
          onClose={mockClose}
          onSubmit={mockSubmit}
          studentId="stu-m1"
          studentName="মুহাম্মদ আব্দুল্লাহ"
        />,
      );

      // Arabic Surah input has dir="rtl"
      const arabicSurahInput = screen.getByPlaceholderText('سورة البقرة');
      expect(arabicSurahInput.getAttribute('dir')).toBe('rtl');

      // Arabic Remarks textarea has dir="rtl"
      const arabicRemarksInput = screen.getByPlaceholderText('تلاوة جيدة ومتقنة...');
      expect(arabicRemarksInput.getAttribute('dir')).toBe('rtl');
    });

    it('calculates and renders Tabular Hijri date correctly', () => {
      const gregorianDate = new Date('2025-01-16T12:00:00Z');
      const hijri = getTabularHijriDate(gregorianDate);

      expect(hijri.year).toBe(1446);
      expect(hijri.monthNameBn).toBe('রজব');
      expect(hijri.formattedBn).toContain('১৪৪৬ হিজরি');

      render(<HijriDateToggle gregorianDate={gregorianDate} showToggle={true} />);
      expect(screen.getByText(new RegExp(hijri.monthNameBn, 'i'))).toBeDefined();
    });
  });

  // ==========================================================================
  // 5. Service Worker Never Caches Media
  // ==========================================================================
  describe('5. Service Worker Media Cache Exclusion', () => {
    it('verifies that sw.js explicitly bypasses and rejects caching for /media, /kg/media, /stream, /sanad, and /photos', () => {
      const swPath = path.resolve(process.cwd(), 'public/sw.js');
      const swContent = fs.readFileSync(swPath, 'utf8');

      // Assert bypass rules exist
      expect(swContent).toContain("url.pathname.startsWith('/media')");
      expect(swContent).toContain("url.pathname.startsWith('/kg/media')");
      expect(swContent).toContain("url.pathname.startsWith('/stream')");
      expect(swContent).toContain("url.pathname.startsWith('/sanad')");
      expect(swContent).toContain("url.pathname.startsWith('/photos')");

      // Assert cache put is strictly restricted to static assets
      expect(swContent).toContain('if (isStaticAsset)');
    });
  });

  // ==========================================================================
  // 6. Outpass Approval Flow Requires Guardian Confirmation
  // ==========================================================================
  describe('6. Outpass Approval Flow (Guardian Confirmation Prerequisite)', () => {
    it('blocks and disables staff approval when guardian confirmation is pending', () => {
      const mockApprove = vi.fn();
      const mockReject = vi.fn();
      const mockClose = vi.fn();

      const pendingOutpass = {
        id: 'out-101',
        studentId: 'stu-1',
        studentName: 'আহমেদ জুবায়ের',
        studentRoll: 102,
        reason: 'ডাক্তারের অ্যাপয়েন্টমেন্ট',
        destination: 'ঢাকা মেডিকেল',
        outTime: '10:00 AM',
        expectedReturnTime: '04:00 PM',
        isGuardianConfirmed: false, // NOT CONFIRMED
        status: 'PENDING_GUARDIAN' as const,
      };

      render(
        <OutpassApprovalModal
          isOpen={true}
          onClose={mockClose}
          outpass={pendingOutpass}
          onApprove={mockApprove}
          onReject={mockReject}
        />,
      );

      // Verify banner states awaiting confirmation
      expect(screen.getByText(/অভিভাবকের সম্মতি এখনও অপেক্ষমাণ/i)).toBeDefined();

      // Approve button is DISABLED
      const approveBtn = screen.getByTestId('approve-outpass-btn') as HTMLButtonElement;
      expect(approveBtn.disabled).toBe(true);

      // Click attempt should not call mockApprove
      fireEvent.click(approveBtn);
      expect(mockApprove).not.toHaveBeenCalled();
    });

    it('enables staff approval when guardian confirmation is confirmed', () => {
      const mockApprove = vi.fn();
      const mockReject = vi.fn();
      const mockClose = vi.fn();

      const confirmedOutpass = {
        id: 'out-102',
        studentId: 'stu-1',
        studentName: 'মুহাম্মদ আব্দুল্লাহ',
        studentRoll: 101,
        reason: 'পারিবারিক জরুরি কাজ',
        destination: 'নারায়ণগঞ্জ',
        outTime: '10:00 AM',
        expectedReturnTime: '05:00 PM',
        isGuardianConfirmed: true, // CONFIRMED
        guardianConfirmedAt: '2025-01-15 08:00 PM',
        status: 'GUARDIAN_CONFIRMED' as const,
      };

      render(
        <OutpassApprovalModal
          isOpen={true}
          onClose={mockClose}
          outpass={confirmedOutpass}
          onApprove={mockApprove}
          onReject={mockReject}
        />,
      );

      // Verify banner states confirmed
      expect(screen.getByText(/অভিভাবক কর্তৃক সমর্থিত ও নিশ্চিতকৃত/i)).toBeDefined();

      // Approve button is ENABLED
      const approveBtn = screen.getByTestId('approve-outpass-btn') as HTMLButtonElement;
      expect(approveBtn.disabled).toBe(false);

      // Clicking approve triggers callback
      fireEvent.click(approveBtn);
      expect(mockApprove).toHaveBeenCalledWith('out-102', '');
    });

    it('allows guardian in portal to confirm outpass request', async () => {
      // Mock confirm dialog
      vi.spyOn(window, 'confirm').mockReturnValue(true);

      renderWithUser(<GuardianMadrasaPortalPage />, guardianUser);

      expect(screen.getByText(/হোস্টেল আউটপাস অনুমোদন অনুরোধ/i)).toBeDefined();

      const confirmBtn = screen.getByRole('button', { name: /আউটপাস নিশ্চিত করুন/i });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.getByText(/আপনি সম্মতি প্রদান করেছেন/i)).toBeDefined();
      });
    });
  });
});
