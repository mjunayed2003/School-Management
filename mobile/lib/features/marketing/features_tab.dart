import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/config/app_config.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/theme/brand_theme.dart';

class _RoleFeature {
  const _RoleFeature({
    required this.titleBn,
    required this.titleEn,
    required this.descBn,
    required this.descEn,
  });

  final String titleBn;
  final String titleEn;
  final String descBn;
  final String descEn;
}

class _RoleGroup {
  const _RoleGroup({
    required this.id,
    required this.code,
    required this.kickerBn,
    required this.kickerEn,
    required this.titleBn,
    required this.titleEn,
    required this.descBn,
    required this.descEn,
    required this.features,
  });

  final String id;
  final String code;
  final String kickerBn;
  final String kickerEn;
  final String titleBn;
  final String titleEn;
  final String descBn;
  final String descEn;
  final List<_RoleFeature> features;
}

const List<_RoleGroup> _roleGroups = [
  _RoleGroup(
    id: 'management',
    code: '01',
    kickerBn: 'প্রশাসন ও গভর্ন্যান্স',
    kickerEn: 'GOVERNANCE & ADMINISTRATION',
    titleBn: 'ম্যানেজমেন্ট ও অধ্যক্ষ',
    titleEn: 'Management & Principals',
    descBn:
        'প্রতিষ্ঠানের সার্বিক পরিচালনা, রিয়েল-টাইম উপস্থিতি ও আর্থিক বিশ্লেষণ এবং অপরিবর্তনীয় অডিট লগ।',
    descEn:
        'Institutional oversight, real-time attendance and financial visibility, and immutable audit trails.',
    features: [
      _RoleFeature(
        titleBn: 'রিয়েল-টাইম এক্সিকিউটিভ ড্যাশবোর্ড',
        titleEn: 'Real-Time Executive Dashboard',
        descBn:
            'এক নজরে শিক্ষার্থী-শিক্ষক দৈনিক উপস্থিতি, আজকের ফি আদায় ও মাসিক ব্যয়ের সার্বিক চিত্র।',
        descEn:
            'Live overview of daily student and staff attendance, fee collections, dues, and operating expenses.',
      ),
      _RoleFeature(
        titleBn: 'ডিজিটাল ভর্তি ও শিক্ষার্থী ডাটাবেজ',
        titleEn: 'Online Admissions & Student Records',
        descBn:
            'অনলাইন আবেদন গ্রহণ, যাচাই, লটারি বা মেধা তালিকা এবং জন্মনিবন্ধন/এনআইডি রেকর্ড সংরক্ষণ।',
        descEn:
            'Paperless admission cycles, applicant screening, merit lists, and encrypted identity records.',
      ),
      _RoleFeature(
        titleBn: 'কর্মচারী পেরোল ও ছুটি ব্যবস্থাপনা',
        titleEn: 'Staff Payroll & Leave Automation',
        descBn:
            'বায়োমেট্রিক হাজিরার ভিত্তিতে স্বয়ংক্রিয় বেতন শিট, প্রভিডেন্ট ফান্ড ও ছুটির হিসাব।',
        descEn:
            'Automated monthly payroll derived from biometric attendance, leave balances, and printable payslips.',
      ),
      _RoleFeature(
        titleBn: 'রোল-বেসড এক্সেস, ২এফএ ও অডিট ট্রেইল',
        titleEn: 'RBAC, Mandatory 2FA & Audit Trails',
        descBn:
            'ন্যূনতম প্রয়োজনীয় অনুমতি নীতি, অ্যাডমিনদের জন্য বাধ্যতামূলক ২এফএ এবং প্রতিটি পরিবর্তনের লগ।',
        descEn:
            'Deny-by-default permissions, mandatory two-factor authentication for admins, and append-only audit logs.',
      ),
    ],
  ),
  _RoleGroup(
    id: 'teachers',
    code: '02',
    kickerBn: 'শিক্ষা ও মূল্যায়ন',
    kickerEn: 'ACADEMICS & ASSESSMENT',
    titleBn: 'শিক্ষকমণ্ডলী ও একাডেমিক স্টাফ',
    titleEn: 'Teachers & Academic Staff',
    descBn:
        'দ্রুত পিরিয়ডভিত্তিক হাজিরা গ্রহণ, বোর্ডমানসম্মত ফলাফল মূল্যায়ন এবং কনফ্লিক্ট-মুক্ত ক্লাস রুটিন।',
    descEn:
        'Rapid period-wise attendance, standardized grading and marksheets, and conflict-free class scheduling.',
    features: [
      _RoleFeature(
        titleBn: 'দ্রুত পিরিয়ডভিত্তিক হাজিরা গ্রহণ',
        titleEn: 'Fast Period-Wise Attendance',
        descBn:
            'ক্লাসরুমে দাঁড়িয়ে ১ মিনিটের কম সময়ে মোবাইল বা ট্যাবলেট থেকে সেকশনভিত্তিক হাজিরা এন্ট্রি।',
        descEn:
            'Record section attendance in under 60 seconds from mobile or desktop with automated absence alerts.',
      ),
      _RoleFeature(
        titleBn: 'পরীক্ষা, ধারাবাহিক মূল্যায়ন ও গ্রেডিং',
        titleEn: 'Exams, Continuous Assessment & Grading',
        descBn:
            'NCTB, মাদরাসা ও BTEB নিয়ম অনুযায়ী নম্বর এন্ট্রি, জিপিএ হিসাব, মেধা তালিকা ও মার্কশিট।',
        descEn:
            'Configurable GPA scales, continuous assessment rubrics, tabulation sheets, and printable marksheets.',
      ),
      _RoleFeature(
        titleBn: 'ডায়নামিক ক্লাস রুটিন ও বদলি শিক্ষক',
        titleEn: 'Dynamic Timetable & Substitution',
        descBn:
            'কনফ্লিক্ট-মুক্ত ক্লাস রুটিন এবং কোনো শিক্ষক ছুটিতে থাকলে তাৎক্ষণিক বিকল্প শিক্ষক নির্ধারণ।',
        descEn:
            'Conflict-free period allocation with automated substitute assignment and notifications during staff leave.',
      ),
      _RoleFeature(
        titleBn: 'পাঠ পরিকল্পনা ও হোমওয়ার্ক ট্র্যাকিং',
        titleEn: 'Lesson Planning & Homework Tracking',
        descBn:
            'সিলেবাস অগ্রগতি, দৈনিক পাঠ পরিকল্পনা এবং শিক্ষার্থীদের জন্য নির্ধারিত হোমওয়ার্ক বিতরণ।',
        descEn:
            'Track syllabus completion, publish daily lesson plans, and distribute classroom assignments cleanly.',
      ),
    ],
  ),
  _RoleGroup(
    id: 'accountants',
    code: '03',
    kickerBn: 'অ্যাকাউন্টিং ও বিলিং',
    kickerEn: 'FINANCE & BILLING',
    titleBn: 'অ্যাকাউন্টস ও ফিন্যান্স',
    titleEn: 'Accountants & Cashiers',
    descBn:
        'বকেয়া ফি নিয়ন্ত্রণ, অনলাইন গেটওয়ে অটো-রিকনসিলিয়েশন এবং স্বচ্ছ ডাবল-এন্ট্রি সাধারণ খতিয়ান।',
    descEn:
        'Automated fee structures, online payment reconciliation, counter POS receipts, and double-entry ledgers.',
    features: [
      _RoleFeature(
        titleBn: 'বিকাশ ও নগদে অনলাইন ফি সংগ্রহ',
        titleEn: 'bKash & Nagad Online Fee Collection',
        descBn:
            'অভিভাবকরা ঘরে বসেই অনলাইন পেমেন্ট করতে পারবেন; পেমেন্ট যাচাই হয়ে স্বয়ংক্রিয় রসিদ তৈরি হয়।',
        descEn:
            'Direct MFS integration with signature-verified webhooks, idempotent settlement, and digital receipts.',
      ),
      _RoleFeature(
        titleBn: 'স্বয়ংক্রিয় জরিমানা, ছাড় ও বৃত্তি',
        titleEn: 'Automated Fines, Waivers & Scholarships',
        descBn:
            'নির্দিষ্ট তারিখ পার হলে স্বয়ংক্রিয় বিলম্ব ফি, ভাই-বোন ছাড় এবং মেধাবৃত্তি নির্ভুলভাবে প্রয়োগ।',
        descEn:
            'Configurable grace periods, late-fee rules, sibling concessions, and approved scholarship adjustments.',
      ),
      _RoleFeature(
        titleBn: 'কাউন্টার ক্যাশ ও থার্মাল পিওএস রসিদ',
        titleEn: 'Counter POS & Thermal Receipts',
        descBn:
            'শিক্ষার্থী আইডি বা বারকোড স্ক্যান করে মুহূর্তের মধ্যে বাংলা-ইংরেজি থার্মাল রসিদ প্রিন্ট।',
        descEn:
            'Fast student ID or barcode lookup at the counter with instant bilingual thermal receipt printing.',
      ),
      _RoleFeature(
        titleBn: 'ডাবল-এন্ট্রি জাবেদা ও আর্থিক প্রতিবেদন',
        titleEn: 'Double-Entry Ledger & Financial Reports',
        descBn:
            'চার্ট অব অ্যাকাউন্টস, দৈনিক আয়-ব্যয় ভাউচার, ট্রায়াল ব্যালেন্স এবং অডিট-প্রস্তুত ব্যালেন্স শিট।',
        descEn:
            'Structured chart of accounts, debit/credit vouchers, cashflow summaries, and audit-ready statements.',
      ),
    ],
  ),
  _RoleGroup(
    id: 'guardians',
    code: '04',
    kickerBn: 'অভিভাবক ও শিক্ষার্থী সেবা',
    kickerEn: 'FAMILY & STUDENT PORTAL',
    titleBn: 'অভিভাবক ও শিক্ষার্থী',
    titleEn: 'Parents & Students',
    descBn:
        'সন্তানের নিরাপত্তা, প্রবেশ-প্রস্থানের এসএমএস, ডিজিটাল ফলাফল এবং সহজ অনলাইন ফি পরিশোধ।',
    descEn:
        'Student safety, automated arrival alerts, verified report cards, and convenient online fee payment.',
    features: [
      _RoleFeature(
        titleBn: 'প্রতিষ্ঠানে প্রবেশ ও প্রস্থানের SMS এলার্ট',
        titleEn: 'Instant Arrival & Departure SMS',
        descBn:
            'শিক্ষার্থী গেটে পাঞ্চ করা মাত্রই অভিভাবকের নম্বরে স্বয়ংক্রিয় বাংলা এসএমএস পৌঁছে যায়।',
        descEn:
            'Automated Bangla SMS alerts dispatched to guardians as soon as attendance is scanned at the gate.',
      ),
      _RoleFeature(
        titleBn: 'অনলাইন ফলাফল ও মার্কশিট ডাউনলোড',
        titleEn: 'Online Result Portal & Marksheets',
        descBn:
            'ফলাফল প্রকাশের সাথে সাথেই বিষয়ভিত্তিক নম্বর, গ্রেড ও কিউআর-যাচাইযোগ্য পিডিএফ ডাউনলোড।',
        descEn:
            'Immediate access to subject-wise marks, class position, teacher remarks, and QR-verifiable PDFs.',
      ),
      _RoleFeature(
        titleBn: 'মোবাইল থেকে সরাসরি ফি পরিশোধ',
        titleEn: 'Direct Fee Payment via bKash & Nagad',
        descBn:
            'লাইনে দাঁড়ানো ছাড়াই যেকোনো স্থান থেকে বকেয়া টিউশন ও পরীক্ষার ফি পরিশোধ ও অফিসিয়াল রসিদ।',
        descEn:
            'Clear monthly tuition and examination dues remotely with instant downloadable official receipts.',
      ),
      _RoleFeature(
        titleBn: 'ডিজিটাল ছুটির আবেদন ও নোটিশ বোর্ড',
        titleEn: 'Digital Leave Requests & Notices',
        descBn:
            'অসুস্থতা বা জরুরি প্রয়োজনে পোর্টাল থেকে ছুটির আবেদন এবং প্রতিষ্ঠানের সব নোটিশ তাৎক্ষণিক দেখা।',
        descEn:
            'Submit leave notes directly to class teachers and receive official announcements in real time.',
      ),
    ],
  ),
];

