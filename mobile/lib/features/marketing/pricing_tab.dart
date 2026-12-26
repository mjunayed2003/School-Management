import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/config/app_config.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/brand_theme.dart';
import '../../core/utils/money_formatter.dart';

class _PlanData {
  const _PlanData({
    required this.code,
    required this.name,
    required this.nameBn,
    required this.description,
    required this.perStudentMonthlyPoisha,
    required this.minimumMonthlyFeePoisha,
    required this.annualDiscountBasisPoints,
    required this.oneTimeSetupFeePoisha,
    required this.trialPeriodDays,
    required this.includedModules,
  });

  final String code;
  final String name;
  final String nameBn;
  final String description;
  final int perStudentMonthlyPoisha;
  final int minimumMonthlyFeePoisha;
  final int annualDiscountBasisPoints;
  final int oneTimeSetupFeePoisha;
  final int trialPeriodDays;
  final List<String> includedModules;

  /// Integer-only discounted calculation using basis points (zero float rounding).
  int effectivePoisha(int basePoisha, {required bool annual}) {
    if (!annual) return basePoisha;
    return (basePoisha * (10000 - annualDiscountBasisPoints)) ~/ 10000;
  }

  factory _PlanData.fromJson(Map<String, dynamic> json) {
    final rawMods = json['includedModules'];
    return _PlanData(
      code: (json['code'] ?? json['tier'] ?? 'BASIC').toString(),
      name: (json['name'] ?? 'Plan').toString(),
      nameBn: (json['nameBn'] ?? json['name'] ?? 'প্ল্যান').toString(),
      description: (json['description'] ?? '').toString(),
      perStudentMonthlyPoisha: MoneyFormatter.parsePoisha(
        json['perStudentMonthlyPoisha'],
      ),
      minimumMonthlyFeePoisha: MoneyFormatter.parsePoisha(
        json['minimumMonthlyFeePoisha'],
      ),
      annualDiscountBasisPoints: MoneyFormatter.parsePoisha(
        json['annualDiscountBasisPoints'] ?? 1500,
      ),
      oneTimeSetupFeePoisha: MoneyFormatter.parsePoisha(
        json['oneTimeSetupFeePoisha'],
      ),
      trialPeriodDays: MoneyFormatter.parsePoisha(
        json['trialPeriodDays'] ?? 14,
      ),
      includedModules: rawMods is List
          ? rawMods.map((e) => e.toString()).toList()
          : const [],
    );
  }
}

const List<_PlanData> _fallbackPlans = [
  _PlanData(
    code: 'BASIC',
    name: 'Basic',
    nameBn: 'বেসিক',
    description: 'ছোট আকারের স্কুল ও কিন্ডারগার্টেনের জন্য প্রারম্ভিক ডিজিটাল প্যাকেজ।',
    perStudentMonthlyPoisha: 1000,
    minimumMonthlyFeePoisha: 200000,
    annualDiscountBasisPoints: 1500,
    oneTimeSetupFeePoisha: 500000,
    trialPeriodDays: 14,
    includedModules: [
      'ভর্তি ও শিক্ষার্থী ডাটাবেজ',
      'দৈনিক ডিজিটাল উপস্থিতি',
      'ফি কালেকশন ও রসিদ',
      'নোটিশ বোর্ড',
    ],
  ),
  _PlanData(
    code: 'STANDARD',
    name: 'Standard',
    nameBn: 'স্ট্যান্ডার্ড',
    description:
        'মাঝারি ও বড় প্রতিষ্ঠানের সম্পূর্ণ একাডেমিক ও প্রশাসনিক স্বয়ংক্রিয়করণ।',
    perStudentMonthlyPoisha: 1800,
    minimumMonthlyFeePoisha: 350000,
    annualDiscountBasisPoints: 1500,
    oneTimeSetupFeePoisha: 800000,
    trialPeriodDays: 14,
    includedModules: [
      'বেসিকের সব ফিচার',
      'পরীক্ষা ও ফলাফল প্রসেসিং (গ্রেডিং ও মার্কশিট)',
      'অভিভাবক ও শিক্ষার্থী পোর্টাল',
      'অটোমেটিক SMS এলার্ট সিস্টেম',
      'শিক্ষক ও কর্মচারী পে-রোল',
    ],
  ),
  _PlanData(
    code: 'PREMIUM',
    name: 'Premium',
    nameBn: 'প্রিমিয়াম',
    description:
        'উচ্চমাধ্যমিক, কলেজ ও পলিটেকনিকের জন্য পূর্ণাঙ্গ এন্টারপ্রাইজ এডুকেশন ওএস।',
    perStudentMonthlyPoisha: 2500,
    minimumMonthlyFeePoisha: 500000,
    annualDiscountBasisPoints: 2000,
    oneTimeSetupFeePoisha: 1200000,
    trialPeriodDays: 14,
    includedModules: [
      'স্ট্যান্ডার্ডের সব ফিচার',
      'অনলাইন ভর্তি ও ফি পেমেন্ট গেটওয়ে (bKash/Nagad)',
      'লাইব্রেরি ও হোস্টেল ব্যবস্থাপনা',
      'কাস্টম ডোমেন ইন্টিগ্রেশন',
      'ডেডিকেটেড ২৪/৭ প্রায়োরিটি সাপোর্ট ও অ্যাকাউন্ট ম্যানেজার',
    ],
  ),
];

