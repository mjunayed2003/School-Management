import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PromotionWizardPage from '../app/(dashboard)/dashboard/promotion/page';
import DisciplinePage from '../app/(dashboard)/dashboard/welfare/discipline/page';
import HealthRecordsPage from '../app/(dashboard)/dashboard/welfare/health/page';
import CounselingPage from '../app/(dashboard)/dashboard/welfare/counseling/page';
import GuardianWelfarePage from '../app/(portal)/portal/welfare/page';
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
  usePathname: () => '/dashboard',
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

class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
}

describe('Welfare & Lifecycle Frontend Screens (Unit & Integration)', () => {
  let localStorageMock: MemoryStorage;
  let sessionStorageMock: MemoryStorage;

  const teacherUser: CurrentUser = {
    id: 'usr-teacher-1',
    name: 'আব্দুর রহিম (Teacher)',
    role: 'TEACHER',
    permissions: [
      'attendance.read',
      'attendance.mark',
      'marks.enter',
      'results.read',
      'student.read',
    ],
  };

  const counselorUser: CurrentUser = {
    id: 'usr-counselor-1',
    name: 'ফাহমিদা নাসরিন (Counselor)',
    role: 'COUNSELOR',
    permissions: [
      'counseling.read',
      'counseling.write',
      'student.read',
    ],
  };

  const principalUser: CurrentUser = {
    id: 'usr-principal-1',
    name: 'ড. মোজাম্মেল হক (Principal)',
    role: 'PRINCIPAL',
    permissions: [
      'academic.manage',
      'promotion.run',
      'promotion.rollback',
      'certificate.approve',
      'certificate.issue',
      'certificate.revoke',
      'idcard.generate',
      'discipline.read',
      'discipline.write',
      'health.read',
      'health.write',
      'health.emergency',
      'counseling.read',
      'counseling.breakglass',
    ],
  };

  const guardianUser: CurrentUser = {
    id: 'usr-guardian-1',
    name: 'মোঃ রফিকুল ইসলাম (Guardian)',
    role: 'GUARDIAN',
    permissions: ['student.read'],
  };

  beforeEach(() => {
    localStorageMock = new MemoryStorage();
    sessionStorageMock = new MemoryStorage();

    Object.defineProperty(window, 'localStorage', {
      value: localStorageMock,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window, 'sessionStorage', {
      value: sessionStorageMock,
      configurable: true,
      writable: true,
    });
  });

  // ============================================================================
  // 1. Promotion Wizard Flow
  // ============================================================================
  describe('1. Promotion Wizard Flow', () => {
    it('renders candidate preview table and allows manual overrides with reason and commit', async () => {
      renderWithUser(<PromotionWizardPage />, principalUser);

      // Verify title & candidates preview
      expect(screen.getByText(/শিক্ষার্থী প্রমোশন ও পরবর্তী বর্ষে স্থানান্তর/i)).toBeDefined();
      expect(screen.getByText(/তানভীর আহমেদ/i)).toBeDefined();
      expect(screen.getByText(/ফারহান চৌধুরী/i)).toBeDefined();

      // Open manual override for candidate
      const overrideButtons = screen.getAllByRole('button', { name: /ওভাররাইড/i });
      fireEvent.click(overrideButtons[0]!);

      expect(screen.getByText(/সিদ্ধান্ত ওভাররাইড করুন/i)).toBeDefined();

      // Enter override reason
      const reasonInput = screen.getByLabelText(/ওভাররাইডের সুনির্দিষ্ট কারণ/i);
      fireEvent.change(reasonInput, { target: { value: 'অভিভাবকের বিশেষ লিখিত আবেদনের প্রেক্ষিতে' } });

      const saveBtn = screen.getByRole('button', { name: /সংরক্ষণ করুন/i });
      fireEvent.click(saveBtn);

      // Open commit dialog
      const commitBtn = screen.getByRole('button', { name: /ব্যাচ প্রমোশন চূড়ান্ত করুন/i });
      fireEvent.click(commitBtn);

      expect(screen.getByText(/প্রমোশন ব্যাচ চূড়ান্ত নিশ্চিতকরণ/i)).toBeDefined();

      const confirmBtn = screen.getByRole('button', { name: /হ্যাঁ, প্রমোশন কার্যকর করুন/i });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.getByText(/প্রমোশন সফলভাবে সম্পন্ন হয়েছে/i)).toBeDefined();
      });
    });
  });

  // ============================================================================
  // 2. Access Control: Teachers cannot see full health editor or counseling notes
  // ============================================================================
  describe('2. Role Access Scoping: Teacher Restrictions', () => {
    it('blocks regular teachers from full health editor view', () => {
      renderWithUser(<HealthRecordsPage />, teacherUser);

      // By default teacher can view the emergency summary tab
      expect(screen.getByText(/জরুরি সারাংশ কার্ড/i)).toBeDefined();

      // Full editor button should NOT be visible to teacher without health.write
      expect(screen.queryByRole('button', { name: /সম্পূর্ণ রেকর্ড এডিটর/i })).toBeNull();
    });

    it('protects counseling notes: teacher cannot view notes or trigger break-glass', () => {
      renderWithUser(<CounselingPage />, teacherUser);

      // Sessions list shows secure locked status
      expect(screen.getByText(/কাউন্সেলিং ও মনস্তাত্ত্বিক সহায়তা নোটস/i)).toBeDefined();
      expect(screen.getAllByText(/🔒 সুরক্ষিত/i).length).toBeGreaterThan(0);

      // Teachers are NOT leadership, so break-glass button must NOT appear
      expect(screen.queryByRole('button', { name: /জরুরি ব্রেক-গ্লাস অনুরোধ/i })).toBeNull();
    });
  });

  // ============================================================================
  // 3. Counseling Break-Glass Emergency Flow
  // ============================================================================
  describe('3. Counseling Break-Glass Emergency Flow', () => {
    it('counselor views notes directly without break-glass', () => {
      renderWithUser(<CounselingPage />, counselorUser);

      // Counselor sees unlocked note buttons
      const readButtons = screen.getAllByRole('button', { name: /নোট পড়ুন 🔓/i });
      expect(readButtons.length).toBeGreaterThan(0);

      fireEvent.click(readButtons[0]!);
      expect(screen.getByText(/🔒 সেশন নোটস \(AES-256-GCM Decrypted\)/i)).toBeDefined();
    });

    it('requires principal to submit written justification and shows active countdown timer', async () => {
      renderWithUser(<CounselingPage />, principalUser);

      // Notes initially locked
      expect(screen.getAllByText(/🔒 সুরক্ষিত/i).length).toBeGreaterThan(0);

      // Principal initiates break-glass
      const breakGlassBtn = screen.getByRole('button', { name: /জরুরি ব্রেক-গ্লাস অনুরোধ/i });
      fireEvent.click(breakGlassBtn);

      expect(screen.getByText(/জরুরি ব্রেক-গ্লাস এক্সেস অনুমোদন ফরম/i)).toBeDefined();

      const reasonField = screen.getByLabelText(/জরুরি ব্রেক-গ্লাস ব্যবহারের সুনির্দিষ্ট কারণ/i);
      fireEvent.change(reasonField, {
        target: { value: 'শিক্ষার্থীর তাৎক্ষণিক আত্মঘাতী ঝুঁকির আশঙ্কা প্রকাশ পাওয়ায় জরুরি পর্যালোচনা' },
      });

      const submitBtn = screen.getByRole('button', { name: /ব্রেক-গ্লাস অনুমোদন ও নোট প্রকাশ করুন/i });
      fireEvent.click(submitBtn);

      // Active countdown banner appears!
      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeDefined();
        expect(screen.getByText(/জরুরি ব্রেক-গ্লাস মোড সক্রিয়/i)).toBeDefined();
      });

      // Notes are now revealed
      const readBtn = screen.getByRole('button', { name: /নোট পড়ুন 🔓/i });
      fireEvent.click(readBtn);

      expect(screen.getByText(/🔒 সেশন নোটস \(AES-256-GCM Decrypted\)/i)).toBeDefined();

      // Principal revokes early
      const revokeBtn = screen.getByRole('button', { name: /অ্যাক্সেস সমাপ্ত করুন \(Revoke\)/i });
      fireEvent.click(revokeBtn);

      expect(screen.getByText(/জরুরি ব্রেক-গ্লাস এক্সেস অবিলম্বে প্রত্যাহার/i)).toBeDefined();
    });
  });

  // ============================================================================
  // 4. Guardian Portal: Certificates, Health & Discipline Notices
  // ============================================================================
  describe('4. Guardian Portal Welfare Access', () => {
    it('allows guardian to submit certificate requests and health update requests', async () => {
      renderWithUser(<GuardianWelfarePage />, guardianUser);

      expect(screen.getByText(/স্বাস্থ্য, সনদ ও আচরণিক বিজ্ঞপ্তি/i)).toBeDefined();
      expect(screen.getByText(/সন্তানের বর্তমান স্বাস্থ্য প্রোফাইল/i)).toBeDefined();

      // Switch to certificates
      const certTab = screen.getByRole('button', { name: /সনদপত্র আবেদন/i });
      fireEvent.click(certTab);

      const requestCertBtn = screen.getByRole('button', { name: /\+ নতুন সনদ আবেদন/i });
      fireEvent.click(requestCertBtn);

      expect(screen.getByText(/নতুন সনদপত্রের আবেদন/i)).toBeDefined();
      const purposeField = screen.getByLabelText(/আবেদনের সুনির্দিষ্ট উদ্দেশ্য/i);
      fireEvent.change(purposeField, { target: { value: 'পাসপোর্ট তৈরির প্রয়োজনে প্রশংসাপত্র' } });

      const submitCertBtn = screen.getByRole('button', { name: /আবেদন জমা দিন/i });
      fireEvent.click(submitCertBtn);

      await waitFor(() => {
        expect(screen.getByText(/সনদপত্রের আবেদন সফলভাবে জমা হয়েছে/i)).toBeDefined();
      });
    });

    it('displays shared discipline notices but strictly excludes internal staff notes', () => {
      renderWithUser(<GuardianWelfarePage />, guardianUser);

      const disciplineTab = screen.getByRole('button', { name: /আচরণিক নোটিশ/i });
      fireEvent.click(disciplineTab);

      expect(screen.getByText(/বিরতির সময় শ্রেণিকক্ষে মারামারি ও নিয়মভঙ্গ/i)).toBeDefined();
      expect(screen.getByText(/গৃহীত পদক্ষেপ:/i)).toBeDefined();

      // STRICT PRIVACY: Internal staff notes must never be in document
      expect(screen.queryByText(/পারিবারিক কাউন্সিলিং প্রয়োজন/i)).toBeNull();
      expect(screen.queryByText(/পূর্ববর্তী আচরণ পর্যবেক্ষণ/i)).toBeNull();
    });
  });

  // ============================================================================
  // 5. Privacy & Storage Inspection: No Sensitive Data in URL or Storage
  // ============================================================================
  describe('5. Storage & Privacy Boundaries', () => {
    it('verifies that no sensitive health, discipline, or counseling data is saved to browser storage', () => {
      renderWithUser(<HealthRecordsPage />, principalUser);
      renderWithUser(<CounselingPage />, counselorUser);
      renderWithUser(<DisciplinePage />, principalUser);

      // Inspect localStorage & sessionStorage
      const allLocalKeys = Object.keys(localStorage);
      const allSessionKeys = Object.keys(sessionStorage);

      for (const k of allLocalKeys) {
        const val = localStorage.getItem(k) || '';
        expect(val).not.toContain('Trauma');
        expect(val).not.toContain('Peanut Allergy');
        expect(val).not.toContain('Fighting');
      }

      for (const k of allSessionKeys) {
        const val = sessionStorage.getItem(k) || '';
        expect(val).not.toContain('Trauma');
        expect(val).not.toContain('Peanut Allergy');
        expect(val).not.toContain('Fighting');
      }
    });

    it('renders sensitive access notice banner on all welfare screens', () => {
      const { unmount: u1 } = renderWithUser(<DisciplinePage />, principalUser);
      expect(screen.getByRole('note', { name: /অডিট অ্যাক্সেস সতর্কতা/i })).toBeDefined();
      u1();

      const { unmount: u2 } = renderWithUser(<HealthRecordsPage />, principalUser);
      expect(screen.getByRole('note', { name: /অডিট অ্যাক্সেস সতর্কতা/i })).toBeDefined();
      u2();

      const { unmount: u3 } = renderWithUser(<CounselingPage />, counselorUser);
      expect(screen.getByRole('note', { name: /অডিট অ্যাক্সেস সতর্কতা/i })).toBeDefined();
      u3();
    });
  });
});
