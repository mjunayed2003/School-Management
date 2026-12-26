import 'package:material_ui/material_ui.dart';
import '../auth/auth_state.dart';

/// Represents a live backend list/summary endpoint bound to a dashboard module tab.
class ModuleEndpointSpec {
  const ModuleEndpointSpec({
    required this.labelBn,
    required this.labelEn,
    required this.path,
    this.queryParams = const {},
  });

  final String labelBn;
  final String labelEn;
  final String path;
  final Map<String, dynamic> queryParams;
}

/// Mirrors `STAFF_NAV_ITEMS` + `groupedNav` order from
/// `frontend/src/app/(dashboard)/layout.tsx`.
class DashboardNavItem {
  const DashboardNavItem({
    required this.id,
    required this.route,
    required this.shortBn,
    required this.shortEn,
    required this.titleBn,
    required this.titleEn,
    required this.sectionEn,
    required this.sectionBn,
    required this.icon,
    required this.activeIcon,
    this.descBn = '',
    this.descEn = '',
    this.permission,
    this.anyPermissions = const [],
    this.requiredFeature,
    this.institutionTypes = const [],
    this.endpoints = const [],
    this.showUnreadBadge = false,
  });

  final String id;
  final String route;
  final String shortBn;
  final String shortEn;
  final String titleBn;
  final String titleEn;
  final String sectionEn;
  final String sectionBn;
  final IconData icon;
  final IconData activeIcon;
  final String descBn;
  final String descEn;
  final String? permission;
  final List<String> anyPermissions;
  final String? requiredFeature;
  final List<String> institutionTypes;
  final List<ModuleEndpointSpec> endpoints;
  final bool showUnreadBadge;
}

