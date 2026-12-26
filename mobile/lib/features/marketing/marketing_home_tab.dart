import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/config/app_config.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/tenancy/tenant_state.dart';
import '../../core/theme/brand_theme.dart';

class _HomeTemplate {
  const _HomeTemplate({
    required this.keyId,
    required this.tabBn,
    required this.tabEn,
    required this.tagBn,
    required this.tagEn,
    required this.titleBn,
    required this.titleEn,
    required this.descBn,
    required this.descEn,
    required this.ctaBn,
    required this.ctaEn,
    required this.capsBn,
    required this.capsEn,
  });

  final String keyId;
  final String tabBn;
  final String tabEn;
  final String tagBn;
  final String tagEn;
  final String titleBn;
  final String titleEn;
  final String descBn;
  final String descEn;
  final String ctaBn;
  final String ctaEn;
  final List<String> capsBn;
  final List<String> capsEn;
}

const List<_HomeTemplate> _homeTemplates = [
  _HomeTemplate(
    keyId: 'school',
    tabBn: 'সাধারণ স্কুল',
    tabEn: 'General School',
    tagBn: 'NCTB (বাংলা ও ইংলিশ ভার্সন)',
    tagEn: 'NCTB (BANGLA & ENGLISH VERSION)',
    titleBn: 'সাধারণ স্কুল (School)',
    titleEn: 'General School',
    descBn:
        'এনসিটিবি কারিকুলাম, বাংলা ও ইংলিশ ভার্সন, মর্নিং/ডে শিফট, টার্মিনাল এক্সাম ও ডিজিটাল প্রোগ্রেস রিপোর্ট।',
    descEn:
        'NCTB curriculum (Bangla & English version), morning/day shifts, terminal exams, and digital progress reports.',
    ctaBn: 'সাধারণ স্কুল এর জন্য আবেদন করুন →',
    ctaEn: 'Apply for General School →',
    capsBn: [
      'শ্রেণি, শাখা, শিফট ও গ্রুপভিত্তিক শিক্ষার্থী ব্যবস্থাপনা',
      'জিপিএ-৫ স্কেল ও চতুর্থ বিষয়সহ স্বয়ংক্রিয় ফলাফল ও ট্যাবুলেশন',
      'দৈনিক উপস্থিতি, অভিভাবক SMS ও মাসিক টিউশন ফি কালেকশন',
      'সরকারি ও বোর্ড রিপোর্ট (BANBEIS / EMIS) এক্সপোর্ট সুবিধা',
    ],
    capsEn: [
      'Class, section, shift, and group-based student directory',
      'Automated GPA-5 grading with optional/4th subject rules',
      'Daily attendance, guardian SMS alerts, and tuition billing',
      'Board & statutory report exports (BANBEIS / EMIS ready)',
    ],
  ),
  _HomeTemplate(
    keyId: 'madrasa',
    tabBn: 'মাদরাসা',
    tabEn: 'Madrasa',
    tagBn: 'আলিয়া (মাদরাসা বোর্ড) ও কওমি কাঠামো',
    tagEn: 'ALIA (BMET) & QAUMI FRAMEWORKS',
    titleBn: 'মাদরাসা (Madrasa)',
    titleEn: 'Madrasa',
    descBn:
        'দাখিল ও আলিম বোর্ড, নূরানি ও হিফজ সবক/দৌর ট্র্যাকিং, কিতাব বিভাগ ও ছাত্রাবাস ব্যবস্থাপনা।',
    descEn:
        'Dakhil and Alim boards, Noorani and Hifz Sabaq/Dour tracking, Kitab division, and residential hostels.',
    ctaBn: 'মাদরাসা এর জন্য আবেদন করুন →',
    ctaEn: 'Apply for Madrasa →',
    capsBn: [
      'হিফজ ও নাজেরা সবক, পারা ও দৈনিক অগ্রগতি ট্র্যাকিং',
      'দাখিল, আলিম ও কওমি কিতাব বিভাগের পূর্ণাঙ্গ রেজাল্ট ও ট্যাবুলেশন',
      'আবাসিক হোস্টেল, সিট বরাদ্দ, মিল ম্যানেজমেন্ট ও আউটপাস অনুমোদন',
      'দান, যাকাত ও লিল্লাহ বোর্ডিং ফান্ডের আলাদা খতিয়ান ব্যবস্থাপনা',
    ],
    capsEn: [
      'Hifz & Nazera daily progress, para, and revision tracking',
      'Dakhil, Alim, and Qawmi Kitab grading and tabulation',
      'Residential hostel beds, meal plans, and guardian outpass approval',
      'Dedicated ledger tracking for donations, zakat, and lillah funds',
    ],
  ),
  _HomeTemplate(
    keyId: 'college',
    tabBn: 'কলেজ',
    tabEn: 'College',
    tagBn: 'উচ্চ মাধ্যমিক (HSC) ও স্নাতক/ডিগ্রি',
    tagEn: 'HIGHER SECONDARY (HSC) & DEGREE',
    titleBn: 'কলেজ (College)',
    titleEn: 'College',
    descBn:
        'একাদশ-দ্বাদশ ও ডিগ্রি, বিজ্ঞান/মানবিক/ব্যবসায় শিক্ষা গ্রুপ, বিষয়ভিত্তিক শিক্ষক লোড ও বোর্ড ফর্ম ফিলআপ।',
    descEn:
        'Higher secondary (HSC) & Degree levels, Science/Arts/Commerce streams, teacher workload allocations, and board form fillup.',
    ctaBn: 'কলেজ এর জন্য আবেদন করুন →',
    ctaEn: 'Apply for College →',
    capsBn: [
      'বিজ্ঞান, মানবিক ও ব্যবসায় শিক্ষা বিভাগ এবং বিষয় কম্বিনেশন',
      'থিউরি ও প্র্যাকটিক্যাল নম্বর আলাদাভাবে এন্ট্রি ও ফর্ম ফিলাপ যাচাই',
      'সেশন ফি, ল্যাব ফি ও অনলাইন পেমেন্ট গেটওয়ে সমন্বয়',
      'বোর্ড রেজিস্ট্রেশন তালিকা ও কিউআর-ভেরিফায়েড প্রশংসাপত্র',
    ],
    capsEn: [
      'Science, Humanities, and Business Studies subject combinations',
      'Separate theory/practical marks entry and form fill-up review',
      'Session fees, lab charges, and online payment reconciliation',
      'Board registration lists and QR-verified testimonials',
    ],
  ),
  _HomeTemplate(
    keyId: 'kg',
    tabBn: 'কিন্ডারগার্টেন',
    tabEn: 'Kindergarten',
    tagBn: 'প্লে, নার্সারি ও প্রাক-প্রাথমিক',
    tagEn: 'PLAYGROUP, NURSERY & PRE-PRIMARY',
    titleBn: 'কিন্ডারগার্টেন (KG)',
    titleEn: 'Kindergarten (KG)',
    descBn:
        'প্লে, নার্সারি ও কেজি শ্রেণির ডেইলি ডায়েরি, স্বাস্থ্য ও টিকা রেকর্ড, চাইল্ড পিকআপ গেটপাস ও আনন্দদায়ক গ্রেডিং।',
    descEn:
        'Play, nursery and KG daily diaries, immunization/health records, child pickup gate passes, and qualitative grading.',
    ctaBn: 'কিন্ডারগার্টেন এর জন্য আবেদন করুন →',
    ctaEn: 'Apply for Kindergarten →',
    capsBn: [
      'দৈনিক ডায়েরি, হোমওয়ার্ক ও আচরণিক মূল্যায়ন রিপোর্ট',
      'নিরাপদ চাইল্ড পিকআপ ভেরিফিকেশন ও অনুমোদিত অভিভাবক তালিকা',
      'ছোট শিক্ষার্থীদের জন্য সহজ ভিজ্যুয়াল প্রগ্রেস রিপোর্ট কার্ড',
      'অভিভাবকদের সাথে তাৎক্ষণিক নোটিশ ও ফটো গ্যালারি শেয়ারিং',
    ],
    capsEn: [
      'Daily diary updates, homework notes, and behavioral milestones',
      'Verified child pickup authorization and guardian safety cards',
      'Visual progress reports tailored for early childhood learners',
      'Instant parent notices and private classroom media sharing',
    ],
  ),
  _HomeTemplate(
    keyId: 'polytechnic',
    tabBn: 'পলিটেকনিক',
    tabEn: 'Polytechnic',
    tagBn: 'BTEB ডিপ্লোমা ও সেমিস্টার সিস্টেম',
    tagEn: 'BTEB DIPLOMA & SEMESTER SYSTEM',
    titleBn: 'পলিটেকনিক (Polytechnic)',
    titleEn: 'Polytechnic',
    descBn:
        'কারিগরি শিক্ষা বোর্ড (BTEB) কাঠামো, সেমিস্টার ও ক্রেডিট সিস্টেম, ল্যাব ওয়ার্ক ও ডিপ্লোমা রেজাল্ট ইঞ্জিন।',
    descEn:
        'BTEB diploma structure, semester and credit calculations, laboratory practicals, and automated semester GPA calculation.',
    ctaBn: 'পলিটেকনিক এর জন্য আবেদন করুন →',
    ctaEn: 'Apply for Polytechnic →',
    capsBn: [
      'ডিপার্টমেন্ট, প্রোগ্রাম, ক্রেডিট আওয়ার ও সেমিস্টার কোর্স রেজিস্ট্রেশন',
      'CGPA (৪.০০ স্কেল) হিসাব, রেফার্ড/রিটেক ট্র্যাকিং ও ট্রান্সক্রিপ্ট',
      'ল্যাব, ওয়ার্কশপ ইনভেন্টরি ও যন্ত্রপাতি ব্যবস্থাপনা',
      'সেমিস্টারভিত্তিক টিউশন ফি ও স্কলারশিপ/বৃত্তি হিসাব',
    ],
    capsEn: [
      'Department, program, credit-hour, and semester course registration',
      '4.00 CGPA calculation, referred/retake tracking, and transcripts',
      'Workshop, lab equipment inventory, and room booking',
      'Semester-based fee structures and stipend/scholarship tracking',
    ],
  ),
];

