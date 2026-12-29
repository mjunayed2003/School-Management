'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { useBranding } from '@/lib/branding/branding-context';
import { filterNavItems } from '@/lib/auth/navigation';
import type { NavItem } from '@/lib/auth/types';
import { apiClient } from '@/lib/api-client';
import { BranchSwitcher } from '@/components/branches/branch-switcher';
import { NotificationBellDropdown } from '@/components/notifications/notification-bell-dropdown';
import { AlertTriangleIcon, XIcon } from '@/components/ui/icons';
import { BrandLogo } from '@/components/ui/brand-logo';
import { DashboardLanguageProvider, useDashboardI18n } from '@/lib/i18n/dashboard-i18n';
import { RealtimeNotificationsProvider } from '@/lib/notifications/realtime-notifications-context';

const STAFF_NAV_ITEMS: NavItem[] = [
  { id: 'dash', titleKey: 'ড্যাশবোর্ড', titleEn: 'Dashboard', href: '/dashboard' },
  {
    id: 'setup',
    titleKey: 'সেটআপ ও কারিকুলাম',
    titleEn: 'Setup & Curriculum',
    href: '/dashboard/setup',
    permission: 'academic.manage',
  },
  {
    id: 'people',
    titleKey: 'শিক্ষার্থী ও শিক্ষক',
    titleEn: 'Students & Teachers',
    href: '/dashboard/people',
    permission: 'student.read',
  },
  {
    id: 'admissions',
    titleKey: 'ভর্তি কার্যক্রম',
    titleEn: 'Admissions',
    href: '/dashboard/admissions',
    permission: 'admission.read',
  },
  {
    id: 'attendance-calendar',
    titleKey: 'উপস্থিতি সেন্টার',
    titleEn: 'Attendance Center',
    href: '/dashboard/attendance-calendar',
  },
  {
    id: 'my-attendance',
    titleKey: 'আমার উপস্থিতি',
    titleEn: 'My Attendance',
    href: '/dashboard/my-attendance',
  },
  {
    id: 'fin',
    titleKey: 'হিসাব ও ফি',
    titleEn: 'Finance & Fees',
    href: '/dashboard/finance',
    permission: 'invoice.read',
  },
  {
    id: 'accounting',
    titleKey: 'অ্যাকাউন্টিং ও সাধারণ খতিয়ান',
    titleEn: 'Accounting & Ledger',
    href: '/dashboard/accounting',
    anyPermissions: [
      'accounting.coa.read',
      'accounting.voucher.create',
      'accounting.voucher.approve',
      'accounting.budget.manage',
      'accounting.report.read',
      'donation.manage',
      'scholarship.manage',
    ],
  },
  {
    id: 'hr',
    titleKey: 'মানবসম্পদ ও নিয়োগ (HR)',
    titleEn: 'HR & Recruitment',
    href: '/dashboard/hr',
    anyPermissions: [
      'hr.staff.read',
      'hr.staff.manage',
      'hr.leave.approve',
      'hr.review.manage',
      'recruitment.manage',
    ],
  },
  {
    id: 'payroll',
    titleKey: 'বেতন ও পেরোল (Payroll)',
    titleEn: 'Payroll & Salaries',
    href: '/dashboard/payroll',
    anyPermissions: ['payroll.read', 'payroll.manage', 'payroll.run', 'hr.staff.manage'],
  },
  {
    id: 'library',
    titleKey: 'লাইব্রেরি ও বই ব্যবস্থাপনা',
    titleEn: 'Library & Catalog',
    href: '/dashboard/library',
    anyPermissions: ['library.read', 'library.manage', 'library.circulate'],
  },
  {
    id: 'inventory',
    titleKey: 'ইনভেন্টরি ও স্টোর',
    titleEn: 'Inventory & Store',
    href: '/dashboard/inventory',
    anyPermissions: ['inventory.read', 'inventory.manage'],
  },
  {
    id: 'transport',
    titleKey: 'পরিবহন ও জিপিএস ট্র্যাকিং',
    titleEn: 'Transport & GPS',
    href: '/dashboard/transport',
    anyPermissions: ['transport.read', 'transport.manage'],
  },
  {
    id: 'canteen',
    titleKey: 'ক্যান্টিন পিওএস ও ওয়ালেট',
    titleEn: 'Canteen POS & Wallets',
    href: '/dashboard/canteen',
    anyPermissions: ['canteen.read', 'canteen.manage', 'canteen.pos'],
  },
  {
    id: 'devices',
    titleKey: 'বায়োমেট্রিক ও আরএফআইডি ডিভাইস',
    titleEn: 'Biometric & RFID Devices',
    href: '/dashboard/devices',
    anyPermissions: [
      'device.read',
      'device.manage',
      'device.events.review',
      'devices.read',
      'devices.manage',
    ],
  },
  {
    id: 'cms',
    titleKey: 'ওয়েবসাইট সিএমএস (CMS)',
    titleEn: 'Website CMS',
    href: '/dashboard/cms',
    anyPermissions: ['cms.read', 'cms.manage', 'branding.manage'],
  },
  {
    id: 'assets',
    titleKey: 'স্থাবর সম্পদ ও রুম বুকিং',
    titleEn: 'Assets & Room Booking',
    href: '/dashboard/assets',
    anyPermissions: [
      'asset.read',
      'asset.manage',
      'maintenance.request',
      'maintenance.manage',
      'booking.request',
      'booking.approve',
    ],
  },
  {
    id: 'exams',
    titleKey: 'পরীক্ষা ও ফলাফল',
    titleEn: 'Exams & Results',
    href: '/dashboard/exams',
    permission: 'results.read',
  },
  {
    id: 'promotion',
    titleKey: 'প্রমোশন উইজার্ড',
    titleEn: 'Promotion Wizard',
    href: '/dashboard/promotion',
    permission: 'promotion.run',
  },
  {
    id: 'certificates',
    titleKey: 'সনদপত্র ও প্রত্যয়ন',
    titleEn: 'Certificates & Testimonials',
    href: '/dashboard/certificates',
    permission: 'certificate.issue',
  },
  {
    id: 'idcards',
    titleKey: 'আইডি কার্ড জেনারেটর',
    titleEn: 'ID Card Generator',
    href: '/dashboard/id-cards',
    permission: 'idcard.generate',
  },
  {
    id: 'discipline',
    titleKey: 'শৃঙ্খলা ও আচরণিক',
    titleEn: 'Discipline & Conduct',
    href: '/dashboard/welfare/discipline',
    permission: 'discipline.read',
  },
  {
    id: 'health',
    titleKey: 'স্বাস্থ্য ও চিকিৎসা কার্ড',
    titleEn: 'Health & Medical Cards',
    href: '/dashboard/welfare/health',
    permission: 'health.read',
  },
  {
    id: 'counseling',
    titleKey: 'কাউন্সেলিং নোটস',
    titleEn: 'Counseling Notes',
    href: '/dashboard/welfare/counseling',
    permission: 'counseling.read',
  },
  {
    id: 'kg',
    titleKey: 'কেজি ও শিশু বিকাশ',
    titleEn: 'KG & Early Childhood',
    href: '/dashboard/kg',
    institutionTypes: ['KG', 'SCHOOL'],
    requiredFeature: 'KG',
    anyPermissions: [
      'kg.diary.read',
      'kg.diary.write',
      'kg.assess',
      'kg.media.read',
      'kg.media.upload',
      'kg.pickup.verify',
      'kg.pickup.manage',
    ],
  },
  {
    id: 'madrasa',
    titleKey: 'মাদরাসা ও হিফজ',
    titleEn: 'Madrasa & Hifz',
    href: '/dashboard/madrasa',
    institutionTypes: ['MADRASA'],
    requiredFeature: 'MADRASA',
    anyPermissions: [
      'madrasa.hifz.read',
      'madrasa.hifz.write',
      'hostel.read',
      'hostel.manage',
      'hostel.visitor.log',
      'hostel.outpass.approve',
    ],
  },
  {
    id: 'syllabus',
    titleKey: 'সিলেবাস ও পাঠপরিকল্পনা',
    titleEn: 'Syllabus & Lesson Plans',
    href: '/dashboard/academics/syllabus',
    permission: 'academic.manage',
  },
  {
    id: 'homework',
    titleKey: 'হোমওয়ার্ক ও মূল্যায়ন',
    titleEn: 'Homework & Assignments',
    href: '/dashboard/academics/homework',
    permission: 'academic.manage',
  },
  {
    id: 'courses',
    titleKey: 'এলএমএস ও কোর্স বিল্ডার',
    titleEn: 'LMS & Course Builder',
    href: '/dashboard/courses',
    anyPermissions: ['lms.read', 'lms.manage', 'lms.teach'],
  },
  {
    id: 'onlineexams',
    titleKey: 'অনলাইন পরীক্ষা ও প্রশ্নব্যাংক',
    titleEn: 'Online Exams & Question Bank',
    href: '/dashboard/online-exams/builder',
    anyPermissions: ['onlineexam.manage', 'question.manage', 'onlineexam.grade'],
  },
  {
    id: 'aigen',
    titleKey: 'এআই পাঠ ও প্রশ্ন জেনারেটর',
    titleEn: 'AI Lesson & Quiz Generator',
    href: '/dashboard/ai',
    anyPermissions: ['ai.use', 'ai.review', 'ai.admin'],
  },
  {
    id: 'riskinsights',
    titleKey: 'শিক্ষার্থী অগ্রগতি ও ঝুঁকি সূচক',
    titleEn: 'Student Risk & Insights',
    href: '/dashboard/insights/risk',
    permission: 'insights.read',
  },
  {
    id: 'evaluations',
    titleKey: 'শিক্ষক ও স্টাফ মূল্যায়ন',
    titleEn: 'Teacher & Staff Evaluations',
    href: '/dashboard/evaluations',
    permission: 'academic.manage',
  },
  {
    id: 'notices',
    titleKey: 'নোটিশ বোর্ড',
    titleEn: 'Notice Board',
    href: '/dashboard/notices',
    permission: 'notice.read',
  },
  {
    id: 'events',
    titleKey: 'ইভেন্ট ও ক্যালেন্ডার',
    titleEn: 'Events & Calendar',
    href: '/dashboard/events',
    permission: 'event.read',
  },
  {
    id: 'moderation',
    titleKey: 'মেসেজ মডারেশন কিউ',
    titleEn: 'Message Moderation Queue',
    href: '/dashboard/moderation',
    permission: 'messaging.moderate',
  },
  {
    id: 'complaints',
    titleKey: 'অভিযোগ ও পরামর্শ ইনবক্স',
    titleEn: 'Complaints & Feedback Inbox',
    href: '/dashboard/complaints',
    permission: 'complaint.manage',
  },
  {
    id: 'visitors',
    titleKey: 'গেট পাস ও দর্শনার্থী রেজিস্টার',
    titleEn: 'Gate Pass & Visitor Log',
    href: '/dashboard/visitors',
    permission: 'visitor.log',
  },
  {
    id: 'semester',
    titleKey: 'সেমিস্টার ও কোর্স রেজিস্ট্রেশন',
    titleEn: 'Semester & Course Registration',
    href: '/dashboard/semester',
    institutionTypes: ['COLLEGE', 'POLYTECHNIC'],
    requiredFeature: 'SEMESTER_SYSTEM',
    anyPermissions: [
      'program.manage',
      'course.manage',
      'registration.manage',
      'semester.results.publish',
      'transcript.issue',
    ],
  },
  {
    id: 'formfillup',
    titleKey: 'ফরম ফিলাপ ও বিষয় নির্বাচন',
    titleEn: 'Form Fill-up & Subjects',
    href: '/dashboard/form-fillup',
    anyPermissions: ['formfillup.review', 'formfillup.export', 'admitcard.issue'],
  },
  {
    id: 'timetable',
    titleKey: 'ক্লাস রুটিন ও সময়সূচি',
    titleEn: 'Class Routine & Timetable',
    href: '/dashboard/timetable',
    anyPermissions: ['timetable.manage', 'timetable.publish', 'substitute.assign'],
  },
  {
    id: 'branches',
    titleKey: 'ক্যাম্পাস ও শাখা',
    titleEn: 'Campuses & Branches',
    href: '/dashboard/branches',
    anyPermissions: ['branch.manage', 'branch.view', 'branch.switch', 'org.dashboard.read'],
  },
  {
    id: 'reports',
    titleKey: 'রিপোর্ট সেন্টার ও পরিসংখ্যান',
    titleEn: 'Report Center & Analytics',
    href: '/dashboard/reports',
    anyPermissions: [
      'report.view',
      'report.build',
      'report.export',
      'report.schedule',
      'report.sensitive',
    ],
  },
  {
    id: 'govreports',
    titleKey: 'সরকারি ও বোর্ড রিপোর্ট',
    titleEn: 'Government & Board Reports',
    href: '/dashboard/gov-reports',
    permission: 'gov.report.generate',
  },
  {
    id: 'billing',
    titleKey: 'সাবস্ক্রিপশন ও বিলিং',
    titleEn: 'Subscription & Billing',
    href: '/dashboard/billing',
    anyPermissions: ['billing.view', 'billing.pay', 'invoice.read'],
  },
  {
    id: 'support',
    titleKey: 'সাপোর্ট টিকিট ও সাহায্য',
    titleEn: 'Support Tickets & Help',
    href: '/dashboard/support',
    anyPermissions: ['support.read', 'support.create'],
  },
  {
    id: 'onboarding',
    titleKey: 'অনবোর্ডিং উইজার্ড',
    titleEn: 'Onboarding Wizard',
    href: '/dashboard/onboarding',
    anyPermissions: ['onboarding.manage', 'academic.manage'],
  },
  {
    id: 'apikeys',
    titleKey: 'ইন্টিগ্রেশন ও API Keys',
    titleEn: 'Integrations & API Keys',
    href: '/dashboard/settings/api-keys',
    anyPermissions: ['apikey.manage', 'security.manage'],
  },
  {
    id: 'webhooks',
    titleKey: 'ওয়েবহুক নোটিফিকেশন',
    titleEn: 'Webhook Notifications',
    href: '/dashboard/settings/webhooks',
    anyPermissions: ['webhook.manage', 'security.manage'],
  },
  {
    id: 'notif',
    titleKey: 'নোটিফিকেশন ও এসএমএস',
    titleEn: 'Notifications & SMS',
    href: '/dashboard/notifications',
    permission: 'notification.read',
  },
  {
    id: 'users',
    titleKey: 'ব্যবহারকারী ও অডিট',
    titleEn: 'Users & Audit Logs',
    href: '/dashboard/users',
    permission: 'security.manage',
  },
  {
    id: 'sec',
    titleKey: 'নিরাপত্তা সেটিংস',
    titleEn: 'Security Settings',
    href: '/dashboard/settings/security',
  },
  {
    id: 'sessions',
    titleKey: 'সক্রিয় সেশনসমূহ',
    titleEn: 'Active Sessions',
    href: '/dashboard/settings/sessions',
  },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardLanguageProvider defaultLocale="en">
      <RealtimeNotificationsProvider>
        <DashboardShell>{children}</DashboardShell>
      </RealtimeNotificationsProvider>
    </DashboardLanguageProvider>
  );
}

