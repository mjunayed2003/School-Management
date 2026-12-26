import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import '../../core/config/app_config.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/tenancy/tenant_state.dart';
import '../../core/theme/brand_theme.dart';
import '../auth/auth_state.dart';

class _DemoRole {
  const _DemoRole({
    required this.code,
    required this.roleKey,
    required this.roleBn,
    required this.roleEn,
    required this.emailPrefix,
    required this.scopeBn,
    required this.scopeEn,
  });

  final String code;
  final String roleKey;
  final String roleBn;
  final String roleEn;
  final String emailPrefix;
  final String scopeBn;
  final String scopeEn;
}

const List<_DemoRole> _demoRoles = [
  _DemoRole(
    code: '01',
    roleKey: 'PRINCIPAL',
    roleBn: 'অধ্যক্ষ ও প্রধান প্রশাসক',
    roleEn: 'Principal / Institution Admin',
    emailPrefix: 'principal',
    scopeBn:
        'সম্পূর্ণ ড্যাশবোর্ড, শিক্ষক-কর্মচারী উপস্থিতি, আর্থিক প্রতিবেদন ও নোটিশ ব্যবস্থাপনা।',
    scopeEn:
        'Executive analytics, attendance summaries, fee ledgers, staff payroll, and governance.',
  ),
  _DemoRole(
    code: '02',
    roleKey: 'TEACHER',
    roleBn: 'শিক্ষক ও শ্রেণি শিক্ষক',
    roleEn: 'Subject & Class Teacher',
    emailPrefix: 'teacher',
    scopeBn:
        'দৈনিক ক্লাসরুম হাজিরা, পরীক্ষার নম্বর এন্ট্রি, মার্কশিট তৈরি ও ক্লাস রুটিন।',
    scopeEn:
        'Classroom attendance, exam grading, tabulation sheets, and dynamic routines.',
  ),
  _DemoRole(
    code: '03',
    roleKey: 'ACCOUNTANT',
    roleBn: 'হিসাবরক্ষক ও ক্যাশিয়ার',
    roleEn: 'Accountant & Finance Officer',
    emailPrefix: 'accountant',
    scopeBn:
        'কাউন্টার ফি গ্রহণ, অনলাইন পেমেন্ট রিকনসিলিয়েশন, বকেয়া তালিকা ও ব্যালেন্স শিট।',
    scopeEn:
        'Fee invoices, counter receipts, waiver allocation, and double-entry expense vouchers.',
  ),
  _DemoRole(
    code: '04',
    roleKey: 'GUARDIAN',
    roleBn: 'অভিভাবক ও শিক্ষার্থী',
    roleEn: 'Guardian & Student Portal',
    emailPrefix: 'guardian',
    scopeBn:
        'মোবাইল থেকে ফলাফল দেখা, হাজিরা রেকর্ড ও অনলাইন বিকাশ/নগদ ফি পরিশোধ।',
    scopeEn:
        'Result cards, daily arrival logs, online fee payment, and institutional notices.',
  ),
];

/// Exact mobile mirror of web `/demo` (`demo/page.tsx`) with native 1-click sandbox login.
class DemoTab extends ConsumerStatefulWidget {
  const DemoTab({super.key, required this.onNavigateTab});

  final ValueChanged<int> onNavigateTab;

  @override
  ConsumerState<DemoTab> createState() => _DemoTabState();
}

class _DemoTabState extends ConsumerState<DemoTab> {
  String? _launchingRole;
  String? _launchError;

  final _instCtrl = TextEditingController();
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  bool _walkthroughSubmitted = false;

  @override
  void dispose() {
    _instCtrl.dispose();
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    super.dispose();
  }