/// Exact mobile mirror of web `/features` (`features/page.tsx`).
class FeaturesTab extends ConsumerStatefulWidget {
  const FeaturesTab({super.key, required this.onNavigateTab});

  final ValueChanged<int> onNavigateTab;

  @override
  ConsumerState<FeaturesTab> createState() => _FeaturesTabState();
}

class _FeaturesTabState extends ConsumerState<FeaturesTab> {
  String _activeRole = 'all';

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(localeProvider) == AppLanguage.bn;
    final filtered = _activeRole == 'all'
        ? _roleGroups
        : _roleGroups.where((r) => r.id == _activeRole).toList();

    final filterItems = [
      ('all', isBn ? 'সকল ভূমিকা' : 'All Roles'),
      ..._roleGroups.map((r) => (r.id, isBn ? r.titleBn : r.titleEn)),
    ];

    return ListView(
      physics: const ClampingScrollPhysics(),
      padding: EdgeInsets.zero,
      children: [
        // Editorial Page Header + Role Filter Underline Bar
        Container(
          color: BrandColors.surfaceWhite,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isBn
                          ? 'ভূমিকাভিত্তিক প্ল্যাটফর্ম ফিচার'
                          : 'PLATFORM CAPABILITIES BY ROLE',
                      style: const TextStyle(
                        color: BrandColors.primaryGreen,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 1.1,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      isBn
                          ? 'প্রতিষ্ঠানের প্রতিটি অংশীদারের জন্য সুনির্দিষ্ট ওয়ার্কফ্লো'
                          : 'Built for Every Role in Your Institution',
                      style: const TextStyle(
                        color: BrandColors.darkInk,
                        fontSize: 25,
                        fontWeight: FontWeight.w800,
                        height: 1.18,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      isBn
                          ? 'ম্যানেজমেন্ট, শিক্ষক, হিসাবরক্ষক ও অভিভাবক—প্রতিটি ভূমিকার জন্য আলাদা নির্ধারিত টুলস, কঠোর এক্সেস কন্ট্রোল এবং একই সমন্বিত ডাটাবেজ।'
                          : 'From governing bodies and teachers to finance officers and parents, every stakeholder gets a focused workspace backed by one unified system.',
                      style: const TextStyle(
                        color: BrandColors.textSecondary,
                        fontSize: 13.5,
                        height: 1.55,
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                height: 44,
                decoration: const BoxDecoration(
                  border: Border(
                    top: BorderSide(color: BrandColors.borderLight),
                    bottom: BorderSide(color: BrandColors.borderLight),
                  ),
                ),
                child: ListView.builder(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  itemCount: filterItems.length,
                  itemBuilder: (context, i) {
                    final item = filterItems[i];
                    final active = _activeRole == item.$1;
                    return InkWell(
                      onTap: () => setState(() => _activeRole = item.$1),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          border: Border(
                            bottom: BorderSide(
                              color: active
                                  ? BrandColors.primaryGreen
                                  : Colors.transparent,
                              width: 2,
                            ),
                          ),
                        ),
                        child: Text(
                          item.$2,
                          style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: active
                                ? FontWeight.w700
                                : FontWeight.w500,
                            color: active
                                ? BrandColors.darkInk
                                : BrandColors.textMuted,
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),

        // Role Sections (alternating #F9FAFB and #FFFFFF bands)
        ...filtered.asMap().entries.map((entry) {
          final idx = entry.key;
          final group = entry.value;
          final isGray = idx.isEven;
          return Container(
            decoration: BoxDecoration(
              color: isGray ? BrandColors.surfaceBand : BrandColors.surfaceWhite,
              border: const Border(
                bottom: BorderSide(color: BrandColors.borderLight),
              ),
            ),
            padding: const EdgeInsets.fromLTRB(20, 24, 20, 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      group.code,
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: BrandColors.textSubtle,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      isBn ? group.kickerBn : group.kickerEn,
                      style: const TextStyle(
                        color: BrandColors.primaryGreen,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.8,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  isBn ? group.titleBn : group.titleEn,
                  style: const TextStyle(
                    color: BrandColors.darkInk,
                    fontSize: 19,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  isBn ? group.descBn : group.descEn,
                  style: const TextStyle(
                    color: BrandColors.textSecondary,
                    fontSize: 13,
                    height: 1.5,
                  ),
                ),
                const SizedBox(height: 16),
                Container(
                  decoration: BoxDecoration(
                    color: BrandColors.surfaceWhite,
                    border: Border.all(color: BrandColors.borderLight),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Column(
                    children: [
                      for (var i = 0; i < group.features.length; i++) ...[
                        if (i > 0) const Divider(),
                        Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                isBn
                                    ? group.features[i].titleBn
                                    : group.features[i].titleEn,
                                style: const TextStyle(
                                  color: BrandColors.darkInk,
                                  fontSize: 14.5,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                isBn
                                    ? group.features[i].descBn
                                    : group.features[i].descEn,
                                style: const TextStyle(
                                  color: BrandColors.textSecondary,
                                  fontSize: 13,
                                  height: 1.5,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          );
        }),

        // Bottom CTA
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 84),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SizedBox(
                height: 44,
                child: FilledButton(
                  onPressed: () async {
                    await launchUrl(
                      Uri.parse('https://${AppConfig.platformDomain}/apply'),
                      mode: LaunchMode.externalApplication,
                    );
                  },
                  child: Text(
                    isBn
                        ? 'আপনার প্রতিষ্ঠানের জন্য চালু করুন →'
                        : 'Deploy for Your Campus →',
                  ),
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                height: 44,
                child: OutlinedButton(
                  onPressed: () => widget.onNavigateTab(4),
                  child: Text(isBn ? 'লাইভ ডেমো দেখুন' : 'Explore Live Demo'),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