/// Lazy-rendered 60fps Home Tab mirroring `http://localhost:3000/`.
class MarketingHomeTab extends ConsumerStatefulWidget {
  const MarketingHomeTab({super.key, required this.onNavigateTab});

  final ValueChanged<int> onNavigateTab;

  @override
  ConsumerState<MarketingHomeTab> createState() => MarketingHomeTabState();
}

class MarketingHomeTabState extends ConsumerState<MarketingHomeTab> {
  final _formKey = GlobalKey<FormState>();
  final _slugController = TextEditingController();
  final _slugFocus = FocusNode();
  final _scrollController = ScrollController();
  final _portalCardKey = GlobalKey();
  int _selectedTemplate = 0;

  @override
  void dispose() {
    _slugController.dispose();
    _slugFocus.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void scrollToCampusPortal() {
    final ctx = _portalCardKey.currentContext;
    if (ctx != null) {
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 350),
        curve: Curves.easeOutCubic,
      );
    }
    Future.delayed(const Duration(milliseconds: 300), () {
      if (mounted) _slugFocus.requestFocus();
    });
  }

  Future<void> _submit([String? overrideSlug]) async {
    final slug = (overrideSlug ?? _slugController.text).trim().toLowerCase();
    if (overrideSlug == null && !(_formKey.currentState?.validate() ?? false)) {
      return;
    }
    final ok = await ref.read(tenantProvider.notifier).selectBySlug(slug);
    if (ok && mounted) {
      context.go('/login');
    }
  }

  Future<void> _openExternal(String url) async {
    final uri = Uri.tryParse(url);
    if (uri != null) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(localeProvider) == AppLanguage.bn;
    final tenantState = ref.watch(tenantProvider);
    final tpl = _homeTemplates[_selectedTemplate];

    return ListView(
      controller: _scrollController,
      physics: const ClampingScrollPhysics(),
      padding: EdgeInsets.zero,
      children: [
        // 1. HERO + CAMPUS WORKSPACE CARD (#FFFFFF)
        Container(
          color: BrandColors.surfaceWhite,
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn
                    ? 'মাল্টি-টেন্যান্ট এডুকেশন ম্যানেজমেন্ট প্ল্যাটফর্ম'
                    : 'MULTI-TENANT EDUCATION MANAGEMENT PLATFORM',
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
                    ? 'বাংলাদেশের শিক্ষাপ্রতিষ্ঠানের জন্য নির্ভরযোগ্য ও পূর্ণাঙ্গ ক্লাউড ব্যবস্থাপনা'
                    : 'Institutional Management Software Built for Bangladeshi Campuses',
                style: const TextStyle(
                  color: BrandColors.darkInk,
                  fontSize: 27,
                  fontWeight: FontWeight.w800,
                  height: 1.18,
                ),
              ),
              const SizedBox(height: 12),
              Text(
                isBn
                    ? 'কেজি, স্কুল, মাদরাসা, কলেজ ও পলিটেকনিক—প্রতিটি প্রতিষ্ঠানের নিজস্ব সাবডোমেইনে ভর্তি, দৈনিক হাজিরা, পরীক্ষা ও ফলাফল, ফি কালেকশন এবং অ্যাকাউন্টিং পরিচালনা করুন এক নিরাপদ সিস্টেমে।'
                    : 'Manage admissions, daily attendance, NCTB & BTEB examinations, MFS fee billing, and accounting from a dedicated, isolated cloud workspace for KG, schools, madrasas, colleges, and polytechnics.',
                style: const TextStyle(
                  color: BrandColors.textSecondary,
                  fontSize: 14,
                  height: 1.55,
                ),
              ),
              const SizedBox(height: 20),

              SizedBox(
                width: double.infinity,
                height: 46,
                child: FilledButton(
                  onPressed: () => _openExternal(
                    'https://${AppConfig.platformDomain}/apply',
                  ),
                  child: Text(
                    isBn
                        ? 'আপনার প্রতিষ্ঠানের জন্য চালু করুন  →'
                        : 'Deploy for Your Campus  →',
                  ),
                ),
              ),
              const SizedBox(height: 10),

              Row(
                children: [
                  Expanded(
                    child: SizedBox(
                      height: 44,
                      child: OutlinedButton(
                        onPressed: () => widget.onNavigateTab(4),
                        child: Text(isBn ? 'লাইভ ডেমো দেখুন' : 'View Live Demo'),
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  TextButton(
                    onPressed: () => widget.onNavigateTab(3),
                    style: TextButton.styleFrom(
                      foregroundColor: BrandColors.darkInk,
                      textStyle: const TextStyle(
                        fontFamily: 'NotoSansBengali',
                        fontWeight: FontWeight.w600,
                        fontSize: 13,
                      ),
                    ),
                    child: Text(isBn ? 'মূল্যতালিকা দেখুন →' : 'See Pricing →'),
                  ),
                ],
              ),
              const SizedBox(height: 20),

              Container(
                padding: const EdgeInsets.only(top: 14),
                decoration: const BoxDecoration(
                  border: Border(
                    top: BorderSide(color: BrandColors.borderLight),
                  ),
                ),
                child: Wrap(
                  spacing: 14,
                  runSpacing: 6,
                  children: [
                    _MetaTag(
                      label: isBn ? 'কারিকুলাম: ' : 'Curricula: ',
                      value: 'NCTB · Madrasa · BTEB',
                    ),
                    _MetaTag(
                      label: isBn ? 'পেমেন্ট: ' : 'Payments: ',
                      value: isBn
                          ? 'বিকাশ · নগদ · রকেট'
                          : 'bKash · Nagad · Rocket',
                    ),
                    _MetaTag(
                      label: isBn ? 'নিরাপত্তা: ' : 'Security: ',
                      value: 'PostgreSQL RLS + AES-256',
                      mono: true,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 22),

              // Registered Institution Portal Card (#F9FAFB)
              Container(
                key: _portalCardKey,
                decoration: BoxDecoration(
                  color: BrandColors.surfaceBand,
                  border: Border.all(color: BrandColors.borderLight),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Padding(
                      padding: const EdgeInsets.all(18),
                      child: Form(
                        key: _formKey,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              isBn
                                  ? 'নিবন্ধিত প্রতিষ্ঠান পোর্টাল'
                                  : 'REGISTERED INSTITUTION ACCESS',
                              style: const TextStyle(
                                color: BrandColors.textMuted,
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 0.9,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              isBn
                                  ? 'আপনার প্রতিষ্ঠানের পোর্টালে সরাসরি প্রবেশ করুন'
                                  : 'Sign in to your campus workspace',
                              style: const TextStyle(
                                color: BrandColors.darkInk,
                                fontSize: 16,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 12),
                            Text(
                              isBn
                                  ? 'প্রতিষ্ঠানের সাবডোমেইন'
                                  : 'Institution Subdomain',
                              style: const TextStyle(
                                color: BrandColors.textBody,
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 6),
                            TextFormField(
                              controller: _slugController,
                              focusNode: _slugFocus,
                              autocorrect: false,
                              textInputAction: TextInputAction.done,
                              onFieldSubmitted: (_) => _submit(),
                              style: const TextStyle(
                                fontFamily: 'monospace',
                                fontSize: 13,
                                color: BrandColors.darkInk,
                              ),
                              decoration: InputDecoration(
                                isDense: true,
                                contentPadding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 13,
                                ),
                                hintText: isBn
                                    ? 'যেমন: ideal-school'
                                    : 'e.g. ideal-school',
                                hintStyle: const TextStyle(
                                  color: BrandColors.textSubtle,
                                  fontSize: 13,
                                ),
                                suffixIcon: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                  ),
                                  decoration: const BoxDecoration(
                                    color: BrandColors.pageSlate,
                                    border: Border(
                                      left: BorderSide(
                                        color: BrandColors.borderLight,
                                      ),
                                    ),
                                  ),
                                  alignment: Alignment.center,
                                  child: Text(
                                    '.${AppConfig.tenantBaseDomain}',
                                    style: const TextStyle(
                                      fontFamily: 'monospace',
                                      fontSize: 12,
                                      color: BrandColors.textMuted,
                                    ),
                                  ),
                                ),
                                suffixIconConstraints: const BoxConstraints(
                                  minHeight: 44,
                                  maxWidth: 136,
                                ),
                              ),
                              validator: (val) {
                                final cleaned = (val ?? '')
                                    .trim()
                                    .toLowerCase();
                                if (!validTenantSlugRegex.hasMatch(cleaned)) {
                                  return isBn
                                      ? 'সঠিক সাবডোমেইন দিন (শুধু ছোট হাতের অক্ষর, সংখ্যা ও হাইফেন)'
                                      : 'Enter a valid subdomain (lowercase letters, numbers, hyphens)';
                                }
                                return null;
                              },
                            ),
                            if (tenantState.error != null) ...[
                              const SizedBox(height: 10),
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  color: Colors.red.shade50,
                                  border: Border.all(
                                    color: Colors.red.shade200,
                                  ),
                                  borderRadius: BorderRadius.circular(4),
                                ),
                                child: Text(
                                  tenantState.error!,
                                  style: TextStyle(
                                    color: Colors.red.shade800,
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                            ],
                            const SizedBox(height: 12),
                            SizedBox(
                              width: double.infinity,
                              height: 44,
                              child: FilledButton(
                                onPressed: tenantState.isLoading
                                    ? null
                                    : () => _submit(),
                                style: FilledButton.styleFrom(
                                  backgroundColor: BrandColors.darkSlate,
                                  foregroundColor: Colors.white,
                                ),
                                child: tenantState.isLoading
                                    ? const SizedBox(
                                        width: 18,
                                        height: 18,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          color: Colors.white,
                                        ),
                                      )
                                    : Text(
                                        isBn
                                            ? 'পোর্টালে প্রবেশ করুন  →'
                                            : 'Continue to Campus Login  →',
                                      ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const Divider(),
                    Padding(
                      padding: const EdgeInsets.all(18),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            isBn
                                ? 'প্ল্যাটফর্ম স্পেসিফিকেশন'
                                : 'PLATFORM SPECIFICATIONS',
                            style: const TextStyle(
                              color: BrandColors.textMuted,
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.9,
                            ),
                          ),
                          const SizedBox(height: 10),
                          _SpecLine(
                            label: isBn ? 'ডেটা আইসোলেশন' : 'Data Isolation',
                            value: 'PostgreSQL RLS + AES-256',
                            mono: true,
                          ),
                          _SpecLine(
                            label: isBn ? 'ভাষা ও সময়' : 'Locale & Time',
                            value: isBn
                                ? 'বাংলা · English (BST)'
                                : 'Bangla · English (BST)',
                          ),
                          _SpecLine(
                            label: isBn
                                ? 'অ্যাকাউন্টিং ও বিলিং'
                                : 'Billing & MFS',
                            value: isBn
                                ? 'বিকাশ · নগদ · রকেট'
                                : 'bKash · Nagad · Rocket',
                          ),
                          _SpecLine(
                            label: isBn ? 'ফ্রি ট্রায়াল' : 'Onboarding',
                            value: isBn
                                ? '১৪ দিনের ফ্রি ট্রায়াল'
                                : '14-Day Guided Trial',
                            highlightGreen: true,
                            isLast: true,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),

        // 2. 4-PILLAR VALUE STRIP (#F9FAFB)
        Container(
          decoration: const BoxDecoration(
            color: BrandColors.surfaceBand,
            border: Border.symmetric(
              horizontal: BorderSide(color: BrandColors.borderLight),
            ),
          ),
          child: Column(
            children: [
              _PillarRow(
                overline: isBn ? 'আইসোলেশন' : 'ISOLATION',
                title: isBn
                    ? 'প্রতিষ্ঠানের নিজস্ব সাবডোমেইন'
                    : 'Dedicated Campus Subdomain',
                body: isBn
                    ? 'প্রতিটি প্রতিষ্ঠান পায় আলাদা ওয়েব ঠিকানা (school.softdhara.com), নিজস্ব লোগো ও পাবলিক ওয়েবসাইট।'
                    : 'Each institution operates on its own verified address (school.softdhara.com) with custom branding and public portal.',
              ),
              const Divider(),
              _PillarRow(
                overline: isBn ? 'নিরাপত্তা' : 'SECURITY',
                title: isBn
                    ? 'ডাটাবেজ লেভেল RLS সুরক্ষা'
                    : 'Enforced Row-Level Security',
                body: isBn
                    ? 'PostgreSQL RLS এবং AES-256 এনক্রিপশন নিশ্চিত করে যে এক প্রতিষ্ঠানের ডেটা অন্য কেউ কখনো দেখতে পারবে না।'
                    : 'PostgreSQL RLS policies and AES-256 field encryption guarantee strict segregation of minor student records.',
              ),
              const Divider(),
              _PillarRow(
                overline: isBn ? 'অটোমেশন' : 'PROVISIONING',
                title: isBn
                    ? 'দ্রুত ক্লাউড অনবোর্ডিং'
                    : 'Turnkey Cloud Provisioning',
                body: isBn
                    ? 'কোনো লোকাল সার্ভার ছাড়াই আবেদন অনুমোদনের সাথে সাথে ডাটাবেজ, ব্রাঞ্চ ও অ্যাডমিন অ্যাকাউন্ট প্রস্তুত হয়ে যায়।'
                    : 'Zero on-premise hardware. Workspaces, roles, academic structures, and branches initialize automatically upon approval.',
              ),
              const Divider(),
              _PillarRow(
                overline: isBn ? 'স্থানীয়করণ' : 'LOCALIZATION',
                title: isBn
                    ? 'বাংলাদেশের শিক্ষাক্রম উপযোগী'
                    : 'Built for Bangladesh Standards',
                body: isBn
                    ? 'NCTB জিপিএ-৫, কওমি ও আলিয়া মাদরাসা, BTEB সেমিস্টার এবং বিকাশ-নগদ-রকেট ফি কালেকশন বিল্ট-ইন।'
                    : 'Native support for NCTB GPA-5 grading, Alia & Qaumi Madrasa structures, BTEB semesters, Bangla SMS, and local MFS.',
              ),
            ],
          ),
        ),

        // 3. CORE MODULES 01-06 (#FFFFFF)
        Container(
          color: BrandColors.surfaceWhite,
          padding: const EdgeInsets.fromLTRB(20, 28, 20, 28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn ? 'সমন্বিত মডিউল' : 'CORE MODULES',
                style: const TextStyle(
                  color: BrandColors.primaryGreen,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 1.1,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                isBn
                    ? 'প্রতিষ্ঠানের প্রতিটি বিভাগের জন্য নির্ধারিত ওয়ার্কফ্লো'
                    : 'Purpose-built workflows for every campus department',
                style: const TextStyle(
                  color: BrandColors.darkInk,
                  fontSize: 21,
                  fontWeight: FontWeight.w800,
                  height: 1.25,
                ),
              ),
              const SizedBox(height: 6),
              TextButton(
                style: TextButton.styleFrom(
                  padding: EdgeInsets.zero,
                  foregroundColor: BrandColors.primaryGreen,
                ),
                onPressed: () => widget.onNavigateTab(1),
                child: Text(
                  isBn
                      ? 'সব মডিউলের বিস্তারিত দেখুন →'
                      : 'Explore full module breakdown →',
                ),
              ),
              const SizedBox(height: 12),
              Container(
                decoration: BoxDecoration(
                  border: Border.all(color: BrandColors.borderLight),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Column(
                  children: [
                    _ModuleRow(
                      index: '01',
                      title: isBn
                          ? 'ভর্তি ও শিক্ষার্থী ব্যবস্থাপনা'
                          : 'Admissions & Student Records',
                      desc: isBn
                          ? 'অনলাইন ভর্তি আবেদন, অটো রোল বরাদ্দ, ডিজিটাল আইডি কার্ড, প্রমোশন ও পূর্ণাঙ্গ শিক্ষার্থী প্রোফাইল।'
                          : 'Online admissions, automated roll assignment, digital ID cards, class promotion, and complete student dossiers.',
                    ),
                    const Divider(),
                    _ModuleRow(
                      index: '02',
                      title: isBn
                          ? 'বায়োমেট্রিক ও ডিজিটাল হাজিরা'
                          : 'Biometric & Digital Attendance',
                      desc: isBn
                          ? 'RFID, ফিঙ্গারপ্রিন্ট ও ক্লাসরুম হাজিরার সাথে অনুপস্থিত শিক্ষার্থীর অভিভাবককে তাৎক্ষণিক বাংলা SMS।'
                          : 'RFID, fingerprint, and daily classroom attendance with automated Bangla SMS alerts to parents.',
                    ),
                    const Divider(),
                    _ModuleRow(
                      index: '03',
                      title: isBn
                          ? 'ফি কালেকশন ও অ্যাকাউন্টিং'
                          : 'Fee Billing & General Ledger',
                      desc: isBn
                          ? 'বিকাশ, নগদ ও রকেট পেমেন্ট, মাসিক ইনভয়েস, বকেয়া তালিকা, বেতন পেরোল ও ডাবল-এন্ট্রি ক্যাশ লেজার।'
                          : 'bKash, Nagad, and Rocket collections, automated invoices, due tracking, payroll, and immutable cash ledgers.',
                    ),
                    const Divider(),
                    _ModuleRow(
                      index: '04',
                      title: isBn
                          ? 'পরীক্ষা ও ফলাফল প্রক্রিয়াকরণ'
                          : 'Examinations & Report Cards',
                      desc: isBn
                          ? 'NCTB গ্রেডিং, ট্যাবুলেশন শিট, মেধা তালিকা এবং কিউআর কোড ভেরিফিকেশনসহ প্রিন্টযোগ্য মার্কশিট ও সনদ।'
                          : 'Configurable GPA scales, tabulation sheets, merit lists, and QR-verifiable printable transcripts and certificates.',
                    ),
                    const Divider(),
                    _ModuleRow(
                      index: '05',
                      title: isBn
                          ? 'ক্লাস রুটিন ও একাডেমিক প্ল্যানিং'
                          : 'Timetable & Academic Planning',
                      desc: isBn
                          ? 'কনফ্লিক্ট-মুক্ত ক্লাস রুটিন, পরীক্ষার আসন বিন্যাস, সিলেবাস, হোমওয়ার্ক ও বিকল্প শিক্ষক বণ্টন।'
                          : 'Conflict-free class routines, exam seating plans, syllabus tracking, homework, and substitute teacher assignment.',
                    ),
                    const Divider(),
                    _ModuleRow(
                      index: '06',
                      title: isBn
                          ? 'অভিভাবক ও শিক্ষক পোর্টাল'
                          : 'Guardian & Faculty Portals',
                      desc: isBn
                          ? 'শিক্ষক, শিক্ষার্থী ও অভিভাবকদের জন্য ভূমিকা-ভিত্তিক আলাদা ড্যাশবোর্ড, নোটিশ বোর্ড ও বাল্ক SMS।'
                          : 'Role-based portals for teachers, parents, and students with real-time notices, leave requests, and bulk SMS.',
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),

        // 4. INSTITUTION TEMPLATES (#F9FAFB)
        Container(
          decoration: const BoxDecoration(
            color: BrandColors.surfaceBand,
            border: Border.symmetric(
              horizontal: BorderSide(color: BrandColors.borderLight),
            ),
          ),
          padding: const EdgeInsets.fromLTRB(20, 28, 20, 28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn ? 'প্রতিষ্ঠান টেমপ্লেট' : 'INSTITUTION TEMPLATES',
                style: const TextStyle(
                  color: BrandColors.primaryGreen,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 1.1,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                isBn
                    ? 'প্রতিষ্ঠানের ধরন অনুযায়ী প্রস্তুত একাডেমিক কাঠামো'
                    : 'Pre-configured for every institutional structure',
                style: const TextStyle(
                  color: BrandColors.darkInk,
                  fontSize: 21,
                  fontWeight: FontWeight.w800,
                  height: 1.25,
                ),
              ),
              const SizedBox(height: 6),
              TextButton(
                style: TextButton.styleFrom(
                  padding: EdgeInsets.zero,
                  foregroundColor: BrandColors.primaryGreen,
                ),
                onPressed: () => widget.onNavigateTab(2),
                child: Text(
                  isBn ? 'সকল ক্যাটাগরি তুলনা করুন →' : 'Compare all categories →',
                ),
              ),
              const SizedBox(height: 12),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: List.generate(_homeTemplates.length, (i) {
                    final item = _homeTemplates[i];
                    final active = i == _selectedTemplate;
                    return InkWell(
                      onTap: () => setState(() => _selectedTemplate = i),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 10,
                        ),
                        decoration: BoxDecoration(
                          color: active
                              ? BrandColors.surfaceWhite
                              : Colors.transparent,
                          border: Border(
                            top: BorderSide(
                              color: active
                                  ? BrandColors.borderLight
                                  : Colors.transparent,
                            ),
                            left: BorderSide(
                              color: active
                                  ? BrandColors.borderLight
                                  : Colors.transparent,
                            ),
                            right: BorderSide(
                              color: active
                                  ? BrandColors.borderLight
                                  : Colors.transparent,
                            ),
                            bottom: BorderSide(
                              color: active
                                  ? BrandColors.primaryGreen
                                  : BrandColors.borderLight,
                              width: active ? 2 : 1,
                            ),
                          ),
                        ),
                        child: Text(
                          isBn ? item.tabBn : item.tabEn,
                          style: TextStyle(
                            fontSize: 13,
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
                  }),
                ),
              ),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(18),
                decoration: const BoxDecoration(
                  color: BrandColors.surfaceWhite,
                  border: Border(
                    left: BorderSide(color: BrandColors.borderLight),
                    right: BorderSide(color: BrandColors.borderLight),
                    bottom: BorderSide(color: BrandColors.borderLight),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isBn ? tpl.tagBn : tpl.tagEn,
                      style: const TextStyle(
                        color: BrandColors.primaryGreen,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      isBn ? tpl.titleBn : tpl.titleEn,
                      style: const TextStyle(
                        color: BrandColors.darkInk,
                        fontSize: 18,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      isBn ? tpl.descBn : tpl.descEn,
                      style: const TextStyle(
                        color: BrandColors.textSecondary,
                        fontSize: 13,
                        height: 1.5,
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Divider(),
                    const SizedBox(height: 12),
                    ...(isBn ? tpl.capsBn : tpl.capsEn).map(
                      (cap) => Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Padding(
                              padding: EdgeInsets.only(top: 2),
                              child: Icon(
                                Icons.check_rounded,
                                size: 15,
                                color: BrandColors.primaryGreen,
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                cap,
                                style: const TextStyle(
                                  color: BrandColors.textBody,
                                  fontSize: 13,
                                  height: 1.45,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    SizedBox(
                      width: double.infinity,
                      height: 44,
                      child: FilledButton(
                        onPressed: () => _openExternal(
                          'https://${AppConfig.platformDomain}/apply?type=${tpl.keyId}',
                        ),
                        child: Text(isBn ? tpl.ctaBn : tpl.ctaEn),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),

        // 5. SECURITY & DATA GOVERNANCE DARK BAND (#020617 — Zero IntrinsicHeight!)
        Container(
          color: BrandColors.darkInk,
          padding: const EdgeInsets.fromLTRB(20, 32, 20, 32),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn
                    ? 'নিরাপত্তা ও ডেটা গভর্নেন্স'
                    : 'SECURITY & DATA GOVERNANCE',
                style: const TextStyle(
                  color: BrandColors.darkOverline,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 1.2,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                isBn
                    ? 'অপ্রাপ্তবয়স্ক শিক্ষার্থীদের তথ্যের নিরাপত্তায় আপসহীন আর্কিটেকচার'
                    : 'Architected to protect minor student records',
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  height: 1.25,
                ),
              ),
              const SizedBox(height: 10),
              Text(
                isBn
                    ? 'প্রতিটি কোয়েরি টেন্যান্ট-স্কোপড ট্রানজেকশনে চলে, প্রতিটি গুরুত্বপূর্ণ পরিবর্তনের ইমিউটেবল অডিট লগ সংরক্ষিত থাকে এবং অ্যাডমিন অ্যাকাউন্টে ২এফএ বাধ্যতামূলক।'
                    : 'Every database query executes inside a tenant-scoped transaction with append-only audit logging, strict RBAC, and mandatory 2FA for administrative roles.',
                style: const TextStyle(
                  color: BrandColors.textSubtle,
                  fontSize: 13.5,
                  height: 1.55,
                ),
              ),
              const SizedBox(height: 20),
              GridView.count(
                crossAxisCount: 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                childAspectRatio: 1.32,
                children: [
                  _DarkStatBox(
                    value: isBn ? '১০০%' : '100%',
                    title: isBn
                        ? 'টেন্যান্ট ডেটা আইসোলেশন'
                        : 'Tenant Data Isolation',
                    subtitle: 'PostgreSQL FORCE RLS',
                  ),
                  _DarkStatBox(
                    value: 'AES-256',
                    title: isBn
                        ? 'ফিল্ড-লেভেল এনক্রিপশন'
                        : 'Sensitive Field Encryption',
                    subtitle: isBn
                        ? 'এনআইডি, জন্মনিবন্ধন ও ফোন'
                        : 'NID, Birth ID & Phone',
                  ),
                  _DarkStatBox(
                    value: 'Argon2id',
                    title: isBn
                        ? 'পাসওয়ার্ড ও ২এফএ সুরক্ষা'
                        : 'Password & Mandatory 2FA',
                    subtitle: isBn
                        ? 'অ্যাডমিন ও হিসাবরক্ষকের জন্য'
                        : 'Admin & Accountant Roles',
                  ),
                  _DarkStatBox(
                    value: isBn ? '৯৯.৯%' : '99.9%',
                    title: isBn
                        ? 'ক্লাউড আপটাইম লক্ষ্যমাত্রা'
                        : 'Cloud Uptime Target',
                    subtitle: isBn
                        ? 'অটো ব্যাকআপ ও অডিট লগ'
                        : 'Automated Backups & Audit',
                  ),
                ],
              ),
            ],
          ),
        ),

        // 6. FINAL ONBOARDING CTA + FOOTER (#F9FAFB -> #FFFFFF)
        Container(
          color: BrandColors.surfaceBand,
          padding: const EdgeInsets.fromLTRB(20, 26, 20, 26),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn
                    ? 'আপনার শিক্ষাপ্রতিষ্ঠানের জন্য স্মার্ট এডুকেশন চালু করতে প্রস্তুত?'
                    : 'Ready to onboard your institution onto Smart Education?',
                style: const TextStyle(
                  color: BrandColors.darkInk,
                  fontSize: 17.5,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                isBn
                    ? '১৪ দিনের ফ্রি ট্রায়াল ও সহায়ক ডেটা মাইগ্রেশনসহ আজই আপনার প্রতিষ্ঠানের নিবন্ধন আবেদন জমা দিন।'
                    : 'Submit an onboarding application today with a 14-day guided trial and assisted student data import.',
                style: const TextStyle(
                  color: BrandColors.textSecondary,
                  fontSize: 13,
                  height: 1.5,
                ),
              ),
              const SizedBox(height: 14),
              SizedBox(
                width: double.infinity,
                height: 44,
                child: FilledButton(
                  onPressed: () => _openExternal(
                    'https://${AppConfig.platformDomain}/apply',
                  ),
                  child: Text(
                    isBn
                        ? 'প্রতিষ্ঠান নিবন্ধনের আবেদন'
                        : 'Apply for Institution Registration',
                  ),
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                height: 44,
                child: OutlinedButton(
                  onPressed: scrollToCampusPortal,
                  child: Text(
                    isBn ? 'বিদ্যমান প্রতিষ্ঠানে লগইন' : 'Existing Campus Login',
                  ),
                ),
              ),
            ],
          ),
        ),

        Container(
          decoration: const BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border(top: BorderSide(color: BrandColors.borderLight)),
          ),
          padding: const EdgeInsets.fromLTRB(20, 22, 20, 84),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn
                    ? 'আমাদের অফিসের অবস্থান (SoftDhara)'
                    : 'Our Office Location (SoftDhara)',
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 13,
                  color: BrandColors.darkInk,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                isBn
                    ? 'নিউ মিলেনিয়াম স্কুলের পিছনে, বাঙ্গালীপুর নিজপাড়া, সৈয়দপুর, নীলফামারী, বাংলাদেশ'
                    : 'Behind New Millennium School, Bangalipur Nijpara, Saidpur, Nilphamari, Bangladesh',
                style: const TextStyle(
                  fontSize: 12.5,
                  color: BrandColors.textSecondary,
                  height: 1.45,
                ),
              ),
              const SizedBox(height: 10),
              InkWell(
                onTap: () => widget.onNavigateTab(5),
                child: Text(
                  isBn ? 'সম্পূর্ণ যোগাযোগ ও ম্যাপ দেখুন →' : 'View Contact & Map →',
                  style: const TextStyle(
                    color: BrandColors.primaryGreen,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              const SizedBox(height: 16),
              const Divider(),
              const SizedBox(height: 12),
              Text(
                isBn
                    ? 'সর্বস্বত্ব সংরক্ষিত © ২০২৬ স্মার্ট এডুকেশন ম্যানেজমেন্ট প্ল্যাটফর্ম।'
                    : 'All rights reserved © 2026 Smart Education Management Platform.',
                style: const TextStyle(
                  fontSize: 11.5,
                  color: BrandColors.textMuted,
                ),
              ),
              const SizedBox(height: 2),
              const Text(
                'Zero Third-Party Trackers · Bangladesh',
                style: TextStyle(fontSize: 11, color: BrandColors.textSubtle),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _MetaTag extends StatelessWidget {
  const _MetaTag({required this.label, required this.value, this.mono = false});
  final String label;
  final String value;
  final bool mono;

  @override
  Widget build(BuildContext context) {
    return RichText(
      text: TextSpan(
        style: const TextStyle(
          fontFamily: 'NotoSansBengali',
          fontSize: 12,
          color: BrandColors.textSecondary,
        ),
        children: [
          TextSpan(
            text: label,
            style: const TextStyle(
              fontWeight: FontWeight.w700,
              color: BrandColors.darkInk,
            ),
          ),
          TextSpan(
            text: value,
            style: mono ? const TextStyle(fontFamily: 'monospace') : null,
          ),
        ],
      ),
    );
  }
}

class _SpecLine extends StatelessWidget {
  const _SpecLine({
    required this.label,
    required this.value,
    this.mono = false,
    this.highlightGreen = false,
    this.isLast = false,
  });
  final String label;
  final String value;
  final bool mono;
  final bool highlightGreen;
  final bool isLast;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(bottom: isLast ? 0 : 8),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Flexible(
            child: Text(
              label,
              style: const TextStyle(
                fontSize: 12.5,
                color: BrandColors.textMuted,
              ),
            ),
          ),
          const SizedBox(width: 8),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.end,
              style: TextStyle(
                fontFamily: mono ? 'monospace' : 'NotoSansBengali',
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: highlightGreen
                    ? BrandColors.primaryGreen
                    : BrandColors.darkInk,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _PillarRow extends StatelessWidget {
  const _PillarRow({
    required this.overline,
    required this.title,
    required this.body,
  });
  final String overline;
  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            overline,
            style: const TextStyle(
              color: BrandColors.primaryGreen,
              fontSize: 11,
              fontWeight: FontWeight.w700,
              letterSpacing: 1.0,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            title,
            style: const TextStyle(
              color: BrandColors.darkInk,
              fontSize: 15,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            body,
            style: const TextStyle(
              color: BrandColors.textSecondary,
              fontSize: 13,
              height: 1.5,
            ),
          ),
        ],
      ),
    );
  }
}

class _ModuleRow extends StatelessWidget {
  const _ModuleRow({
    required this.index,
    required this.title,
    required this.desc,
  });
  final String index;
  final String title;
  final String desc;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            index,
            style: const TextStyle(
              fontFamily: 'monospace',
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: BrandColors.textSubtle,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            title,
            style: const TextStyle(
              color: BrandColors.darkInk,
              fontSize: 15,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            desc,
            style: const TextStyle(
              color: BrandColors.textSecondary,
              fontSize: 13,
              height: 1.5,
            ),
          ),
        ],
      ),
    );
  }
}

class _DarkStatBox extends StatelessWidget {
  const _DarkStatBox({
    required this.value,
    required this.title,
    required this.subtitle,
  });
  final String value;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        border: Border.all(color: BrandColors.darkBorder, width: 0.75),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            value,
            style: const TextStyle(
              fontFamily: 'monospace',
              color: Colors.white,
              fontSize: 20,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            title,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: BrandColors.darkLabel,
              fontSize: 12,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            subtitle,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(color: BrandColors.textSubtle, fontSize: 11),
          ),
        ],
      ),
    );
  }
}