/// Complete catalog in the EXACT top-to-bottom visual serial of the web
/// dashboard sidebar (`http://demo.localhost:3000/dashboard` -> `groupedNav`):
/// 1. OVERVIEW -> 2. ACADEMICS -> 3. PEOPLE & HR -> 4. FINANCE ->
/// 5. CAMPUS OPS -> 6. CONTENT -> 7. SETTINGS (+ Profile & mobile QR Scan).
const List<DashboardNavItem> kDashboardCatalog = [
  // ===========================================================================
  // 1. OVERVIEW
  // ===========================================================================
  DashboardNavItem(
    id: 'dash',
    route: '/home',
    shortBn: 'ড্যাশবোর্ড',
    shortEn: 'Dashboard',
    titleBn: 'ড্যাশবোর্ড',
    titleEn: 'Dashboard',
    sectionEn: 'OVERVIEW',
    sectionBn: 'ওভারভিউ',
    icon: Icons.dashboard_outlined,
    activeIcon: Icons.dashboard_rounded,
  ),
  DashboardNavItem(
    id: 'notices',
    route: '/notices',
    shortBn: 'নোটিশ',
    shortEn: 'Notices',
    titleBn: 'নোটিশ বোর্ড',
    titleEn: 'Notice Board',
    sectionEn: 'OVERVIEW',
    sectionBn: 'ওভারভিউ',
    icon: Icons.campaign_outlined,
    activeIcon: Icons.campaign_rounded,
    permission: 'notice.read',
    showUnreadBadge: true,
  ),
  DashboardNavItem(
    id: 'events',
    route: '/dashboard/events',
    shortBn: 'ইভেন্ট',
    shortEn: 'Events',
    titleBn: 'ইভেন্ট ও ক্যালেন্ডার',
    titleEn: 'Events & Calendar',
    sectionEn: 'OVERVIEW',
    sectionBn: 'ওভারভিউ',
    icon: Icons.event_outlined,
    activeIcon: Icons.event_rounded,
    permission: 'event.read',
    descBn: 'একাডেমিক ক্যালেন্ডার, ছুটির তালিকা ও ক্যাম্পাস ইভেন্ট।',
    descEn: 'Academic calendar, holidays, and upcoming campus events.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'ইভেন্টসমূহ',
        labelEn: 'Events',
        path: '/events',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'reports',
    route: '/dashboard/reports',
    shortBn: 'রিপোর্ট',
    shortEn: 'Reports',
    titleBn: 'রিপোর্ট সেন্টার ও পরিসংখ্যান',
    titleEn: 'Report Center & Analytics',
    sectionEn: 'OVERVIEW',
    sectionBn: 'ওভারভিউ',
    icon: Icons.bar_chart_outlined,
    activeIcon: Icons.bar_chart_rounded,
    anyPermissions: [
      'report.view',
      'report.build',
      'report.export',
      'report.schedule',
      'report.sensitive',
    ],
    descBn: 'কাস্টম রিপোর্ট বিল্ডার, শিডিউল এক্সপোর্ট ও অ্যানালিটিক্স।',
    descEn: 'Custom report definitions, scheduled exports, and analytics.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'রিপোর্টসমূহ',
        labelEn: 'Reports',
        path: '/reporting/definitions',
      ),
    ],
  ),

  // ===========================================================================
  // 2. ACADEMICS
  // ===========================================================================
  DashboardNavItem(
    id: 'admissions',
    route: '/dashboard/admissions',
    shortBn: 'ভর্তি',
    shortEn: 'Admissions',
    titleBn: 'ভর্তি কার্যক্রম',
    titleEn: 'Admissions',
    sectionEn: 'ACADEMICS',
    sectionBn: 'একাডেমিক',
    icon: Icons.how_to_reg_outlined,
    activeIcon: Icons.how_to_reg_rounded,
    permission: 'admission.read',
    descBn: 'ভর্তি সেশন, অনলাইন আবেদন এবং মেধা তালিকা যাচাই।',
    descEn: 'Admission cycles, applicant review, and enrollment screening.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'ভর্তি সেশন',
        labelEn: 'Cycles',
        path: '/admissions/cycles',
      ),
      ModuleEndpointSpec(
        labelBn: 'আবেদনসমূহ',
        labelEn: 'Applications',
        path: '/admissions/applications',
        queryParams: {'limit': 25},
      ),
    ],
  ),
  DashboardNavItem(
    id: 'attendance-calendar',
    route: '/dashboard/attendance-calendar',
    shortBn: 'উপস্থিতি',
    shortEn: 'Attendance',
    titleBn: 'উপস্থিতি সেন্টার',
    titleEn: 'Attendance Center',
    sectionEn: 'ACADEMICS',
    sectionBn: 'একাডেমিক',
    icon: Icons.fact_check_outlined,
    activeIcon: Icons.fact_check_rounded,
  ),
  DashboardNavItem(
    id: 'my-attendance',
    route: '/dashboard/my-attendance',
    shortBn: 'আমার হাজিরা',
    shortEn: 'My Attend.',
    titleBn: 'আমার উপস্থিতি',
    titleEn: 'My Attendance',
    sectionEn: 'ACADEMICS',
    sectionBn: 'একাডেমিক',
    icon: Icons.badge_outlined,
    activeIcon: Icons.badge_rounded,
    descBn: 'আপনার দৈনিক স্টাফ হাজিরা, শিফট ও ছুটির রেকর্ড।',
    descEn: 'Your personal staff attendance history, shifts, and leave logs.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'আমার হাজিরা',
        labelEn: 'My Logs',
        path: '/attendance/staff/me',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'exams',
    route: '/dashboard/exams',
    shortBn: 'পরীক্ষা',
    shortEn: 'Exams',
    titleBn: 'পরীক্ষা ও ফলাফল',
    titleEn: 'Exams & Results',
    sectionEn: 'ACADEMICS',
    sectionBn: 'একাডেমিক',
    icon: Icons.assignment_outlined,
    activeIcon: Icons.assignment_rounded,
    permission: 'results.read',
  ),
  DashboardNavItem(
    id: 'promotion',
    route: '/dashboard/promotion',
    shortBn: 'প্রমোশন',
    shortEn: 'Promotion',
    titleBn: 'প্রমোশন উইজার্ড',
    titleEn: 'Promotion Wizard',
    sectionEn: 'ACADEMICS',
    sectionBn: 'একাডেমিক',
    icon: Icons.trending_up_rounded,
    activeIcon: Icons.trending_up_rounded,
    permission: 'promotion.run',
    descBn: 'শিক্ষাবর্ষ শেষে শিক্ষার্থীদের পরবর্তী শ্রেণিতে উত্তীর্ণকরণ।',
    descEn: 'Year-end student class promotion batches and roll re-assignment.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'ব্যাচ তালিকা',
        labelEn: 'Batches',
        path: '/promotion/batches',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'kg',
    route: '/dashboard/kg',
    shortBn: 'কেজি',
    shortEn: 'KG',
    titleBn: 'কেজি ও শিশু বিকাশ',
    titleEn: 'KG & Early Childhood',
    sectionEn: 'ACADEMICS',
    sectionBn: 'একাডেমিক',
    icon: Icons.child_care_outlined,
    activeIcon: Icons.child_care_rounded,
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
    descBn: 'ডেইলি ডায়েরি, মাইলস্টোন, গেট পিকআপ ও ক্লাস অ্যালবাম।',
    descEn: 'Daily diary, early-childhood milestones, and gate pickup passes.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'ডেইলি ডায়েরি',
        labelEn: 'Diary',
        path: '/kg/diary',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'madrasa',
    route: '/dashboard/madrasa',
    shortBn: 'মাদরাসা',
    shortEn: 'Madrasa',
    titleBn: 'মাদরাসা ও হিফজ',
    titleEn: 'Madrasa & Hifz',
    sectionEn: 'ACADEMICS',
    sectionBn: 'একাডেমিক',
    icon: Icons.auto_stories_outlined,
    activeIcon: Icons.auto_stories_rounded,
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
    descBn: 'হিফজ ছবক/দৌর ট্র্যাকিং, হোস্টেল সিট ও আউটপাস।',
    descEn: 'Hifz Sabaq/Dour tracker, residential hostel beds, and outpasses.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'হিফজ রেকর্ড',
        labelEn: 'Hifz Logs',
        path: '/madrasa/hifz',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'syllabus',
    route: '/dashboard/academics/syllabus',
    shortBn: 'সিলেবাস',
    shortEn: 'Syllabus',
    titleBn: 'সিলেবাস ও পাঠপরিকল্পনা',
    titleEn: 'Syllabus & Lesson Plans',
    sectionEn: 'ACADEMICS',
    sectionBn: 'একাডেমিক',
    icon: Icons.list_alt_outlined,
    activeIcon: Icons.list_alt_rounded,
    permission: 'academic.manage',
    descBn: 'বিষয়ভিত্তিক সিলেবাস অগ্রগতি এবং দৈনিক পাঠপরিকল্পনা।',
    descEn: 'Subject syllabus progress and daily lesson plans.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'সিলেবাস',
        labelEn: 'Syllabus',
        path: '/academic-structure/subjects',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'homework',
    route: '/dashboard/academics/homework',
    shortBn: 'হোমওয়ার্ক',
    shortEn: 'Homework',
    titleBn: 'হোমওয়ার্ক ও মূল্যায়ন',
    titleEn: 'Homework & Assignments',
    sectionEn: 'ACADEMICS',
    sectionBn: 'একাডেমিক',
    icon: Icons.edit_note_outlined,
    activeIcon: Icons.edit_note_rounded,
    permission: 'academic.manage',
    descBn: 'দৈনিক হোমওয়ার্ক প্রকাশ ও শিক্ষার্থীদের জমা যাচাই।',
    descEn: 'Daily homework assignments and student submission tracking.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'হোমওয়ার্ক',
        labelEn: 'Assignments',
        path: '/lms/assignments',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'courses',
    route: '/dashboard/courses',
    shortBn: 'কোর্স',
    shortEn: 'LMS',
    titleBn: 'এলএমএস ও কোর্স বিল্ডার',
    titleEn: 'LMS & Course Builder',
    sectionEn: 'ACADEMICS',
    sectionBn: 'একাডেমিক',
    icon: Icons.cast_for_education_outlined,
    activeIcon: Icons.cast_for_education_rounded,
    anyPermissions: ['lms.read', 'lms.manage', 'lms.teach'],
    descBn: 'ডিজিটাল লেসন, ভিডিও ক্লাস ও কোর্স কনটেন্ট।',
    descEn: 'Digital courses, lesson modules, and study materials.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'কোর্সসমূহ',
        labelEn: 'Courses',
        path: '/lms/courses',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'onlineexams',
    route: '/dashboard/online-exams/builder',
    shortBn: 'অনলাইন এক্সাম',
    shortEn: 'Online Exam',
    titleBn: 'অনলাইন পরীক্ষা ও প্রশ্নব্যাংক',
    titleEn: 'Online Exams & Question Bank',
    sectionEn: 'ACADEMICS',
    sectionBn: 'একাডেমিক',
    icon: Icons.quiz_outlined,
    activeIcon: Icons.quiz_rounded,
    anyPermissions: ['onlineexam.manage', 'question.manage', 'onlineexam.grade'],
    descBn: 'অনলাইন MCQ/লিখিত পরীক্ষা ও প্রশ্নব্যাংক ব্যবস্থাপনা।',
    descEn: 'Online exams, question banks, and automated grading.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'পরীক্ষাসমূহ',
        labelEn: 'Online Exams',
        path: '/online-exams',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'semester',
    route: '/dashboard/semester',
    shortBn: 'সেমিস্টার',
    shortEn: 'Semester',
    titleBn: 'সেমিস্টার ও কোর্স রেজিস্ট্রেশন',
    titleEn: 'Semester & Course Registration',
    sectionEn: 'ACADEMICS',
    sectionBn: 'একাডেমিক',
    icon: Icons.school_outlined,
    activeIcon: Icons.school_rounded,
    institutionTypes: ['COLLEGE', 'POLYTECHNIC'],
    requiredFeature: 'SEMESTER_SYSTEM',
    anyPermissions: [
      'program.manage',
      'course.manage',
      'registration.manage',
      'semester.results.publish',
      'transcript.issue',
    ],
    descBn: 'ক্রেডিট আওয়ার, সেমিস্টার রেজিস্ট্রেশন ও CGPA ট্রান্সক্রিপ্ট।',
    descEn: 'Credit-hour programs, course registration, and CGPA transcripts.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'প্রোগ্রামসমূহ',
        labelEn: 'Programs',
        path: '/semester-system/programs',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'timetable',
    route: '/dashboard/timetable',
    shortBn: 'রুটিন',
    shortEn: 'Timetable',
    titleBn: 'ক্লাস রুটিন ও সময়সূচি',
    titleEn: 'Class Routine & Timetable',
    sectionEn: 'ACADEMICS',
    sectionBn: 'একাডেমিক',
    icon: Icons.schedule_outlined,
    activeIcon: Icons.schedule_rounded,
    anyPermissions: ['timetable.manage', 'timetable.publish', 'substitute.assign'],
    descBn: 'সাপ্তাহিক ক্লাস রুটিন, পিরিয়ড ও বিকল্প শিক্ষক তালিকা।',
    descEn: 'Weekly class schedules, period slots, and teacher substitutions.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'রুটিন',
        labelEn: 'Schedules',
        path: '/timetable/entries',
      ),
    ],
  ),

  // ===========================================================================
  // 3. PEOPLE & HR
  // ===========================================================================
  DashboardNavItem(
    id: 'people',
    route: '/dashboard/people',
    shortBn: 'শিক্ষার্থী',
    shortEn: 'People',
    titleBn: 'শিক্ষার্থী ও শিক্ষক',
    titleEn: 'Students & Teachers',
    sectionEn: 'PEOPLE & HR',
    sectionBn: 'শিক্ষার্থী ও HR',
    icon: Icons.groups_outlined,
    activeIcon: Icons.groups_rounded,
    permission: 'student.read',
    descBn: 'সকল নিবন্ধিত শিক্ষার্থী, শিক্ষক ও অভিভাবকের তালিকা।',
    descEn: 'Directory of enrolled students, faculty members, and guardians.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'শিক্ষার্থী',
        labelEn: 'Students',
        path: '/students',
        queryParams: {'limit': 30},
      ),
      ModuleEndpointSpec(
        labelBn: 'শিক্ষক',
        labelEn: 'Teachers',
        path: '/teachers',
        queryParams: {'limit': 30},
      ),
    ],
  ),
  DashboardNavItem(
    id: 'hr',
    route: '/dashboard/hr',
    shortBn: 'HR',
    shortEn: 'HR',
    titleBn: 'মানবসম্পদ ও নিয়োগ (HR)',
    titleEn: 'HR & Recruitment',
    sectionEn: 'PEOPLE & HR',
    sectionBn: 'শিক্ষার্থী ও HR',
    icon: Icons.work_outline_rounded,
    activeIcon: Icons.work_rounded,
    anyPermissions: [
      'hr.staff.read',
      'hr.staff.manage',
      'hr.leave.approve',
      'hr.review.manage',
      'recruitment.manage',
    ],
    descBn: 'স্টাফ প্রোফাইল, ছুটি অনুমোদন এবং নিয়োগ কার্যক্রম।',
    descEn: 'Staff profiles, leave approvals, and recruitment pipelines.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'কর্মচারী',
        labelEn: 'Staff',
        path: '/hr/staff',
      ),
      ModuleEndpointSpec(
        labelBn: 'ছুটির আবেদন',
        labelEn: 'Leaves',
        path: '/hr/leaves',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'payroll',
    route: '/dashboard/payroll',
    shortBn: 'বেতন',
    shortEn: 'Payroll',
    titleBn: 'বেতন ও পেরোল (Payroll)',
    titleEn: 'Payroll & Salaries',
    sectionEn: 'PEOPLE & HR',
    sectionBn: 'শিক্ষার্থী ও HR',
    icon: Icons.payments_outlined,
    activeIcon: Icons.payments_rounded,
    anyPermissions: ['payroll.read', 'payroll.manage', 'payroll.run', 'hr.staff.manage'],
    descBn: 'মাসিক বেতন শিট, ভাতা ও পে-স্লিপ ব্যবস্থাপনা।',
    descEn: 'Monthly salary runs, allowances, and printable payslips.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'বেতন রান',
        labelEn: 'Payroll Runs',
        path: '/payroll/runs',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'evaluations',
    route: '/dashboard/evaluations',
    shortBn: 'মূল্যায়ন',
    shortEn: 'Evaluations',
    titleBn: 'শিক্ষক ও স্টাফ মূল্যায়ন',
    titleEn: 'Teacher & Staff Evaluations',
    sectionEn: 'PEOPLE & HR',
    sectionBn: 'শিক্ষার্থী ও HR',
    icon: Icons.rate_review_outlined,
    activeIcon: Icons.rate_review_rounded,
    permission: 'academic.manage',
    descBn: 'শিক্ষক ও কর্মচারীদের কর্মদক্ষতা মূল্যায়ন রিপোর্ট।',
    descEn: 'Faculty and staff performance evaluation reviews.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'রিভিউ',
        labelEn: 'Reviews',
        path: '/hr/reviews',
      ),
    ],
  ),

  // ===========================================================================
  // 4. FINANCE
  // ===========================================================================
  DashboardNavItem(
    id: 'fin',
    route: '/fees',
    shortBn: 'হিসাব ও ফি',
    shortEn: 'Finance',
    titleBn: 'হিসাব ও ফি',
    titleEn: 'Finance & Fees',
    sectionEn: 'FINANCE',
    sectionBn: 'আর্থিক ব্যবস্থাপনা',
    icon: Icons.account_balance_wallet_outlined,
    activeIcon: Icons.account_balance_wallet_rounded,
    permission: 'invoice.read',
  ),
  DashboardNavItem(
    id: 'accounting',
    route: '/dashboard/accounting',
    shortBn: 'খতিয়ান',
    shortEn: 'Accounting',
    titleBn: 'অ্যাকাউন্টিং ও সাধারণ খতিয়ান',
    titleEn: 'Accounting & Ledger',
    sectionEn: 'FINANCE',
    sectionBn: 'আর্থিক ব্যবস্থাপনা',
    icon: Icons.menu_book_outlined,
    activeIcon: Icons.menu_book_rounded,
    anyPermissions: [
      'accounting.coa.read',
      'accounting.voucher.create',
      'accounting.voucher.approve',
      'accounting.budget.manage',
      'accounting.report.read',
      'donation.manage',
      'scholarship.manage',
    ],
    descBn: 'চার্ট অব অ্যাকাউন্টস, ভাউচার, বাজেট ও ডাবল-এন্ট্রি লেজার।',
    descEn: 'Chart of accounts, vouchers, budgets, and double-entry ledgers.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'হিসাব তালিকা',
        labelEn: 'Accounts',
        path: '/accounting/accounts',
      ),
      ModuleEndpointSpec(
        labelBn: 'ভাউচার',
        labelEn: 'Vouchers',
        path: '/accounting/vouchers',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'billing',
    route: '/dashboard/billing',
    shortBn: 'বিলিং',
    shortEn: 'Billing',
    titleBn: 'সাবস্ক্রিপশন ও বিলিং',
    titleEn: 'Subscription & Billing',
    sectionEn: 'FINANCE',
    sectionBn: 'আর্থিক ব্যবস্থাপনা',
    icon: Icons.receipt_long_outlined,
    activeIcon: Icons.receipt_long_rounded,
    anyPermissions: ['billing.view', 'billing.pay', 'invoice.read'],
    descBn: 'প্ল্যাটফর্ম সাবস্ক্রিপশন প্ল্যান, ইনভয়েস ও আপগ্রেড।',
    descEn: 'Platform subscription plan, billing invoices, and upgrades.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'সাবস্ক্রিপশন',
        labelEn: 'Subscription',
        path: '/billing/subscription',
      ),
      ModuleEndpointSpec(
        labelBn: 'ইনভয়েস',
        labelEn: 'Invoices',
        path: '/billing/invoices',
      ),
    ],
  ),

  // ===========================================================================
  // 5. CAMPUS OPS
  // ===========================================================================
  DashboardNavItem(
    id: 'library',
    route: '/dashboard/library',
    shortBn: 'লাইব্রেরি',
    shortEn: 'Library',
    titleBn: 'লাইব্রেরি ও বই ব্যবস্থাপনা',
    titleEn: 'Library & Catalog',
    sectionEn: 'CAMPUS OPS',
    sectionBn: 'ক্যাম্পাস অপারেশন',
    icon: Icons.local_library_outlined,
    activeIcon: Icons.local_library_rounded,
    anyPermissions: ['library.read', 'library.manage', 'library.circulate'],
    descBn: 'বইয়ের ক্যাটালগ, ইস্যু ও রিটার্ন রেকর্ড।',
    descEn: 'Book catalog, borrowing circulation, and overdue returns.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'বইয়ের তালিকা',
        labelEn: 'Books',
        path: '/library/books',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'inventory',
    route: '/dashboard/inventory',
    shortBn: 'স্টোর',
    shortEn: 'Inventory',
    titleBn: 'ইনভেন্টরি ও স্টোর',
    titleEn: 'Inventory & Store',
    sectionEn: 'CAMPUS OPS',
    sectionBn: 'ক্যাম্পাস অপারেশন',
    icon: Icons.inventory_2_outlined,
    activeIcon: Icons.inventory_2_rounded,
    anyPermissions: ['inventory.read', 'inventory.manage'],
    descBn: 'স্টোর আইটেম, স্টক লেভেল এবং ক্রয় ব্যবস্থাপনা।',
    descEn: 'Store inventory items, stock balances, and procurement.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'স্টোর আইটেম',
        labelEn: 'Items',
        path: '/inventory/items',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'transport',
    route: '/dashboard/transport',
    shortBn: 'পরিবহন',
    shortEn: 'Transport',
    titleBn: 'পরিবহন ও জিপিএস ট্র্যাকিং',
    titleEn: 'Transport & GPS',
    sectionEn: 'CAMPUS OPS',
    sectionBn: 'ক্যাম্পাস অপারেশন',
    icon: Icons.directions_bus_outlined,
    activeIcon: Icons.directions_bus_rounded,
    anyPermissions: ['transport.read', 'transport.manage'],
    descBn: 'স্কুল বাস, রুট, ড্রাইভার ও লাইভ জিপিএস ট্র্যাকিং।',
    descEn: 'School fleet, routes, drivers, and live GPS tracking.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'রুটসমূহ',
        labelEn: 'Routes',
        path: '/transport/routes',
      ),
      ModuleEndpointSpec(
        labelBn: 'গাড়ি',
        labelEn: 'Vehicles',
        path: '/transport/vehicles',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'canteen',
    route: '/dashboard/canteen',
    shortBn: 'ক্যান্টিন',
    shortEn: 'Canteen',
    titleBn: 'ক্যান্টিন পিওএস ও ওয়ালেট',
    titleEn: 'Canteen POS & Wallets',
    sectionEn: 'CAMPUS OPS',
    sectionBn: 'ক্যাম্পাস অপারেশন',
    icon: Icons.restaurant_outlined,
    activeIcon: Icons.restaurant_rounded,
    anyPermissions: ['canteen.read', 'canteen.manage', 'canteen.pos'],
    descBn: 'ক্যান্টিন মেনু, ক্যাশলেস ওয়ালেট ও দৈনিক বিক্রয়।',
    descEn: 'Canteen menu items, student wallets, and POS transactions.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'মেনু',
        labelEn: 'Menu',
        path: '/canteen/items',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'devices',
    route: '/dashboard/devices',
    shortBn: 'ডিভাইস',
    shortEn: 'Devices',
    titleBn: 'বায়োমেট্রিক ও আরএফআইডি ডিভাইস',
    titleEn: 'Biometric & RFID Devices',
    sectionEn: 'CAMPUS OPS',
    sectionBn: 'ক্যাম্পাস অপারেশন',
    icon: Icons.fingerprint_rounded,
    activeIcon: Icons.fingerprint_rounded,
    anyPermissions: [
      'device.read',
      'device.manage',
      'device.events.review',
      'devices.read',
      'devices.manage',
    ],
    descBn: 'ZKTeco ও RFID হাজিরা ডিভাইসের স্ট্যাটাস ও পাঞ্চ লগ।',
    descEn: 'Biometric terminal connectivity, sync health, and punch logs.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'ডিভাইস তালিকা',
        labelEn: 'Devices',
        path: '/devices',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'assets',
    route: '/dashboard/assets',
    shortBn: 'সম্পদ',
    shortEn: 'Assets',
    titleBn: 'স্থাবর সম্পদ ও রুম বুকিং',
    titleEn: 'Assets & Room Booking',
    sectionEn: 'CAMPUS OPS',
    sectionBn: 'ক্যাম্পাস অপারেশন',
    icon: Icons.apartment_outlined,
    activeIcon: Icons.apartment_rounded,
    anyPermissions: [
      'asset.read',
      'asset.manage',
      'maintenance.request',
      'maintenance.manage',
      'booking.request',
      'booking.approve',
    ],
    descBn: 'স্থাবর সম্পদ রেজিস্টার, রক্ষণাবেক্ষণ ও অডিটোরিয়াম/রুম বুকিং।',
    descEn: 'Fixed asset register, maintenance tickets, and facility bookings.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'সম্পদ তালিকা',
        labelEn: 'Assets',
        path: '/assets',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'visitors',
    route: '/dashboard/visitors',
    shortBn: 'দর্শনার্থী',
    shortEn: 'Visitors',
    titleBn: 'গেট পাস ও দর্শনার্থী রেজিস্টার',
    titleEn: 'Gate Pass & Visitor Log',
    sectionEn: 'CAMPUS OPS',
    sectionBn: 'ক্যাম্পাস অপারেশন',
    icon: Icons.how_to_vote_outlined,
    activeIcon: Icons.how_to_vote_rounded,
    permission: 'visitor.log',
    descBn: 'ক্যাম্পাস গেটে দর্শনার্থীদের চেক-ইন/চেক-আউট ও গেট পাস।',
    descEn: 'Campus gate pass issuance and visitor check-in/out logs.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'দর্শনার্থী লগ',
        labelEn: 'Visitor Logs',
        path: '/visitors',
      ),
    ],
  ),

  // ===========================================================================
  // 6. CONTENT
  // ===========================================================================
  DashboardNavItem(
    id: 'cms',
    route: '/dashboard/cms',
    shortBn: 'সিএমএস',
    shortEn: 'CMS',
    titleBn: 'ওয়েবসাইট সিএমএস (CMS)',
    titleEn: 'Website CMS',
    sectionEn: 'CONTENT',
    sectionBn: 'কনটেন্ট',
    icon: Icons.web_outlined,
    activeIcon: Icons.web_rounded,
    anyPermissions: ['cms.read', 'cms.manage', 'branding.manage'],
    descBn: 'প্রতিষ্ঠানের পাবলিক ওয়েবসাইট, সংবাদ ও গ্যালারি ব্যবস্থাপনা।',
    descEn: 'Public campus website pages, news articles, and photo galleries.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'পেজসমূহ',
        labelEn: 'Pages',
        path: '/cms/pages',
      ),
      ModuleEndpointSpec(
        labelBn: 'সংবাদ',
        labelEn: 'News',
        path: '/cms/news',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'moderation',
    route: '/dashboard/moderation',
    shortBn: 'মডারেশন',
    shortEn: 'Moderation',
    titleBn: 'মেসেজ মডারেশন কিউ',
    titleEn: 'Message Moderation Queue',
    sectionEn: 'CONTENT',
    sectionBn: 'কনটেন্ট',
    icon: Icons.shield_outlined,
    activeIcon: Icons.shield_rounded,
    permission: 'messaging.moderate',
    descBn: 'অভিভাবক-শিক্ষক মেসেজ নিরাপত্তা ও মডারেশন পর্যালোচনা।',
    descEn: 'Moderation queue for safeguarding parent-teacher messaging.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'কিউ',
        labelEn: 'Queue',
        path: '/messaging/moderation',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'complaints',
    route: '/dashboard/complaints',
    shortBn: 'অভিযোগ',
    shortEn: 'Complaints',
    titleBn: 'অভিযোগ ও পরামর্শ ইনবক্স',
    titleEn: 'Complaints & Feedback Inbox',
    sectionEn: 'CONTENT',
    sectionBn: 'কনটেন্ট',
    icon: Icons.inbox_outlined,
    activeIcon: Icons.inbox_rounded,
    permission: 'complaint.manage',
    descBn: 'অভিভাবক ও শিক্ষার্থীদের অভিযোগ ও পরামর্শ সমাধান।',
    descEn: 'Guardian and student grievance inbox and resolution tracker.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'অভিযোগ',
        labelEn: 'Inbox',
        path: '/complaints',
      ),
    ],
  ),

  // ===========================================================================
  // 7. SETTINGS
  // ===========================================================================
  DashboardNavItem(
    id: 'setup',
    route: '/dashboard/setup',
    shortBn: 'সেটআপ',
    shortEn: 'Setup',
    titleBn: 'সেটআপ ও কারিকুলাম',
    titleEn: 'Setup & Curriculum',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.tune_outlined,
    activeIcon: Icons.tune_rounded,
    permission: 'academic.manage',
    descBn: 'শিক্ষাবর্ষ, শ্রেণি, শাখা এবং বিষয় কাঠামো কনফিগারেশন।',
    descEn: 'Academic years, levels, sections, and subject configurations.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'শিক্ষাবর্ষ',
        labelEn: 'Years',
        path: '/academic-structure/years',
      ),
      ModuleEndpointSpec(
        labelBn: 'শাখাসমূহ',
        labelEn: 'Sections',
        path: '/academic-structure/sections',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'certificates',
    route: '/dashboard/certificates',
    shortBn: 'সনদপত্র',
    shortEn: 'Certs',
    titleBn: 'সনদপত্র ও প্রত্যয়ন',
    titleEn: 'Certificates & Testimonials',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.workspace_premium_outlined,
    activeIcon: Icons.workspace_premium_rounded,
    permission: 'certificate.issue',
    descBn: 'টিসি, প্রশংসাপত্র ও কিউআর-ভেরিফায়েড সনদ ইস্যু।',
    descEn: 'Transfer certificates, testimonials, and QR-verified credentials.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'ইস্যুকৃত সনদ',
        labelEn: 'Issued',
        path: '/certificates',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'idcards',
    route: '/dashboard/id-cards',
    shortBn: 'আইডি কার্ড',
    shortEn: 'ID Cards',
    titleBn: 'আইডি কার্ড জেনারেটর',
    titleEn: 'ID Card Generator',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.contact_mail_outlined,
    activeIcon: Icons.contact_mail_rounded,
    permission: 'idcard.generate',
    descBn: 'শিক্ষার্থী ও শিক্ষকদের কিউআর আইডি কার্ড জেনারেশন।',
    descEn: 'Student and faculty QR-enabled digital ID cards.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'আইডি কার্ড',
        labelEn: 'Cards',
        path: '/id-cards',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'discipline',
    route: '/dashboard/welfare/discipline',
    shortBn: 'শৃঙ্খলা',
    shortEn: 'Discipline',
    titleBn: 'শৃঙ্খলা ও আচরণিক',
    titleEn: 'Discipline & Conduct',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.gavel_outlined,
    activeIcon: Icons.gavel_rounded,
    permission: 'discipline.read',
    descBn: 'শিক্ষার্থীদের আচরণিক রিপোর্ট ও শৃঙ্খলা রেকর্ড।',
    descEn: 'Student conduct logs and disciplinary records.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'রেকর্ডসমূহ',
        labelEn: 'Records',
        path: '/discipline',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'health',
    route: '/dashboard/welfare/health',
    shortBn: 'স্বাস্থ্য',
    shortEn: 'Health',
    titleBn: 'স্বাস্থ্য ও চিকিৎসা কার্ড',
    titleEn: 'Health & Medical Cards',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.medical_information_outlined,
    activeIcon: Icons.medical_information_rounded,
    permission: 'health.read',
    descBn: 'শিক্ষার্থীর অ্যালার্জি, টিকা ও জরুরি চিকিৎসা তথ্য (এনক্রিপ্টেড)।',
    descEn: 'Encrypted student medical, allergy, and immunization cards.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'স্বাস্থ্য কার্ড',
        labelEn: 'Health Records',
        path: '/health-records',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'counseling',
    route: '/dashboard/welfare/counseling',
    shortBn: 'কাউন্সেলিং',
    shortEn: 'Counseling',
    titleBn: 'কাউন্সেলিং নোটস',
    titleEn: 'Counseling Notes',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.psychology_outlined,
    activeIcon: Icons.psychology_rounded,
    permission: 'counseling.read',
    descBn: 'গোপনীয় শিক্ষার্থী কাউন্সেলিং ও মেন্টরিং সেশন।',
    descEn: 'Confidential student counseling and mentoring records.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'সেশনসমূহ',
        labelEn: 'Sessions',
        path: '/counseling',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'aigen',
    route: '/dashboard/ai',
    shortBn: 'এআই টুলস',
    shortEn: 'AI Tools',
    titleBn: 'এআই পাঠ ও প্রশ্ন জেনারেটর',
    titleEn: 'AI Lesson & Quiz Generator',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.auto_awesome_outlined,
    activeIcon: Icons.auto_awesome_rounded,
    anyPermissions: ['ai.use', 'ai.review', 'ai.admin'],
    descBn: 'এআই সহায়তায় লেসন প্ল্যান ও প্রশ্নপত্রের খসড়া তৈরি।',
    descEn: 'AI-assisted lesson plan and question paper draft generator.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'এআই খসড়া',
        labelEn: 'AI Drafts',
        path: '/ai/drafts',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'riskinsights',
    route: '/dashboard/insights/risk',
    shortBn: 'ঝুঁকি সূচক',
    shortEn: 'Risk',
    titleBn: 'শিক্ষার্থী অগ্রগতি ও ঝুঁকি সূচক',
    titleEn: 'Student Risk & Insights',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.insights_outlined,
    activeIcon: Icons.insights_rounded,
    permission: 'insights.read',
    descBn: 'অনুপস্থিতি ও ফলাফলের ভিত্তিতে ঝুঁকিপূর্ণ শিক্ষার্থী শনাক্তকরণ।',
    descEn: 'Early warning indicators for attendance and academic risk.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'ঝুঁকি তালিকা',
        labelEn: 'Risk Alerts',
        path: '/ai/risk-indicators',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'formfillup',
    route: '/dashboard/form-fillup',
    shortBn: 'ফরম ফিলাপ',
    shortEn: 'Form Fillup',
    titleBn: 'ফরম ফিলাপ ও বিষয় নির্বাচন',
    titleEn: 'Form Fill-up & Subjects',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.description_outlined,
    activeIcon: Icons.description_rounded,
    anyPermissions: ['formfillup.review', 'formfillup.export', 'admitcard.issue'],
    descBn: 'বোর্ড পরীক্ষার ফরম ফিলাপ, বকেয়া যাচাই ও প্রবেশপত্র।',
    descEn: 'Board exam form fill-up, fee clearance, and admit cards.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'ফরম ফিলাপ',
        labelEn: 'Cycles',
        path: '/form-fillup/cycles',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'branches',
    route: '/dashboard/branches',
    shortBn: 'শাখা',
    shortEn: 'Branches',
    titleBn: 'ক্যাম্পাস ও শাখা',
    titleEn: 'Campuses & Branches',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.account_tree_outlined,
    activeIcon: Icons.account_tree_rounded,
    anyPermissions: ['branch.manage', 'branch.view', 'branch.switch', 'org.dashboard.read'],
    descBn: 'একাধিক ক্যাম্পাস শাখা ও ব্রাঞ্চ অ্যানালিটিক্স।',
    descEn: 'Multi-branch campuses, transfers, and org-wide analytics.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'শাখাসমূহ',
        labelEn: 'Branches',
        path: '/branches',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'govreports',
    route: '/dashboard/gov-reports',
    shortBn: 'বোর্ড রিপোর্ট',
    shortEn: 'Gov Reports',
    titleBn: 'সরকারি ও বোর্ড রিপোর্ট',
    titleEn: 'Government & Board Reports',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.account_balance_outlined,
    activeIcon: Icons.account_balance_rounded,
    permission: 'gov.report.generate',
    descBn: 'BANBEIS, EMIS এবং শিক্ষা বোর্ডের স্ট্যাটিউটরি রিপোর্ট।',
    descEn: 'Statutory BANBEIS, EMIS, and Education Board report exports.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'সরকারি রিপোর্ট',
        labelEn: 'Gov Exports',
        path: '/gov-reports',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'support',
    route: '/dashboard/support',
    shortBn: 'সাপোর্ট',
    shortEn: 'Support',
    titleBn: 'সাপোর্ট টিকিট ও সাহায্য',
    titleEn: 'Support Tickets & Help',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.support_agent_outlined,
    activeIcon: Icons.support_agent_rounded,
    anyPermissions: ['support.read', 'support.create'],
    descBn: 'সাপোর্ট টিকিট তৈরি ও সমাধানের অবস্থা ট্র্যাক করুন।',
    descEn: 'Submit technical support tickets and track resolution status.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'টিকিটসমূহ',
        labelEn: 'Tickets',
        path: '/support/tickets',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'onboarding',
    route: '/dashboard/onboarding',
    shortBn: 'অনবোর্ডিং',
    shortEn: 'Onboarding',
    titleBn: 'অনবোর্ডিং উইজার্ড',
    titleEn: 'Onboarding Wizard',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.checklist_outlined,
    activeIcon: Icons.checklist_rounded,
    anyPermissions: ['onboarding.manage', 'academic.manage'],
    descBn: 'প্রতিষ্ঠান চালুর ধাপভিত্তিক চেকলিস্ট ও ডেটা ইমপোর্ট।',
    descEn: 'Step-by-step campus onboarding checklist and migration guide.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'চেকলিস্ট',
        labelEn: 'Checklist',
        path: '/onboarding/checklist',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'apikeys',
    route: '/dashboard/settings/api-keys',
    shortBn: 'API Keys',
    shortEn: 'API Keys',
    titleBn: 'ইন্টিগ্রেশন ও API Keys',
    titleEn: 'Integrations & API Keys',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.vpn_key_outlined,
    activeIcon: Icons.vpn_key_rounded,
    anyPermissions: ['apikey.manage', 'security.manage'],
    descBn: 'থার্ড-পার্টি সিস্টেম ইন্টিগ্রেশন ও স্কোপড API কী।',
    descEn: 'Scoped integration API keys and usage monitoring.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'API Keys',
        labelEn: 'API Keys',
        path: '/integrations/api-keys',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'webhooks',
    route: '/dashboard/settings/webhooks',
    shortBn: 'ওয়েবহুক',
    shortEn: 'Webhooks',
    titleBn: 'ওয়েবহুক নোটিফিকেশন',
    titleEn: 'Webhook Notifications',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.webhook_rounded,
    activeIcon: Icons.webhook_rounded,
    anyPermissions: ['webhook.manage', 'security.manage'],
    descBn: 'আউটগোয়িং ইভেন্ট ওয়েবহুক এন্ডপয়েন্ট ও ডেলিভারি লগ।',
    descEn: 'Outgoing signed webhook endpoints and delivery audit logs.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'ওয়েবহুক',
        labelEn: 'Endpoints',
        path: '/integrations/webhooks',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'notif',
    route: '/dashboard/notifications',
    shortBn: 'এসএমএস',
    shortEn: 'SMS',
    titleBn: 'নোটিফিকেশন ও এসএমএস',
    titleEn: 'Notifications & SMS',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.sms_outlined,
    activeIcon: Icons.sms_rounded,
    permission: 'notification.read',
    descBn: 'বাংলা SMS ওয়ালেট ব্যালেন্স, টপ-আপ ও ডেলিভারি লগ।',
    descEn: 'Bangla SMS wallet balance, top-up requests, and dispatch logs.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'এসএমএস লগ',
        labelEn: 'SMS Logs',
        path: '/notifications/logs',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'users',
    route: '/dashboard/users',
    shortBn: 'ব্যবহারকারী',
    shortEn: 'Users',
    titleBn: 'ব্যবহারকারী ও অডিট',
    titleEn: 'Users & Audit Logs',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.manage_accounts_outlined,
    activeIcon: Icons.manage_accounts_rounded,
    permission: 'security.manage',
    descBn: 'টেন্যান্ট ইউজার, রোল ও অপরিবর্তনীয় অডিট লগ।',
    descEn: 'Tenant users, custom roles, invitations, and audit logs.',
    endpoints: [
      ModuleEndpointSpec(
        labelBn: 'ইউজার',
        labelEn: 'Users',
        path: '/auth/admin/users',
      ),
      ModuleEndpointSpec(
        labelBn: 'রোলসমূহ',
        labelEn: 'Roles',
        path: '/auth/admin/roles',
      ),
    ],
  ),
  DashboardNavItem(
    id: 'sec',
    route: '/dashboard/settings/security',
    shortBn: 'নিরাপত্তা',
    shortEn: 'Security',
    titleBn: 'নিরাপত্তা সেটিংস',
    titleEn: 'Security Settings',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.security_outlined,
    activeIcon: Icons.security_rounded,
    descBn: 'পাসওয়ার্ড পরিবর্তন, টু-ফ্যাক্টর (2FA) ও অ্যাকাউন্ট নিরাপত্তা।',
    descEn: 'Password rotation, Two-Factor (2FA) status, and security controls.',
  ),
  DashboardNavItem(
    id: 'sessions',
    route: '/sessions',
    shortBn: 'সেশন',
    shortEn: 'Sessions',
    titleBn: 'সক্রিয় সেশনসমূহ',
    titleEn: 'Active Sessions',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.devices_outlined,
    activeIcon: Icons.devices_rounded,
  ),
  DashboardNavItem(
    id: 'profile',
    route: '/profile',
    shortBn: 'প্রোফাইল',
    shortEn: 'Profile',
    titleBn: 'আমার প্রোফাইল',
    titleEn: 'My Profile',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.person_outline_rounded,
    activeIcon: Icons.person_rounded,
  ),
  DashboardNavItem(
    id: 'qr-scan',
    route: '/qr-scan',
    shortBn: 'QR স্ক্যান',
    shortEn: 'QR Scan',
    titleBn: 'কিউআর হাজিরা স্ক্যান',
    titleEn: 'QR Attendance Scan',
    sectionEn: 'SETTINGS',
    sectionBn: 'সেটিংস ও সিস্টেম',
    icon: Icons.qr_code_scanner_outlined,
    activeIcon: Icons.qr_code_scanner_rounded,
    anyPermissions: ['attendance.mark', 'attendance.read'],
  ),
];

