import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/config/app_config.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/theme/brand_theme.dart';

class _CategoryHighlight {
  const _CategoryHighlight({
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

class _InstitutionCategory {
  const _InstitutionCategory({
    required this.id,
    required this.code,
    required this.badge,
    required this.tabBn,
    required this.tabEn,
    required this.titleBn,
    required this.titleEn,
    required this.overviewBn,
    required this.overviewEn,
    required this.highlights,
  });

  final String id;
  final String code;
  final String badge;
  final String tabBn;
  final String tabEn;
  final String titleBn;
  final String titleEn;
  final String overviewBn;
  final String overviewEn;
  final List<_CategoryHighlight> highlights;
}

const List<_InstitutionCategory> _categories = [
  _InstitutionCategory(
    id: 'kg',
    code: '01',
    badge: 'KG & Pre-School',
    tabBn: 'কিন্ডারগার্টেন',
    tabEn: 'Kindergarten',
    titleBn: 'কিন্ডারগার্টেন ও প্রাক-প্রাথমিক বিদ্যালয়',
    titleEn: 'Kindergarten & Pre-School',
    overviewBn:
        'প্রাক-প্রাথমিক স্তরে প্রচলিত নম্বরভিত্তিক পরীক্ষার চেয়ে ধারাবাহিক আচরণিক ও দক্ষতা মূল্যায়ন বেশি কার্যকর। স্মার্ট এডুকেশন প্ল্যাটফর্মে কিন্ডারগার্টেনের জন্য রয়েছে বর্ণনামূলক প্রগ্রেস রিপোর্ট, অনুমোদিত অভিভাবক পিকআপ ভেরিফিকেশন এবং দৈনিক অ্যাক্টিভিটি ডায়েরি।',
    overviewEn:
        'Early childhood programs rely on descriptive developmental remarks rather than numerical scores, paired with strict gate security to verify authorized child pickup.',
    highlights: [
      _CategoryHighlight(
        titleBn: 'বর্ণনামূলক ও দক্ষতাভিত্তিক মূল্যায়ন',
        titleEn: 'Descriptive & Milestone Progress Reports',
        descBn:
            'নম্বরের বদলে দক্ষতা স্তর ও শিক্ষকের পর্যবেক্ষণসহ সুবিন্যস্ত প্রগ্রেস রিপোর্ট কার্ড।',
        descEn:
            'Clear milestone-based evaluation cards highlighting developmental progress and classroom habits.',
      ),
      _CategoryHighlight(
        titleBn: 'নিরাপদ অভিভাবক পিকআপ ভেরিফিকেশন',
        titleEn: 'Guardian Pickup QR Verification',
        descBn:
            'ছুটির সময়ে অনুমোদিত অভিভাবকের ছবি ও কিউআর কোড যাচাই ছাড়া শিক্ষার্থী হস্তান্তর প্রতিরোধ।',
        descEn:
            'Authorized guardian photo and QR verification preventing unauthorized student handover at the gate.',
      ),
      _CategoryHighlight(
        titleBn: 'টিফিন, ডে-কেয়ার ও পরিবহন বিলিং',
        titleEn: 'Daycare, Meal & Transport Billing',
        descBn:
            'মাসিক টিউশন ফির সাথে টিফিন চার্জ ও স্কুল ভ্যান ভাড়ার সমন্বিত ইনভয়েস ও রসিদ।',
        descEn:
            'Unified monthly invoicing covering tuition, daycare hours, meal plans, and school transport.',
      ),
    ],
  ),
  _InstitutionCategory(
    id: 'school',
    code: '02',
    badge: 'General School (NCTB)',
    tabBn: 'সাধারণ স্কুল',
    tabEn: 'General School',
    titleBn: 'সাধারণ প্রাথমিক ও মাধ্যমিক বিদ্যালয়',
    titleEn: 'Primary & Secondary School',
    overviewBn:
        'এনসিটিবি (NCTB) কারিকুলাম অনুযায়ী ১ম থেকে ১০ম শ্রেণি পর্যন্ত জিপিএ-৫ গ্রেডিং, পারদর্শিতা সূচক (PI) ও আচরণিক সূচক (BI) নির্ভুলভাবে পরিচালনা করা যায়। প্রভাতী ও দিবা শিফট, শাখা বণ্টন এবং বোর্ড রেজিস্ট্রেশন ফর্ম ফিলাপ সম্পূর্ণ কনফিগারযোগ্য।',
    overviewEn:
        'Built for Bangladesh National Curriculum standards across grades 1 to 10. Covers continuous assessment, GPA-5 tabulation, dual-shift timetables, and statutory board exports.',
    highlights: [
      _CategoryHighlight(
        titleBn: 'NCTB গ্রেডিং ও পারদর্শিতা সূচক (PI/BI)',
        titleEn: 'NCTB GPA-5 & Continuous Rubrics',
        descBn:
            'জাতীয় শিক্ষাক্রমের স্কেল অনুযায়ী নম্বর বা সূচক এন্ট্রি এবং স্বয়ংক্রিয় ট্যাবুলেশন শিট।',
        descEn:
            'Standardized competency rubrics and GPA-5 computation with automated cumulative tabulation.',
      ),
      _CategoryHighlight(
        titleBn: 'প্রভাতী/দিবা শিফট ও শাখা ব্যবস্থাপনা',
        titleEn: 'Morning & Day Shift Management',
        descBn:
            'আলাদা প্রভাতী ও দিবা শিফট অনুযায়ী ক্লাস রুটিন, রুম ও শিক্ষক বণ্টন।',
        descEn:
            'Independent schedules for morning and day shifts with conflict-free teacher and room assignment.',
      ),
      _CategoryHighlight(
        titleBn: 'ফর্ম ফিলাপ, প্রবেশপত্র ও বোর্ড এক্সপোর্ট',
        titleEn: 'Form Fill-Up, Admit Cards & Exports',
        descBn:
            'বকেয়া যাচাই, ছবিসহ বারকোড প্রবেশপত্র প্রিন্ট এবং BANBEIS/বোর্ড ফরম্যাটে ডেটা এক্সপোর্ট।',
        descEn:
            'Fee-clearance checks, barcode admit card generation, and board-ready student registration exports.',
      ),
    ],
  ),
  _InstitutionCategory(
    id: 'madrasa',
    code: '03',
    badge: 'Madrasa (Qawmi & Alia)',
    tabBn: 'মাদরাসা',
    tabEn: 'Madrasa',
    titleBn: 'মাদরাসা (কওমি ও আলিয়া)',
    titleEn: 'Madrasa (Qawmi & Alia Board)',
    overviewBn:
        'আলিয়া মাদরাসার দাখিল ও আলিম বোর্ড মার্কশিটের পাশাপাশি কওমি মাদরাসার কিতাব বিভাগ ও হিফজখানার দৈনিক ছবক, ছবকি ও আমুক্তা ট্র্যাক করা যায়। রয়েছে লিল্লাহ বোর্ডিং ও যাকাত ফান্ডের পৃথক খতিয়ান।',
    overviewEn:
        'Supports Alia board results alongside Qawmi Kitab divisions, daily Hifz logs, and restricted Lillah and Zakat fund accounting.',
    highlights: [
      _CategoryHighlight(
        titleBn: 'হিফজখানা ডায়েরি (ছবক, ছবকি ও আমুক্তা)',
        titleEn: 'Daily Hifz Tracker (Sabaq, Sabaqi, Amukhta)',
        descBn:
            'প্রতিদিন শিক্ষার্থীর নতুন ছবক ও পুনরাবৃত্তির পারা/পৃষ্ঠা রেকর্ড এবং অভিভাবককে আপডেট।',
        descEn:
            'Record daily Para, Ruku, and revision progress per student with optional guardian summaries.',
      ),
      _CategoryHighlight(
        titleBn: 'কিতাব বিভাগ ও জামাতভিত্তিক মূল্যায়ন',
        titleEn: 'Kitab Division & Jamat Progression',
        descBn:
            'মিযান, নাহবেমীর, শরহে বেকায়া থেকে দাওরায়ে হাদিস পর্যন্ত জামাতভিত্তিক শ্রেণি ও ট্রান্সক্রিপ্ট।',
        descEn:
            'Structured progression from foundational classes through Dawra-e-Hadith with printable transcripts.',
      ),
      _CategoryHighlight(
        titleBn: 'লিল্লাহ বোর্ডিং ও যাকাত ফান্ড অডিট',
        titleEn: 'Lillah Boarding & Zakat Fund Ledger',
        descBn:
            'এতিমখানা ও লিল্লাহ বোর্ডিং ফান্ডের আলাদা খতিয়ান, দাতার রসিদ এবং অডিট-প্রস্তুত ব্যয় বিবরণী।',
        descEn:
            'Dedicated donor receipting, restricted fund accounting, and transparent hostel/boarding audits.',
      ),
    ],
  ),
  _InstitutionCategory(
    id: 'college',
    code: '04',
    badge: 'College (HSC & Degree)',
    tabBn: 'কলেজ',
    tabEn: 'College',
    titleBn: 'উচ্চমাধ্যমিক ও ডিগ্রি কলেজ',
    titleEn: 'Intermediate & Degree College',
    overviewBn:
        'কলেজ পর্যায়ে বিভাগভিত্তিক বিষয় কম্বিনেশন, ঐচ্ছিক ও চতুর্থ বিষয়ের বাড়তি পয়েন্ট হিসাব এবং থিওরি-প্র্যাকটিক্যাল আলাদা মূল্যায়ন অপরিহার্য। সেশন ফি, ফর্ম ফিলাপ ও জাতীয় বিশ্ববিদ্যালয়ের ডিগ্রি/অনার্স কোর্স রেজিস্ট্রেশন সহজেই পরিচালিত হয়।',
    overviewEn:
        'Handles complex HSC elective matrices, board-compliant 4th subject GPA bonuses, theory/MCQ/practical splits, and multi-year National University degree cohorts.',
    highlights: [
      _CategoryHighlight(
        titleBn: '৪র্থ বিষয় ও জিপিএ বোনাস ক্যালকুলেশন',
        titleEn: '4th Subject GPA Bonus Rules',
        descBn:
            'বোর্ড নিয়ম অনুযায়ী চতুর্থ বিষয়ের ২.০০-এর অতিরিক্ত পয়েন্ট মূল জিপিএতে সমন্বয়।',
        descEn:
            'Accurate board formulas applying optional subject points above 2.00 to cumulative GPA.',
      ),
      _CategoryHighlight(
        titleBn: 'প্র্যাকটিক্যাল ল্যাব ও মৌখিক মূল্যায়ন',
        titleEn: 'Practical Lab & Viva Breakdown',
        descBn:
            'পদার্থ, রসায়ন, আইসিটি ও জীববিজ্ঞানের থিওরি, এমসিকিউ ও প্র্যাকটিক্যালের পৃথক শিট।',
        descEn:
            'Separated written, MCQ, and laboratory practical mark sheets adhering to board pass criteria.',
      ),
      _CategoryHighlight(
        titleBn: 'ডিগ্রি ও অনার্স সেশনভিত্তিক বিলিং',
        titleEn: 'Multi-Year Session & Registration Billing',
        descBn:
            'বর্ষভিত্তিক সেশন চার্জ, ল্যাব ফি, ফর্ম ফিলাপ এবং বোর্ড রেজিস্ট্রেশন ফি সমন্বয়।',
        descEn:
            'Cohort-based session charges, lab fees, and departmental course registration tracking.',
      ),
    ],
  ),
  _InstitutionCategory(
    id: 'polytechnic',
    code: '05',
    badge: 'Polytechnic & BTEB',
    tabBn: 'পলিটেকনিক',
    tabEn: 'Polytechnic',
    titleBn: 'পলিটেকনিক ও কারিগরি ইনস্টিটিউট',
    titleEn: 'Polytechnic & Technical Institute',
    overviewBn:
        'বাংলাদেশ কারিগরি শিক্ষা বোর্ড (BTEB) নির্ধারিত ৪ বছর মেয়াদী ডিপ্লোমা কোর্সের ৮টি সেমিস্টার, ক্রেডিট আওয়ার এবং TC, TF, PC, PF আলাদাভাবে গণনা ও রেফার্ড ট্র্যাকিং সমর্থিত।',
    overviewEn:
        'BTEB-aligned semester architecture supporting 8 semesters, credit-hour CGPA, TC/TF/PC/PF component pass checks, referred/retake rosters, and 8th-semester industrial attachment.',
    highlights: [
      _CategoryHighlight(
        titleBn: 'BTEB ৪-ভাগে নম্বর বণ্টন (TC, TF, PC, PF)',
        titleEn: 'BTEB Four-Tier Marks Split (TC/TF/PC/PF)',
        descBn:
            'থিওরি ও প্র্যাকটিক্যাল কন্টিনিউয়াস এবং ফাইনাল অংশে আলাদা পাস-ফেল যাচাই ও CGPA হিসাব।',
        descEn:
            'Automatic calculation conforming to BTEB component-level pass criteria and 4.00 CGPA scale.',
      ),
      _CategoryHighlight(
        titleBn: '৮ম সেমিস্টার ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট',
        titleEn: '8th Semester Industrial Attachment',
        descBn:
            'ইন্টার্নশিপ চলাকালীন প্রতিষ্ঠান তালিকা, সুপারভাইজার মূল্যায়ন এবং প্রেজেন্টেশন স্কোরিং।',
        descEn:
            'Track host factories, supervisor field evaluations, attendance logs, and final defense grades.',
      ),
      _CategoryHighlight(
        titleBn: 'ল্যাব ও ওয়ার্কশপ সরঞ্জাম ইনভেন্টরি',
        titleEn: 'Lab & Workshop Equipment Inventory',
        descBn:
            'ইলেকট্রিক্যাল, সিভিল, কম্পিউটার ও মেকানিক্যাল ল্যাবের যন্ত্রপাতি ও রক্ষণাবেক্ষণ রেকর্ড।',
        descEn:
            'Manage departmental machinery, student tool checkouts, maintenance logs, and lab consumables.',
      ),
    ],
  ),
];

/// Exact mobile mirror of web `/institutions` (`institutions/page.tsx`).
class CategoriesTab extends ConsumerStatefulWidget {
  const CategoriesTab({super.key, required this.onNavigateTab});

  final ValueChanged<int> onNavigateTab;

  @override
  ConsumerState<CategoriesTab> createState() => _CategoriesTabState();
}

class _CategoriesTabState extends ConsumerState<CategoriesTab> {
  int _selected = 1; // Default: General School (matching web)

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(localeProvider) == AppLanguage.bn;
    final current = _categories[_selected];

    return ListView(
      physics: const ClampingScrollPhysics(),
      padding: EdgeInsets.zero,
      children: [
        // Editorial Page Header + 5 Category Tabs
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
                          ? 'প্রতিষ্ঠানভিত্তিক একাডেমিক টেমপ্লেট'
                          : 'SOLUTIONS BY INSTITUTION CATEGORY',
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
                          ? 'প্রতিটি শিক্ষাপ্রতিষ্ঠানের কারিকুলাম ও নিয়ম অনুযায়ী কনফিগারযোগ্য'
                          : 'Configured for Every Educational System in Bangladesh',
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
                          ? 'কিন্ডারগার্টেন, স্কুল, মাদরাসা, কলেজ কিংবা পলিটেকনিক—হার্ডকোডেড সীমাবদ্ধতা ছাড়াই কনফিগারেশন টেমপ্লেটের মাধ্যমে আপনার প্রতিষ্ঠানের কাঠামো পরিচালনা করুন।'
                          : 'KG, School, Madrasa, College, or Polytechnic: one platform powered by institutional configuration templates rather than brittle workarounds.',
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
                  itemCount: _categories.length,
                  itemBuilder: (context, idx) {
                    final cat = _categories[idx];
                    final active = idx == _selected;
                    return InkWell(
                      onTap: () => setState(() => _selected = idx),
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
                          isBn ? cat.tabBn : cat.tabEn,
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

        // Selected Category Details (#F9FAFB)
        Container(
          color: BrandColors.surfaceBand,
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 84),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text(
                    'CATEGORY ${current.code}',
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: BrandColors.primaryGreen,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: BrandColors.surfaceWhite,
                      border: Border.all(color: BrandColors.borderLight),
                      borderRadius: BorderRadius.circular(3),
                    ),
                    child: Text(
                      current.badge,
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: BrandColors.textBody,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                isBn ? current.titleBn : current.titleEn,
                style: const TextStyle(
                  color: BrandColors.darkInk,
                  fontSize: 21,
                  fontWeight: FontWeight.w800,
                  height: 1.25,
                ),
              ),
              const SizedBox(height: 10),
              Text(
                isBn ? current.overviewBn : current.overviewEn,
                style: const TextStyle(
                  color: BrandColors.textSecondary,
                  fontSize: 13.5,
                  height: 1.55,
                ),
              ),
              const SizedBox(height: 20),

              // 3 Highlights
              Container(
                decoration: BoxDecoration(
                  color: BrandColors.surfaceWhite,
                  border: Border.all(color: BrandColors.borderLight),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Column(
                  children: [
                    for (var i = 0; i < current.highlights.length; i++) ...[
                      if (i > 0) const Divider(),
                      Padding(
                        padding: const EdgeInsets.all(16),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Padding(
                              padding: EdgeInsets.only(top: 2),
                              child: Icon(
                                Icons.check_rounded,
                                size: 16,
                                color: BrandColors.primaryGreen,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    isBn
                                        ? current.highlights[i].titleBn
                                        : current.highlights[i].titleEn,
                                    style: const TextStyle(
                                      color: BrandColors.darkInk,
                                      fontSize: 14.5,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    isBn
                                        ? current.highlights[i].descBn
                                        : current.highlights[i].descEn,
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
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                height: 44,
                child: FilledButton(
                  onPressed: () async {
                    await launchUrl(
                      Uri.parse(
                        'https://${AppConfig.platformDomain}/apply?type=${current.id}',
                      ),
                      mode: LaunchMode.externalApplication,
                    );
                  },
                  child: Text(
                    isBn
                        ? '${current.tabBn} এর জন্য আবেদন করুন →'
                        : 'Apply for ${current.tabEn} →',
                  ),
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                height: 44,
                child: OutlinedButton(
                  onPressed: () => widget.onNavigateTab(3),
                  child: Text(isBn ? 'মূল্য ও প্যাকেজ দেখুন' : 'View Pricing'),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