function DashboardShell({ children }: { children: React.ReactNode }) {
  const rawPathname = usePathname();
  const pathname = rawPathname ?? '';
  const router = useRouter();
  const { user, setUser } = useAuth();
  const { branding } = useBranding();
  const { locale, toggleLocale, bi } = useDashboardI18n();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const allowedNav = filterNavItems(STAFF_NAV_ITEMS, user?.permissions || [], user?.role).filter(
    (item) => {
      // 1. Server-side subscription / feature flag gating (deny-by-default)
      if (item.requiredFeature) {
        const enabled = Array.isArray(user?.enabledFeatures)
          ? user.enabledFeatures.map((f) => f.toUpperCase())
          : [];
        if (!enabled.includes(item.requiredFeature.toUpperCase())) {
          return false;
        }
      }
      // 2. Institution type gating (deny-by-default)
      if (item.institutionTypes && item.institutionTypes.length > 0) {
        const instType = user?.institutionType?.toUpperCase();
        if (!instType || !item.institutionTypes.includes(instType)) {
          return false;
        }
      }
      return true;
    },
  );

  const handleLogout = async () => {
    try {
      await apiClient.post('/api/auth/logout', {}, { skipAuthRefresh: true }).catch(() => {});
    } finally {
      if (typeof window !== 'undefined') {
        document.cookie =
          'auth_role=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict';
        document.cookie =
          'platform_token=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict';
      }
      setUser(null);
      router.push('/login');
    }
  };

  const navSectionMap: Record<string, { en: string; bn: string }> = {
    dash: { en: 'OVERVIEW', bn: 'ওভারভিউ' },
    overview: { en: 'OVERVIEW', bn: 'ওভারভিউ' },
    reports: { en: 'OVERVIEW', bn: 'ওভারভিউ' },
    notices: { en: 'OVERVIEW', bn: 'ওভারভিউ' },
    events: { en: 'OVERVIEW', bn: 'ওভারভিউ' },
    admissions: { en: 'ACADEMICS', bn: 'একাডেমিক' },
    'attendance-calendar': { en: 'ACADEMICS', bn: 'একাডেমিক' },
    'my-attendance': { en: 'ACADEMICS', bn: 'একাডেমিক' },
    exams: { en: 'ACADEMICS', bn: 'একাডেমিক' },
    timetable: { en: 'ACADEMICS', bn: 'একাডেমিক' },
    syllabus: { en: 'ACADEMICS', bn: 'একাডেমিক' },
    homework: { en: 'ACADEMICS', bn: 'একাডেমিক' },
    courses: { en: 'ACADEMICS', bn: 'একাডেমিক' },
    onlineexams: { en: 'ACADEMICS', bn: 'একাডেমিক' },
    semester: { en: 'ACADEMICS', bn: 'একাডেমিক' },
    promotion: { en: 'ACADEMICS', bn: 'একাডেমিক' },
    kg: { en: 'ACADEMICS', bn: 'একাডেমিক' },
    madrasa: { en: 'ACADEMICS', bn: 'একাডেমিক' },
    people: { en: 'PEOPLE & HR', bn: 'শিক্ষার্থী ও HR' },
    hr: { en: 'PEOPLE & HR', bn: 'শিক্ষার্থী ও HR' },
    payroll: { en: 'PEOPLE & HR', bn: 'শিক্ষার্থী ও HR' },
    evaluations: { en: 'PEOPLE & HR', bn: 'শিক্ষার্থী ও HR' },
    fin: { en: 'FINANCE', bn: 'আর্থিক ব্যবস্থাপনা' },
    accounting: { en: 'FINANCE', bn: 'আর্থিক ব্যবস্থাপনা' },
    billing: { en: 'FINANCE', bn: 'আর্থিক ব্যবস্থাপনা' },
    library: { en: 'CAMPUS OPS', bn: 'ক্যাম্পাস অপারেশন' },
    inventory: { en: 'CAMPUS OPS', bn: 'ক্যাম্পাস অপারেশন' },
    assets: { en: 'CAMPUS OPS', bn: 'ক্যাম্পাস অপারেশন' },
    transport: { en: 'CAMPUS OPS', bn: 'ক্যাম্পাস অপারেশন' },
    canteen: { en: 'CAMPUS OPS', bn: 'ক্যাম্পাস অপারেশন' },
    devices: { en: 'CAMPUS OPS', bn: 'ক্যাম্পাস অপারেশন' },
    visitors: { en: 'CAMPUS OPS', bn: 'ক্যাম্পাস অপারেশন' },
    cms: { en: 'CONTENT', bn: 'কনটেন্ট' },
    complaints: { en: 'CONTENT', bn: 'কনটেন্ট' },
    moderation: { en: 'CONTENT', bn: 'কনটেন্ট' },
  };

  const sectionOrder = [
    'OVERVIEW',
    'ACADEMICS',
    'PEOPLE & HR',
    'FINANCE',
    'CAMPUS OPS',
    'CONTENT',
    'SETTINGS',
  ];

  const groupedNav = sectionOrder
    .map((secKey) => {
      const items = allowedNav.filter((item) => {
        const mapped = navSectionMap[item.id]?.en ?? 'SETTINGS';
        return mapped === secKey;
      });
      const labelBn =
        Object.values(navSectionMap).find((v) => v.en === secKey)?.bn ?? 'সেটিংস ও সিস্টেম';
      return { key: secKey, labelEn: secKey, labelBn, items };
    })
    .filter((group) => group.items.length > 0);

  const activeNavItem = allowedNav.find(
    (item) =>
      pathname === item.href ||
      (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`)),
  );

  const navContent = (
    <div className="flex flex-col h-full bg-white text-slate-700">
      {/* Brand Header */}
      <div className="h-16 flex items-center px-4 border-b border-slate-200/80 space-x-3 rtl:space-x-reverse">
        <BrandLogo
          src={branding.logoUrl}
          alt={
            locale === 'bn' ? branding.nameBn || branding.name : branding.nameEn || branding.name
          }
          fallbackText={branding.shortName.charAt(0) || 'S'}
          className="w-12 h-12"
          testId="dashboard-brand-logo"
        />
        <div className="overflow-hidden">
          <span className="font-bold text-sm block leading-tight text-slate-900 truncate">
            {locale === 'bn' ? branding.nameBn || branding.name : branding.nameEn || branding.name}
          </span>
          <span className="text-[11px] text-[#2E7D32] font-semibold block truncate">
            {bi('Education Management', 'শিক্ষা ব্যবস্থাপনা')}
          </span>
        </div>
      </div>

      {/* Grouped Navigation Links */}
      <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto">
        {groupedNav.map((group) => (
          <div key={group.key}>
            <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {bi(group.labelEn, group.labelBn)}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={(e) => {
                      setMobileMenuOpen(false);
                      if (pathname === item.href) {
                        e.preventDefault();
                      }
                    }}
                    className={`flex items-center px-3.5 py-2 rounded-none text-[13px] transition-all min-h-[40px] ${
                      isActive
                        ? 'bg-[#2E7D32] text-white font-semibold shadow-2xs'
                        : 'text-slate-700 font-medium hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
                    }`}
                  >
                    <span className="truncate">
                      {bi(item.titleEn || item.titleKey, item.titleKey)}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Info & Logout Footer */}
      <div className="p-3.5 border-t border-slate-200/80 flex items-center justify-between text-xs bg-slate-50/60">
        <Link
          href="/dashboard/profile"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-2.5 overflow-hidden mr-2 hover:opacity-85 transition-opacity"
        >
          <div className="w-8 h-8 rounded-full bg-[#2E7D32] text-white font-bold flex items-center justify-center text-xs shrink-0">
            {user?.name?.charAt(0) || user?.email?.charAt(0) || 'U'}
          </div>
          <div className="overflow-hidden">
            <p className="font-semibold text-slate-900 truncate max-w-[115px]">
              {user?.name || bi('Staff', 'স্টাফ')}
            </p>
            <p className="text-[10px] text-slate-500 font-mono truncate">
              {user?.role || 'TEACHER'}
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="text-rose-600 hover:text-rose-700 font-semibold px-2.5 py-1.5 rounded-none hover:bg-rose-50 transition-colors flex-shrink-0"
        >
          {bi('Logout', 'লগআউট')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F9FB]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 bg-white border-r border-slate-200/80 flex-col flex-shrink-0 sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex-1 flex flex-col max-w-xs w-full bg-white text-slate-900 shadow-xl z-10">
            <div className="absolute top-2 right-2 rtl:right-auto rtl:left-2 z-20">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 focus:outline-none min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label={bi('Close menu', 'মেনু বন্ধ করুন')}
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>
            {navContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        <header className="h-14 sm:h-16 bg-white border-b border-slate-200/80 px-2.5 sm:px-6 flex items-center justify-between gap-2 sticky top-0 z-30">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1">
            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
              aria-label={bi('Open menu', 'মেনু খুলুন')}
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <h1 className="text-sm sm:text-lg font-bold text-slate-900 truncate">
                {pathname === '/dashboard/profile'
                  ? bi('My Profile', 'আমার প্রোফাইল')
                  : activeNavItem && activeNavItem.href !== '/dashboard'
                    ? bi(activeNavItem.titleEn || activeNavItem.titleKey, activeNavItem.titleKey)
                    : locale === 'bn'
                      ? branding.nameBn || 'স্মার্ট এডুকেশন'
                      : branding.nameEn || 'Smart Education'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 text-xs text-slate-500 shrink-0">
            <BranchSwitcher />
            <span className="hidden lg:inline text-slate-400" suppressHydrationWarning>
              {locale === 'bn'
                ? `ঢাকা: ${new Date().toLocaleDateString('bn-BD', { timeZone: 'Asia/Dhaka' })}`
                : `Dhaka: ${new Date().toLocaleDateString('en-US', { timeZone: 'Asia/Dhaka' })}`}
            </span>
            <button
              type="button"
              onClick={toggleLocale}
              data-testid="dashboard-lang-toggle"
              aria-label={
                locale === 'en' ? 'Switch language to Bangla' : 'Switch language to English'
              }
              title={locale === 'en' ? 'বাংলায় দেখুন' : 'Switch to English'}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-[#EDF7EE] hover:border-emerald-200 text-slate-700 font-semibold text-[11px] sm:text-xs transition-colors cursor-pointer shrink-0"
            >
              <svg
                className="w-3.5 h-3.5 text-[#2E7D32] shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129"
                />
              </svg>
              <span>{locale === 'en' ? 'বাংলা' : 'EN'}</span>
              <span className="sr-only">{locale === 'en' ? 'বাংলা' : 'English'}</span>
            </button>
            <NotificationBellDropdown />
            <Link
              href="/dashboard/profile"
              data-testid="dashboard-profile-link"
              aria-label={bi('Open profile', 'প্রোফাইল দেখুন')}
              title={bi('My Profile', 'আমার প্রোফাইল')}
              className="flex items-center gap-2 p-0.5 sm:pl-1 sm:pr-2.5 sm:py-1 rounded-full border border-slate-200 bg-white hover:bg-[#EDF7EE] hover:border-emerald-300 transition-colors shrink-0"
            >
              <div className="w-7 h-7 rounded-full bg-[#2E7D32] text-white font-bold flex items-center justify-center text-xs shrink-0">
                {user?.name?.charAt(0) || user?.email?.charAt(0) || 'U'}
              </div>
              <span className="hidden sm:inline text-xs font-semibold text-slate-800 max-w-[110px] truncate">
                {user?.name || bi('Admin', 'অ্যাডমিন')}
              </span>
            </Link>
          </div>
        </header>

        {/* Suspended Tenant Persistent Banner */}
        {(user?.tenantStatus === 'SUSPENDED' || user?.subscriptionStatus === 'suspended') && (
          <div
            data-testid="suspended-tenant-banner"
            className="bg-rose-500/10 border-b border-rose-500/30 text-rose-900 px-3 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs sm:text-sm font-medium sticky top-14 sm:top-16 z-20 shadow-xs backdrop-blur-xs"
          >
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <AlertTriangleIcon className="w-5 h-5 text-rose-600 shrink-0" />
              <div className="min-w-0">
                <span className="font-bold">
                  {bi(
                    'Warning: Your institution subscription is currently suspended.',
                    'সতর্কতা: আপনার শিক্ষাপ্রতিষ্ঠানের সাবস্ক্রিপশন স্থগিত (Suspended) রয়েছে।',
                  )}
                </span>
                <span className="block sm:inline sm:ml-2 text-xs text-rose-800">
                  {bi(
                    'The account is currently in read-only mode. All data is safe. Please pay any due invoices immediately.',
                    'অ্যাকাউন্টটি বর্তমানে শুধুমাত্র পঠনযোগ্য (Read-only) মোডে রয়েছে। সকল ডাটা সুরক্ষিত আছে। অবিলম্বে বকেয়া বিল পরিশোধ করুন।',
                  )}
                </span>
              </div>
            </div>
            <Link
              href="/dashboard/billing"
              className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shrink-0 transition-colors shadow-xs self-start sm:self-auto"
            >
              {bi('Pay Invoice', 'বিল পরিশোধ করুন')}
            </Link>
          </div>
        )}

        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