/// Guardian & Student portal navigation items (scrollable bottom bar).
const List<DashboardNavItem> kPortalNavCatalog = [
  DashboardNavItem(
    id: 'portal-home',
    route: '/home',
    shortBn: 'হোম',
    shortEn: 'Home',
    titleBn: 'হোম',
    titleEn: 'Home',
    sectionEn: 'PORTAL',
    sectionBn: 'পোর্টাল',
    icon: Icons.home_outlined,
    activeIcon: Icons.home_rounded,
  ),
  DashboardNavItem(
    id: 'portal-attendance',
    route: '/attendance',
    shortBn: 'উপস্থিতি',
    shortEn: 'Attendance',
    titleBn: 'উপস্থিতি',
    titleEn: 'Attendance',
    sectionEn: 'PORTAL',
    sectionBn: 'পোর্টাল',
    icon: Icons.calendar_month_outlined,
    activeIcon: Icons.calendar_month_rounded,
  ),
  DashboardNavItem(
    id: 'portal-fees',
    route: '/fees',
    shortBn: 'ফি ও রসিদ',
    shortEn: 'Fees',
    titleBn: 'ফি ও রসিদ',
    titleEn: 'Fees & Receipts',
    sectionEn: 'PORTAL',
    sectionBn: 'পোর্টাল',
    icon: Icons.account_balance_wallet_outlined,
    activeIcon: Icons.account_balance_wallet_rounded,
  ),
  DashboardNavItem(
    id: 'portal-results',
    route: '/results',
    shortBn: 'ফলাফল',
    shortEn: 'Results',
    titleBn: 'পরীক্ষার ফলাফল',
    titleEn: 'Exam Results',
    sectionEn: 'PORTAL',
    sectionBn: 'পোর্টাল',
    icon: Icons.assignment_outlined,
    activeIcon: Icons.assignment_rounded,
  ),
  DashboardNavItem(
    id: 'portal-notices',
    route: '/notices',
    shortBn: 'নোটিশ',
    shortEn: 'Notices',
    titleBn: 'নোটিশ বোর্ড',
    titleEn: 'Notices',
    sectionEn: 'PORTAL',
    sectionBn: 'পোর্টাল',
    icon: Icons.campaign_outlined,
    activeIcon: Icons.campaign_rounded,
    showUnreadBadge: true,
  ),
  DashboardNavItem(
    id: 'portal-sessions',
    route: '/sessions',
    shortBn: 'সেশন',
    shortEn: 'Sessions',
    titleBn: 'সক্রিয় সেশন',
    titleEn: 'Sessions',
    sectionEn: 'PORTAL',
    sectionBn: 'পোর্টাল',
    icon: Icons.devices_outlined,
    activeIcon: Icons.devices_rounded,
  ),
  DashboardNavItem(
    id: 'portal-profile',
    route: '/profile',
    shortBn: 'প্রোফাইল',
    shortEn: 'Profile',
    titleBn: 'প্রোফাইল',
    titleEn: 'Profile',
    sectionEn: 'PORTAL',
    sectionBn: 'পোর্টাল',
    icon: Icons.person_outline_rounded,
    activeIcon: Icons.person_rounded,
  ),
];

