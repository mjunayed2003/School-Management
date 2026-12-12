import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { apiClient } from '../lib/api-client';
import HrManagementPage from '../app/(dashboard)/dashboard/hr/page';
import AccountingDashboardPage from '../app/(dashboard)/dashboard/accounting/page';
import AssetsManagementPage from '../app/(dashboard)/dashboard/assets/page';
import EmployeeSelfServicePortalPage from '../app/(portal)/portal/employee/page';
import PublicCareersPage from '../app/(public)/careers/page';
import PayrollDashboardPage from '../app/(dashboard)/dashboard/payroll/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { AuthProvider } from '../lib/auth/auth-context';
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

describe('HR, Accounting, Assets & Employee Portal Screens (Unit & Integration)', () => {
  const adminUser: CurrentUser = {
    id: 'usr-admin-1',
    name: 'এডমিন ইউজার',
    role: 'ADMIN',
    permissions: [
      'hr.staff.read',
      'hr.staff.manage',
      'hr.leave.approve',
      'hr.review.manage',
      'recruitment.manage',
      'accounting.coa.read',
      'accounting.voucher.create',
      'accounting.voucher.approve',
      'accounting.budget.manage',
      'accounting.bank.reconcile',
      'accounting.period.manage',
      'accounting.report.read',
      'accounting.fund.manage',
      'donation.manage',
      'scholarship.manage',
      'asset.read',
      'asset.manage',
      'maintenance.request',
      'maintenance.manage',
      'booking.request',
      'booking.approve',
    ],
  };

  const teacherUser: CurrentUser = {
    id: 'tch-01',
    name: 'সহকারী শিক্ষক',
    role: 'TEACHER',
    permissions: ['attendance.mark', 'student.read'],
  };

  describe('1. HR Management Screen Access & Interactions', () => {
    it('renders staff directory from live API for authorized admin', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async () => ({
        data: [
          {
            id: 'stf-live-1',
            employeeId: 'EMP-1001',
            department: 'Science & Mathematics',
            designation: 'Assistant Teacher',
            employmentType: 'PERMANENT',
            joiningDate: '2021-03-01',
            status: 'ACTIVE',
            metadata: { fullName: 'মুহাম্মদ রফিকুল ইসলাম' },
          },
        ],
      }));

      try {
        renderWithUser(<HrManagementPage />, adminUser);

        expect(screen.getByText(/মানবসম্পদ ও নিয়োগ ব্যবস্থাপনা/i)).toBeDefined();
        await waitFor(() => {
          expect(screen.getByText(/মুহাম্মদ রফিকুল ইসলাম/i)).toBeDefined();
          expect(screen.getByText(/EMP-1001/i)).toBeDefined();
        });
      } finally {
        getSpy.mockRestore();
      }
    });

    it('blocks unauthorized teacher from seeing staff directory', () => {
      renderWithUser(<HrManagementPage />, teacherUser);

      // Fallback message is shown and employee records are NOT rendered
      expect(screen.getByText(/আপনার স্টাফ ডিরেক্টরি দেখার অনুমতি নেই/i)).toBeDefined();
      expect(screen.queryByText(/EMP-1001/i)).toBeNull();
    });

    it('approves PENDING_APPROVAL leave at active step level using { action: APPROVE }', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/hr/staff')) {
          return { data: [] };
        }
        if (url.startsWith('/api/v1/hr/leave/applications')) {
          return {
            data: [
              {
                id: 'lv-app-1',
                staffProfileId: 'stf-1',
                staffName: 'আব্দুল করিম',
                employeeId: 'EMP-404',
                leaveTypeName: 'Casual Leave',
                startDate: '2026-12-20',
                endDate: '2026-12-21',
                totalDays: 2,
                reason: 'Urgent personal work',
                status: 'PENDING_APPROVAL',
                currentApprovalLevel: 2,
                totalApprovalLevels: 2,
              },
            ],
          };
        }
        return [];
      });
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({});

      try {
        renderWithUser(<HrManagementPage />, adminUser);
        fireEvent.click(screen.getByRole('button', { name: /ছুটির অনুমোদন/i }));

        await waitFor(() => {
          expect(screen.getByText(/আব্দুল করিম/i)).toBeDefined();
          expect(screen.getByText(/ধাপ 2\/2/i)).toBeDefined();
        });

        fireEvent.click(screen.getByRole('button', { name: /^অনুমোদন$/i }));

        await waitFor(() => {
          expect(postSpy).toHaveBeenCalledWith(
            '/api/v1/hr/leave/applications/lv-app-1/steps/2/review',
            expect.objectContaining({ action: 'APPROVE' }),
          );
        });
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
    });

    it('uses valid OFFER_PENDING recruitment stages and loads cycles/reviews cleanly', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/hr/performance/cycles')) {
          return [
            {
              id: 'cyc-1',
              title: 'Annual 2026',
              cycleType: 'ANNUAL',
              startDate: '2026-01-01',
              endDate: '2026-12-31',
              status: 'ACTIVE',
            },
          ];
        }
        if (url === '/api/v1/hr/performance/reviews') {
          return [
            {
              id: 'rev-1',
              cycleTitle: 'Annual 2026',
              employeeName: 'Tariq Aziz',
              reviewerName: 'Principal',
              overallScore: 92,
              overallRating: 'OUTSTANDING',
              status: 'FINALIZED',
            },
          ];
        }
        if (url.startsWith('/api/v1/recruitment/applicants')) {
          return {
            data: [
              {
                id: 'app-1',
                applicantNumber: 'APP-202612-AA11BB',
                jobTitle: 'Math Lecturer',
                name: 'Sadia Afrin',
                highestQualification: 'M.Sc',
                experienceYears: 3,
                stage: 'OFFER_PENDING',
                createdAt: '2026-12-01T00:00:00Z',
              },
            ],
          };
        }
        return { data: [] };
      });

      try {
        renderWithUser(<HrManagementPage />, adminUser);

        fireEvent.click(screen.getByRole('button', { name: /পারফরম্যান্স মূল্যায়ন/i }));
        await waitFor(() => {
          expect(screen.getAllByText(/Annual 2026/i).length).toBeGreaterThan(0);
          expect(screen.getByText(/Tariq Aziz/i)).toBeDefined();
        });

        fireEvent.click(screen.getByRole('button', { name: /নিয়োগ পাইপলাইন/i }));
        await waitFor(() => {
          expect(screen.getByText(/Sadia Afrin/i)).toBeDefined();
        });
        expect(screen.queryByRole('option', { name: 'OFFER' })).toBeNull();
        expect(screen.getByRole('option', { name: 'OFFER_PENDING' })).toBeDefined();
      } finally {
        getSpy.mockRestore();
      }
    });
  });

  describe('2. Accounting Voucher Balance & Period Controls', () => {
    it('blocks posting an unbalanced voucher and enables it once balanced', () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);
      try {
        renderWithUser(<AccountingDashboardPage />, adminUser);

        // Verify live balance indicator
        const balanceBar = screen.getByTestId('voucher-balance-bar');
        expect(balanceBar.textContent).toContain('ভাউচার সম্পূর্ণ ভারসাম্যপূর্ণ');

        // Make it unbalanced by changing debit
        const numberInputs = screen.getAllByRole('spinbutton');
        // Change line 1 debit to 8000
        fireEvent.change(numberInputs[0]!, { target: { value: '8000' } });

        expect(balanceBar.textContent).toContain('ভারসাম্যহীন! অমিল');

        // Post button must be disabled
        const postButton = screen.getByRole('button', {
          name: /ভাউচার পোস্ট করুন/i,
        }) as HTMLButtonElement;
        expect(postButton.disabled).toBe(true);
      } finally {
        getSpy.mockRestore();
      }
    });

    it('prevents self-approval in approval queue from live API vouchers', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/accounting/vouchers')) {
          return {
            data: [
              {
                id: 'vch-self-1',
                voucherNumber: 'VCH-2026-PAY-00001',
                voucherType: 'PAYMENT',
                entryDate: '2026-11-19',
                description: 'Lab maintenance voucher',
                status: 'DRAFT',
                totalDebitMinorUnits: '2500000',
                createdById: 'usr-admin-1',
              },
              {
                id: 'vch-other-2',
                voucherNumber: 'VCH-2026-PAY-00002',
                voucherType: 'PAYMENT',
                entryDate: '2026-11-20',
                description: 'Library book purchase',
                status: 'DRAFT',
                totalDebitMinorUnits: '1500000',
                createdById: 'usr-accountant-2',
              },
            ],
          };
        }
        return [];
      });

      try {
        renderWithUser(<AccountingDashboardPage />, adminUser);

        const approvalTab = screen.getByRole('button', { name: /অনুমোদন কিউ/i });
        fireEvent.click(approvalTab);

        await waitFor(() => {
          expect(screen.getByText('VCH-2026-PAY-00001')).toBeDefined();
          expect(screen.getByText('VCH-2026-PAY-00002')).toBeDefined();
        });

        const selfApproveBtn = screen.getByRole('button', {
          name: /স্ব-অনুমোদন নিষিদ্ধ/i,
        }) as HTMLButtonElement;
        expect(selfApproveBtn.disabled).toBe(true);

        const approveBtn = screen.getByRole('button', { name: /অনুমোদন করুন/i }) as HTMLButtonElement;
        expect(approveBtn.disabled).toBe(false);
      } finally {
        getSpy.mockRestore();
      }
    });

    it('hides accounting action tabs and forms for unauthorized teacher', () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);
      try {
        renderWithUser(<AccountingDashboardPage />, teacherUser);
        expect(screen.queryByRole('button', { name: /ভাউচার পোস্ট করুন/i })).toBeNull();
        expect(screen.queryByRole('button', { name: /অনুমোদন কিউ/i })).toBeNull();
      } finally {
        getSpy.mockRestore();
      }
    });
  });

  describe('3. Assets Management & Stock-Take Verification', () => {
    it('blocks unauthorized user without asset permissions from viewing assets screen', () => {
      const noAssetUser: CurrentUser = {
        id: 'usr-std-1',
        name: 'Student User',
        role: 'STUDENT',
        permissions: ['student.read'],
      };
      renderWithUser(<AssetsManagementPage />, noAssetUser);
      expect(screen.getByText(/সম্পদ দেখার অনুমতি নেই/i)).toBeDefined();
    });

    it('renders asset register with tags and current book values from live API and opens QR modal', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/assets?')) {
          return {
            data: [
              {
                id: 'ast-live-1',
                assetTag: 'LAB-COMP-001',
                name: 'কম্পিউটার ওয়ার্কস্টেশন Core i7',
                locationDescription: 'Computer Lab-2',
                purchaseCostMinorUnits: '8500000',
                currentBookValueMinorUnits: '6800000',
                status: 'IN_USE',
              },
            ],
            total: 1,
          };
        }
        if (url.startsWith('/api/v1/assets/alerts/expiring')) {
          return { warrantyExpiring: [], insuranceExpiring: [] };
        }
        return [];
      });

      try {
        renderWithUser(<AssetsManagementPage />, adminUser);

        await waitFor(() => {
          expect(screen.getByText(/LAB-COMP-001/i)).toBeDefined();
          expect(screen.getByText(/কম্পিউটার ওয়ার্কস্টেশন/i)).toBeDefined();
          expect(screen.getAllByRole('button', { name: /QR দেখুন/i })[0]).toBeDefined();
        });

        fireEvent.click(screen.getAllByRole('button', { name: /QR দেখুন/i })[0]!);
        expect(screen.getByText(/অ্যাসেট ট্যাগ ও QR লেবেল/i)).toBeDefined();
      } finally {
        getSpy.mockRestore();
      }
    });

    it('loads real transfer history and posts asset transfer to live API', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/assets?')) {
          return {
            data: [
              {
                id: 'ast-live-1',
                assetTag: 'LAB-COMP-001',
                name: 'Workstation Core i7',
                purchaseCostMinorUnits: '8500000',
                currentBookValueMinorUnits: '6800000',
                status: 'IN_USE',
              },
            ],
            total: 1,
          };
        }
        if (url === '/api/v1/assets/ast-live-1/transfers') {
          return [
            {
              id: 'tr-1',
              assignedAt: '2026-12-01T10:00:00Z',
              fromLocationDescription: 'Store Room',
              toLocationDescription: 'Computer Lab-2',
              reason: 'Initial lab setup',
              authorizedByName: 'Principal',
            },
          ];
        }
        if (url.startsWith('/api/v1/assets/alerts/expiring')) {
          return { warrantyExpiring: [], insuranceExpiring: [] };
        }
        return [];
      });
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({});

      try {
        renderWithUser(<AssetsManagementPage />, adminUser);

        await waitFor(() => {
          expect(screen.getByText(/LAB-COMP-001/i)).toBeDefined();
        });

        fireEvent.click(screen.getByRole('button', { name: /হস্তান্তর ও কাস্টডি/i }));

        await waitFor(() => {
          expect(screen.getByText(/Initial lab setup/i)).toBeDefined();
          expect(screen.getByText(/Computer Lab-2/i)).toBeDefined();
        });

        const reasonInput = screen.getByPlaceholderText(/ব্যবহারিক পরীক্ষার জন্য/i);
        fireEvent.change(reasonInput, { target: { value: 'Moved to Physics Lab for demo' } });
        fireEvent.click(screen.getByRole('button', { name: /হস্তান্তর সংরক্ষণ করুন/i }));

        await waitFor(() => {
          expect(postSpy).toHaveBeenCalledWith(
            '/api/v1/assets/ast-live-1/transfer',
            expect.objectContaining({ reason: 'Moved to Physics Lab for demo' }),
          );
        });
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
    });

    it('renders maintenance work orders and approves pending room booking via live API', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url.startsWith('/api/v1/assets/maintenance/requests')) {
          return {
            data: [
              {
                id: 'mnt-1',
                assetId: 'ast-1',
                assetTag: 'PRJ-01',
                assetName: 'Epson Projector',
                requestNumber: 'MNT-2026-00001',
                title: 'Lamp replacement needed',
                description: 'Dim display',
                priority: 'HIGH',
                status: 'REQUESTED',
                costPartsMinorUnits: '0',
                costLaborMinorUnits: '0',
                totalCostMinorUnits: '0',
                createdAt: '2026-12-01T00:00:00Z',
              },
            ],
            total: 1,
          };
        }
        if (url.startsWith('/api/v1/assets/bookings/calendar')) {
          return [
            {
              id: 'bkg-1',
              roomId: 'rm-1',
              roomName: 'Main Auditorium',
              bookingReference: 'BKG-2026-00001',
              purpose: 'Annual Science Fair',
              startTime: '2026-12-20T10:00:00Z',
              endTime: '2026-12-20T13:00:00Z',
              status: 'PENDING',
            },
          ];
        }
        if (url.startsWith('/api/v1/assets/alerts/expiring')) {
          return { warrantyExpiring: [], insuranceExpiring: [] };
        }
        return [];
      });
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({});

      try {
        renderWithUser(<AssetsManagementPage />, adminUser);

        fireEvent.click(screen.getByRole('button', { name: /রক্ষণাবেক্ষণ ও সময়সূচি/i }));
        await waitFor(() => {
          expect(screen.getByText(/MNT-2026-00001/i)).toBeDefined();
          expect(screen.getByText(/Lamp replacement needed/i)).toBeDefined();
        });

        fireEvent.click(screen.getByRole('button', { name: /কক্ষ বুকিং/i }));
        await waitFor(() => {
          expect(screen.getByText(/Annual Science Fair/i)).toBeDefined();
        });

        fireEvent.click(screen.getByRole('button', { name: /^অনুমোদন$/i }));
        await waitFor(() => {
          expect(postSpy).toHaveBeenCalledWith('/api/v1/assets/bookings/bkg-1/review', {
            status: 'APPROVED',
          });
        });
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
    });
  });

  describe('4. Employee Self-Service Portal Scoped Privacy', () => {
    it('renders personal leave balances and payslips for teacher', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url === '/api/v1/hr/staff/me') {
          return {
            id: 'stf-teacher-1',
            teacherId: 'tch-01',
            employeeId: 'EMP-2001',
            name: 'সহকারী শিক্ষক',
            department: 'Science',
            designation: 'Assistant Teacher',
          };
        }
        if (url === '/api/v1/hr/leave/types') {
          return [
            {
              id: 'lt-cl',
              code: 'CL',
              name: 'Casual Leave',
              nameBn: 'নৈমিত্তিক ছুটি',
              daysPerYear: 14,
              isActive: true,
            },
          ];
        }
        if (url.startsWith('/api/v1/hr/staff/stf-teacher-1/leave/balances')) {
          return [
            {
              id: 'lb-1',
              leaveTypeId: 'lt-cl',
              leaveTypeCode: 'CL',
              leaveTypeName: 'নৈমিত্তিক ছুটি (Casual Leave)',
              allocatedDays: 14,
              usedDays: 4,
              pendingDays: 0,
              remainingDays: 10,
            },
          ];
        }
        if (url === '/api/v1/payroll/assignments/teacher/tch-01') {
          return {
            id: 'sal-1',
            teacherId: 'tch-01',
            effectiveFrom: '2026-01-01',
            baseSalaryMinorUnits: 3000000,
            isActive: true,
          };
        }
        return [];
      });

      try {
        renderWithUser(<EmployeeSelfServicePortalPage />, teacherUser);

        expect(screen.getByText(/এমপ্লয়ি সেলফ-সার্ভিস পোর্টাল/i)).toBeDefined();
        await waitFor(() => {
          expect(screen.getAllByText(/নৈমিত্তিক ছুটি/i)[0]).toBeDefined();
          expect(screen.getByText(/সহকারী শিক্ষক/i)).toBeDefined();
        });
      } finally {
        getSpy.mockRestore();
      }
    });
  });

  describe('5. Public Careers Page', () => {
    it('renders open job postings and application modal', () => {
      render(<PublicCareersPage />);

      expect(screen.getByText(/আমাদের সাথে আপনার শিক্ষকতা ও কর্মজীবন গড়ে তুলুন/i)).toBeDefined();
      expect(screen.getByText(/সহকারী শিক্ষক \(পদার্থবিজ্ঞান\)/i)).toBeDefined();
    });
  });

  describe('6. Payroll Management Screen & Workflow', () => {
    it('blocks unauthorized teacher from accessing payroll screen', () => {
      renderWithUser(<PayrollDashboardPage />, teacherUser);
      expect(screen.getByText(/পেরোল দেখার অনুমতি আপনার নেই/i)).toBeDefined();
    });

    it('renders active assignments with decoded salaries and REVIEW runs with Approve/Recalculate actions', async () => {
      const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url === '/api/v1/payroll/structures') {
          return [
            {
              id: 'str-1',
              name: 'Senior Scale',
              isActive: true,
              components: [{ name: 'Basic', type: 'BASIC', calculation: 'FIXED', value: 3000000 }],
            },
          ];
        }
        if (url === '/api/v1/payroll/assignments') {
          return [
            {
              id: 'asg-1',
              teacherId: 'tch-1',
              teacherNameBn: 'করিম উদ্দিন',
              teacherNameEn: 'Karim Uddin',
              designation: 'Senior Teacher',
              salaryStructureName: 'Senior Scale',
              baseSalaryMinorUnits: 3000000,
              paymentMethod: 'BANK_TRANSFER',
              effectiveFrom: '2026-01-01',
            },
          ];
        }
        if (url === '/api/v1/payroll/runs') {
          return [
            {
              id: 'run-rev-1',
              title: 'December 2026 Run',
              year: 2026,
              month: 12,
              status: 'REVIEW',
              totalGrossSalary: '3500000',
              totalDeductions: '100000',
              totalNetSalary: '3400000',
            },
          ];
        }
        return { data: [] };
      });
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({});

      try {
        renderWithUser(<PayrollDashboardPage />, adminUser);

        fireEvent.click(screen.getByRole('button', { name: /২\. স্টাফ বেতন নির্ধারণ/i }));
        await waitFor(() => {
          expect(screen.getByText(/Karim Uddin/i)).toBeDefined();
          expect(screen.getByText(/৳ 30,000\.00/)).toBeDefined();
        });

        fireEvent.click(screen.getByRole('button', { name: /৩\. মাসিক বেতন রান/i }));
        await waitFor(() => {
          expect(screen.getByText(/December 2026 Run/i)).toBeDefined();
          expect(screen.getByText(/৳ 34,000\.00/)).toBeDefined();
        });

        fireEvent.click(screen.getByRole('button', { name: /২\. অনুমোদন করুন/i }));
        await waitFor(() => {
          expect(postSpy).toHaveBeenCalledWith('/api/v1/payroll/runs/run-rev-1/approve', {});
        });
      } finally {
        getSpy.mockRestore();
        postSpy.mockRestore();
      }
    });
  });
});