  Future<void> _launchDemoRole(String roleKey) async {
    setState(() {
      _launchingRole = roleKey;
      _launchError = null;
    });

    final okTenant = await ref.read(tenantProvider.notifier).selectBySlug('demo');
    if (!okTenant) {
      if (mounted) {
        setState(() {
          _launchingRole = null;
          _launchError =
              ref.read(tenantProvider).error ??
              'Could not reach demo server. Start backend or check connection.';
        });
      }
      return;
    }

    final okLogin = await ref.read(authProvider.notifier).demoLogin(roleKey);
    if (!mounted) return;
    setState(() => _launchingRole = null);

    if (okLogin) {
      context.go('/home');
    } else {
      setState(() {
        _launchError = ref.read(authProvider).error ?? 'Demo login failed';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(localeProvider) == AppLanguage.bn;

    return ListView(
      physics: const ClampingScrollPhysics(),
      padding: EdgeInsets.zero,
      children: [
        // 1. Editorial Page Header + Amber Reset Policy Callout
        Container(
          color: BrandColors.surfaceWhite,
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 22),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn ? 'লাইভ স্যান্ডবক্স পরিবেশ' : 'LIVE INTERACTIVE SANDBOX',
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
                    ? 'স্মার্ট এডুকেশন প্ল্যাটফর্ম সরাসরি যাচাই করুন'
                    : 'Evaluate Smart Education Live',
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
                    ? 'ডামি ডেটাসহ ডেমো পোর্টালে অধ্যক্ষ, শিক্ষক, হিসাবরক্ষক ও অভিভাবক হিসেবে লগইন করে প্রতিটি মডিউল নিজে পরীক্ষা করুন।'
                    : 'Sign into the dedicated demo workspace with sample students, timetables, fee ledgers, and grading sheets across all four roles.',
                style: const TextStyle(
                  color: BrandColors.textSecondary,
                  fontSize: 13.5,
                  height: 1.55,
                ),
              ),
              const SizedBox(height: 16),

              // Amber left-bordered Sandbox Policy Box
              Container(
                padding: const EdgeInsets.all(14),
                decoration: const BoxDecoration(
                  color: BrandColors.surfaceBand,
                  border: Border(
                    left: BorderSide(color: Color(0xFFF59E0B), width: 3),
                    top: BorderSide(color: BrandColors.borderLight),
                    right: BorderSide(color: BrandColors.borderLight),
                    bottom: BorderSide(color: BrandColors.borderLight),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isBn
                          ? 'স্যান্ডবক্স ডেটা রিসেট নীতি'
                          : 'Sandbox Data Reset Policy',
                      style: const TextStyle(
                        color: BrandColors.darkInk,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      isBn
                          ? 'ডেমো ডাটাবেজ প্রতি রাতে ০:০০ UTC-তে স্বয়ংক্রিয়ভাবে রিসেট হয়। অনুগ্রহ করে এখানে কোনো আসল এনআইডি বা ব্যক্তিগত তথ্য ইনপুট করবেন না।'
                          : 'Sample data resets automatically every night at 00:00 UTC. Never enter real student PII or personal credentials.',
                      style: const TextStyle(
                        color: BrandColors.textBody,
                        fontSize: 12,
                        height: 1.45,
                      ),
                    ),
                  ],
                ),
              ),

              if (_launchError != null) ...[
                const SizedBox(height: 12),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.red.shade50,
                    border: Border.all(color: Colors.red.shade200),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Text(
                    _launchError!,
                    style: TextStyle(color: Colors.red.shade800, fontSize: 12),
                  ),
                ),
              ],
            ],
          ),
        ),

        // 2. Role Sandbox Cards (#F9FAFB)
        Container(
          decoration: const BoxDecoration(
            color: BrandColors.surfaceBand,
            border: Border.symmetric(
              horizontal: BorderSide(color: BrandColors.borderLight),
            ),
          ),
          padding: const EdgeInsets.fromLTRB(20, 22, 20, 22),
          child: Column(
            children: _demoRoles.map((acc) {
              final email = '${acc.emailPrefix}@demo.${AppConfig.tenantBaseDomain}';
              final busy = _launchingRole == acc.roleKey;
              return Container(
                margin: const EdgeInsets.only(bottom: 14),
                decoration: BoxDecoration(
                  color: BrandColors.surfaceWhite,
                  border: Border.all(color: BrandColors.borderLight),
                  borderRadius: BorderRadius.circular(4),
                ),
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'ROLE ${acc.code}',
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            color: BrandColors.primaryGreen,
                          ),
                        ),
                        Text(
                          isBn ? 'ডামি অ্যাকাউন্ট প্রস্তুত' : 'SANDBOX READY',
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 11,
                            color: BrandColors.textSubtle,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      isBn ? acc.roleBn : acc.roleEn,
                      style: const TextStyle(
                        color: BrandColors.darkInk,
                        fontSize: 16.5,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      isBn ? acc.scopeBn : acc.scopeEn,
                      style: const TextStyle(
                        color: BrandColors.textSecondary,
                        fontSize: 12.5,
                        height: 1.5,
                      ),
                    ),
                    const SizedBox(height: 12),
                    Container(
                      decoration: BoxDecoration(
                        color: BrandColors.surfaceBand,
                        border: Border.all(color: BrandColors.borderLight),
                      ),
                      child: Column(
                        children: [
                          Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 8,
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  isBn ? 'ইউজার আইডি' : 'Demo User',
                                  style: const TextStyle(
                                    color: BrandColors.textMuted,
                                    fontSize: 11.5,
                                  ),
                                ),
                                Flexible(
                                  child: Text(
                                    email,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontFamily: 'monospace',
                                      fontWeight: FontWeight.w700,
                                      fontSize: 11.5,
                                      color: BrandColors.darkInk,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const Divider(),
                          Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 8,
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  isBn ? 'প্রবেশ মাধ্যম' : 'Access',
                                  style: const TextStyle(
                                    color: BrandColors.textMuted,
                                    fontSize: 11.5,
                                  ),
                                ),
                                Text(
                                  isBn
                                      ? 'পাসওয়ার্ড ছাড়াই সরাসরি প্রবেশ'
                                      : 'One-Click Instant Access',
                                  style: const TextStyle(
                                    color: BrandColors.primaryGreen,
                                    fontWeight: FontWeight.w700,
                                    fontSize: 11.5,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),
                    SizedBox(
                      width: double.infinity,
                      height: 42,
                      child: FilledButton(
                        onPressed: _launchingRole != null
                            ? null
                            : () => _launchDemoRole(acc.roleKey),
                        style: FilledButton.styleFrom(
                          backgroundColor: BrandColors.darkSlate,
                        ),
                        child: busy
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
                                    ? 'ডেমো পোর্টালে প্রবেশ করুন  →'
                                    : 'Launch Demo Portal  →',
                              ),
                      ),
                    ),
                  ],
                ),
              );
            }).toList(),
          ),
        ),

        // 3. Guided Walkthrough Form (#FFFFFF)
        Container(
          color: BrandColors.surfaceWhite,
          padding: const EdgeInsets.fromLTRB(20, 26, 20, 84),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn ? 'লাইভ গাইড ও প্রেজেন্টেশন' : '1-ON-1 WALKTHROUGH',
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
                    ? 'প্রতিষ্ঠানের জন্য গাইড ডেমো শিডিউল করুন'
                    : 'Schedule a Guided Walkthrough',
                style: const TextStyle(
                  color: BrandColors.darkInk,
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: BrandColors.surfaceBand,
                  border: Border.all(color: BrandColors.borderLight),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: _walkthroughSubmitted
                    ? Column(
                        children: [
                          Container(
                            width: 40,
                            height: 40,
                            decoration: BoxDecoration(
                              color: BrandColors.primaryGreen,
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: const Icon(
                              Icons.check_rounded,
                              color: Colors.white,
                            ),
                          ),
                          const SizedBox(height: 10),
                          Text(
                            isBn
                                ? 'আপনার অনুরোধ গ্রহণ করা হয়েছে'
                                : 'Walkthrough Request Received',
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              color: BrandColors.darkInk,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            isBn
                                ? 'আমাদের প্রতিনিধি খুব শীঘ্রই কল করে ডেমোর সময় চূড়ান্ত করবেন।'
                                : 'Our solutions team will contact you shortly to confirm your session.',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              fontSize: 12.5,
                              color: BrandColors.textSecondary,
                            ),
                          ),
                        ],
                      )
                    : Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          TextField(
                            controller: _instCtrl,
                            decoration: InputDecoration(
                              isDense: true,
                              labelText: isBn
                                  ? 'প্রতিষ্ঠানের নাম *'
                                  : 'Institution Name *',
                            ),
                          ),
                          const SizedBox(height: 12),
                          TextField(
                            controller: _nameCtrl,
                            decoration: InputDecoration(
                              isDense: true,
                              labelText: isBn ? 'আপনার নাম *' : 'Your Name *',
                            ),
                          ),
                          const SizedBox(height: 12),
                          TextField(
                            controller: _phoneCtrl,
                            keyboardType: TextInputType.phone,
                            decoration: InputDecoration(
                              isDense: true,
                              labelText: isBn
                                  ? 'মোবাইল নম্বর *'
                                  : 'Mobile Number *',
                            ),
                          ),
                          const SizedBox(height: 14),
                          SizedBox(
                            height: 44,
                            child: FilledButton(
                              onPressed: () {
                                if (_instCtrl.text.trim().isEmpty ||
                                    _nameCtrl.text.trim().isEmpty ||
                                    _phoneCtrl.text.trim().isEmpty) {
                                  return;
                                }
                                setState(() => _walkthroughSubmitted = true);
                              },
                              child: Text(
                                isBn
                                    ? 'ডেমো শিডিউল অনুরোধ পাঠান'
                                    : 'Request Guided Demo',
                              ),
                            ),
                          ),
                        ],
                      ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