/// Deny-by-default navigation filter mirroring `frontend/src/app/(dashboard)/layout.tsx`.
List<DashboardNavItem> filterDashboardNavItems(
  AuthUser? user, {
  String? fallbackInstitutionType,
}) {
  if (user == null) return const [];
  if (!user.isTeacherOrStaff) return kPortalNavCatalog;

  final role = user.normalizedRole;
  final perms = user.permissions;
  final hasWildcard =
      role == 'SUPER_ADMIN' ||
      role == 'PRINCIPAL' ||
      role == 'ADMIN' ||
      role == 'HEADMASTER' ||
      role == 'OWNER' ||
      perms.contains('*');
  final instType = (user.institutionType ?? fallbackInstitutionType ?? '')
      .trim()
      .toUpperCase();

  return kDashboardCatalog.where((item) {
    // 1. Server-side feature flag gating
    if (item.requiredFeature != null && item.requiredFeature!.isNotEmpty) {
      if (!user.enabledFeatures.contains(item.requiredFeature!.toUpperCase())) {
        return false;
      }
    }

    // 2. Institution type gating
    if (item.institutionTypes.isNotEmpty) {
      if (instType.isEmpty || !item.institutionTypes.contains(instType)) {
        return false;
      }
    }

    if (hasWildcard) return true;

    // 3. Single permission check
    if (item.permission != null && !perms.contains(item.permission)) {
      return false;
    }

    // 4. Any-of permissions check
    if (item.anyPermissions.isNotEmpty &&
        !item.anyPermissions.any((p) => perms.contains(p))) {
      return false;
    }

    return true;
  }).toList();
}

DashboardNavItem? findDashboardItemByPath(String path) {
  for (final item in kDashboardCatalog) {
    if (item.route == path) return item;
  }
  return null;
}