/// Exact mobile mirror of web `/pricing` (`pricing-view.tsx`).
class PricingTab extends ConsumerStatefulWidget {
  const PricingTab({super.key, required this.onNavigateTab});

  final ValueChanged<int> onNavigateTab;

  @override
  ConsumerState<PricingTab> createState() => _PricingTabState();
}

class _PricingTabState extends ConsumerState<PricingTab> {
  bool _isAnnual = false;
  int _estimatedStudents = 300;
  List<_PlanData> _plans = _fallbackPlans;

  @override
  void initState() {
    super.initState();
    _refreshLivePlans();
  }

  Future<void> _refreshLivePlans() async {
    try {
      final res = await ref.read(apiClientProvider).getJson('/public/v1/plans');
      final raw = res['data'] ?? res['plans'];
      if (raw is List && raw.isNotEmpty && mounted) {
        final parsed = raw
            .whereType<Map>()
            .map(
              (m) => _PlanData.fromJson(
                m.map((k, v) => MapEntry(k.toString(), v)),
              ),
            )
            .toList();
        if (parsed.isNotEmpty) {
          setState(() => _plans = parsed);
        }
      }
    } catch (_) {
      // Fallback plans stay immediately visible with zero blocking spinner
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(localeProvider) == AppLanguage.bn;

    return ListView(
      physics: const ClampingScrollPhysics(),
      padding: EdgeInsets.zero,
      children: [
        // 1. Editorial Page Header + Monthly / Annual Switch
        Container(
          color: BrandColors.surfaceWhite,
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 22),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn
                    ? 'স্বচ্ছ ও সহজ সাবস্ক্রিপশন মূল্য'
                    : 'TRANSPARENT SUBSCRIPTION PRICING',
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
                    ? 'প্রতিষ্ঠানের আকার অনুযায়ী সাশ্রয়ী সাবস্ক্রিপশন প্ল্যান'
                    : 'Predictable Pricing Scaled by Enrollment',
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
                    ? 'কোনো গোপন চার্জ নেই। সক্রিয় শিক্ষার্থী অনুযায়ী মাসিক বা বার্ষিক বিলিং নির্বাচন করুন। প্রতিটি প্ল্যানে রয়েছে ১৪ দিনের ফ্রি ট্রায়াল।'
                    : 'No hidden fees. Choose monthly or annual billing based on active student headcount, backed by a 14-day free trial.',
                style: const TextStyle(
                  color: BrandColors.textSecondary,
                  fontSize: 13.5,
                  height: 1.55,
                ),
              ),
              const SizedBox(height: 18),

              // Segmented Billing Cycle Switch matching web
              Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: BrandColors.surfaceBand,
                  border: Border.all(color: BrandColors.borderButton),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    _BillingPill(
                      label: isBn ? 'মাসিক বিলিং' : 'Monthly',
                      active: !_isAnnual,
                      greenStyle: false,
                      onTap: () => setState(() => _isAnnual = false),
                    ),
                    const SizedBox(width: 4),
                    _BillingPill(
                      label: isBn ? 'বার্ষিক বিলিং (-১৫%)' : 'Annual (-15%)',
                      active: _isAnnual,
                      greenStyle: true,
                      onTap: () => setState(() => _isAnnual = true),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),

        // 2. Plan Cards (#F9FAFB)
        Container(
          decoration: const BoxDecoration(
            color: BrandColors.surfaceBand,
            border: Border.symmetric(
              horizontal: BorderSide(color: BrandColors.borderLight),
            ),
          ),
          padding: const EdgeInsets.fromLTRB(20, 22, 20, 22),
          child: Column(
            children: _plans.map((plan) {
              final isStandard = plan.code.toUpperCase() == 'STANDARD';
              final effectivePerStudent = plan.effectivePoisha(
                plan.perStudentMonthlyPoisha,
                annual: _isAnnual,
              );
              final effectiveMinMonthly = plan.effectivePoisha(
                plan.minimumMonthlyFeePoisha,
                annual: _isAnnual,
              );

              return Container(
                margin: const EdgeInsets.only(bottom: 16),
                decoration: BoxDecoration(
                  color: BrandColors.surfaceWhite,
                  border: Border(
                    top: BorderSide(
                      color: isStandard
                          ? BrandColors.primaryGreen
                          : BrandColors.borderLight,
                      width: isStandard ? 2.5 : 1,
                    ),
                    left: const BorderSide(color: BrandColors.borderLight),
                    right: const BorderSide(color: BrandColors.borderLight),
                    bottom: const BorderSide(color: BrandColors.borderLight),
                  ),
                ),
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          isBn ? plan.nameBn : plan.name,
                          style: const TextStyle(
                            color: BrandColors.darkInk,
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        if (isStandard)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 3,
                            ),
                            decoration: BoxDecoration(
                              color: BrandColors.primaryGreen.withValues(
                                alpha: 0.1,
                              ),
                              borderRadius: BorderRadius.circular(3),
                            ),
                            child: Text(
                              isBn ? 'প্রস্তাবিত' : 'RECOMMENDED',
                              style: const TextStyle(
                                color: BrandColors.primaryGreen,
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      plan.description,
                      style: const TextStyle(
                        color: BrandColors.textSecondary,
                        fontSize: 12.5,
                        height: 1.45,
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Divider(),
                    const SizedBox(height: 14),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.baseline,
                      textBaseline: TextBaseline.alphabetic,
                      children: [
                        Text(
                          MoneyFormatter.formatBdt(
                            effectivePerStudent,
                            banglaDigits: isBn,
                            showZeroDecimals: false,
                          ),
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            color: BrandColors.darkInk,
                            fontSize: 32,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          isBn ? '/ শিক্ষার্থী / মাস' : '/ student / mo',
                          style: const TextStyle(
                            color: BrandColors.textMuted,
                            fontSize: 12.5,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    _PriceMetaRow(
                      label: isBn ? 'সর্বনিম্ন মাসিক ফি' : 'Minimum monthly fee',
                      value: MoneyFormatter.formatBdt(
                        effectiveMinMonthly,
                        banglaDigits: isBn,
                        showZeroDecimals: false,
                      ),
                    ),
                    const SizedBox(height: 4),
                    _PriceMetaRow(
                      label: isBn ? 'এককালীন সেটআপ ফি' : 'One-time setup fee',
                      value: MoneyFormatter.formatBdt(
                        plan.oneTimeSetupFeePoisha,
                        banglaDigits: isBn,
                        showZeroDecimals: false,
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Divider(),
                    const SizedBox(height: 12),
                    ...plan.includedModules.map(
                      (m) => Padding(
                        padding: const EdgeInsets.only(bottom: 7),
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
                                m,
                                style: const TextStyle(
                                  color: BrandColors.textBody,
                                  fontSize: 12.5,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      height: 44,
                      child: FilledButton(
                        onPressed: () async {
                          await launchUrl(
                            Uri.parse(
                              'https://${AppConfig.platformDomain}/apply?plan=${plan.code}',
                            ),
                            mode: LaunchMode.externalApplication,
                          );
                        },
                        style: FilledButton.styleFrom(
                          backgroundColor: isStandard
                              ? BrandColors.primaryGreen
                              : BrandColors.darkSlate,
                        ),
                        child: Text(
                          isBn
                              ? 'এই প্ল্যানে আবেদন করুন  →'
                              : 'Select Plan  →',
                        ),
                      ),
                    ),
                  ],
                ),
              );
            }).toList(),
          ),
        ),

        // 3. Interactive Monthly Cost Estimator (#FFFFFF)
        Container(
          color: BrandColors.surfaceWhite,
          padding: const EdgeInsets.fromLTRB(20, 26, 20, 26),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn ? 'খরচ ক্যালকুলেটর' : 'MONTHLY COST ESTIMATOR',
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
                    ? 'সক্রিয় শিক্ষার্থী সংখ্যা: ${MoneyFormatter.toBanglaDigits(_estimatedStudents.toString())} জন'
                    : 'Active Students: $_estimatedStudents',
                style: const TextStyle(
                  color: BrandColors.darkInk,
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                ),
              ),
              Slider(
                value: _estimatedStudents.toDouble(),
                min: 50,
                max: 2000,
                divisions: 39,
                activeColor: BrandColors.primaryGreen,
                onChanged: (v) =>
                    setState(() => _estimatedStudents = v.round()),
              ),
              const SizedBox(height: 8),
              Container(
                decoration: BoxDecoration(
                  color: BrandColors.surfaceBand,
                  border: Border.all(color: BrandColors.borderLight),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Column(
                  children: [
                    for (var i = 0; i < _plans.length; i++) ...[
                      if (i > 0) const Divider(),
                      Builder(
                        builder: (_) {
                          final p = _plans[i];
                          final unit = p.effectivePoisha(
                            p.perStudentMonthlyPoisha,
                            annual: _isAnnual,
                          );
                          final minFee = p.effectivePoisha(
                            p.minimumMonthlyFeePoisha,
                            annual: _isAnnual,
                          );
                          final computed = unit * _estimatedStudents;
                          final monthlyTotal = computed > minFee
                              ? computed
                              : minFee;
                          return Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 12,
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  isBn ? p.nameBn : p.name,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    color: BrandColors.darkInk,
                                  ),
                                ),
                                Text(
                                  '${MoneyFormatter.formatBdt(monthlyTotal, banglaDigits: isBn, showZeroDecimals: false)}${isBn ? ' / মাস' : ' / mo'}',
                                  style: const TextStyle(
                                    fontFamily: 'monospace',
                                    fontWeight: FontWeight.w800,
                                    color: BrandColors.primaryGreen,
                                  ),
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),

        // 4. FAQ Band (#F9FAFB)
        Container(
          decoration: const BoxDecoration(
            color: BrandColors.surfaceBand,
            border: Border(top: BorderSide(color: BrandColors.borderLight)),
          ),
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 84),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn ? 'সাধারণ জিজ্ঞাসা (FAQ)' : 'FREQUENTLY ASKED QUESTIONS',
                style: const TextStyle(
                  color: BrandColors.primaryGreen,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 1.0,
                ),
              ),
              const SizedBox(height: 12),
              _FaqTile(
                q: isBn
                    ? 'কোনো লুকানো বা অতিরিক্ত মাসিক চার্জ আছে কি?'
                    : 'Are there any hidden monthly charges?',
                a: isBn
                    ? 'না, কোনো গোপন চার্জ নেই। শুধুমাত্র সক্রিয় শিক্ষার্থীর সংখ্যা অনুযায়ী মাসিক সাবস্ক্রিপশন এবং অতিরিক্ত SMS খরচ প্রযোজ্য।'
                    : 'No hidden charges. Billing covers only your per-student subscription tier and pay-as-you-go SMS usage.',
              ),
              const SizedBox(height: 10),
              _FaqTile(
                q: isBn
                    ? 'পরবর্তীতে কি প্ল্যান আপগ্রেড করা যাবে?'
                    : 'Can our institution upgrade plans later?',
                a: isBn
                    ? 'হ্যাঁ, যেকোনো সময় ড্যাশবোর্ড থেকে প্ল্যান আপগ্রেড অনুরোধ পাঠাতে পারবেন; কোনো ডেটা হারানো ছাড়াই নতুন মডিউল সক্রিয় হবে।'
                    : 'Yes. Request a plan upgrade from your admin dashboard at any time—new modules unlock seamlessly without data migration.',
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _BillingPill extends StatelessWidget {
  const _BillingPill({
    required this.label,
    required this.active,
    required this.greenStyle,
    required this.onTap,
  });

  final String label;
  final bool active;
  final bool greenStyle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final bg = active
        ? (greenStyle ? BrandColors.primaryGreen : BrandColors.surfaceWhite)
        : Colors.transparent;
    final fg = active
        ? (greenStyle ? Colors.white : BrandColors.darkInk)
        : BrandColors.textSecondary;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(3),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(3),
          border: active && !greenStyle
              ? Border.all(color: BrandColors.borderLight)
              : null,
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: fg,
          ),
        ),
      ),
    );
  }
}

class _PriceMetaRow extends StatelessWidget {
  const _PriceMetaRow({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          label,
          style: const TextStyle(color: BrandColors.textMuted, fontSize: 12),
        ),
        Text(
          value,
          style: const TextStyle(
            fontFamily: 'monospace',
            color: BrandColors.darkSlate,
            fontSize: 12.5,
            fontWeight: FontWeight.w700,
          ),
        ),
      ],
    );
  }
}

class _FaqTile extends StatelessWidget {
  const _FaqTile({required this.q, required this.a});
  final String q;
  final String a;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
        borderRadius: BorderRadius.circular(4),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            q,
            style: const TextStyle(
              color: BrandColors.darkInk,
              fontSize: 13.5,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            a,
            style: const TextStyle(
              color: BrandColors.textSecondary,
              fontSize: 12.5,
              height: 1.5,
            ),
          ),
        ],
      ),
    );
  }
}
