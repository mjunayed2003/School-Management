import 'dart:math' as math;
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import '../../../core/theme/brand_theme.dart';
import '../../../core/utils/dhaka_time.dart';
import '../../../core/utils/money_formatter.dart';
import '../../auth/auth_state.dart';
import '../dashboard_state.dart';

String _fmtInt(int n, bool isBn) {
  final formatted = _addCommas(n);
  return isBn ? MoneyFormatter.toBanglaDigits(formatted) : formatted;
}

String _fmtPct(double val, bool isBn) {
  final rounded = val == val.roundToDouble()
      ? val.toInt().toString()
      : val.toStringAsFixed(1);
  return isBn ? MoneyFormatter.toBanglaDigits(rounded) : rounded;
}

String _addCommas(int n) {
  final s = n.abs().toString();
  final buf = StringBuffer();
  for (var i = 0; i < s.length; i++) {
    final posFromRight = s.length - i;
    if (i > 0 && posFromRight % 3 == 0) buf.write(',');
    buf.write(s[i]);
  }
  return n < 0 ? '-$buf' : buf.toString();
}

String _formatYearMonthLabel(String isoMonth, bool isBn) {
  const enMonths = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  const bnMonths = [
    'জানুয়ারি',
    'ফেব্রুয়ারি',
    'মার্চ',
    'এপ্রিল',
    'মে',
    'জুন',
    'জুলাই',
    'আগস্ট',
    'সেপ্টেম্বর',
    'অক্টোবর',
    'নভেম্বর',
    'ডিসেম্বর',
  ];
  final parts = isoMonth.split('-');
  if (parts.length < 2) return isoMonth;
  final year = parts[0];
  final monthNum = int.tryParse(parts[1]) ?? 1;
  final idx = (monthNum - 1).clamp(0, 11);
  final monthLabel = isBn ? bnMonths[idx] : enMonths[idx];
  final yearLabel = isBn ? MoneyFormatter.toBanglaDigits(year) : year;
  return '$monthLabel $yearLabel';
}

const List<BoxShadow> _elevatedCardShadow = [
  BoxShadow(
    color: Color(0x0D0F172A),
    blurRadius: 10,
    offset: Offset(0, 2),
  ),
];

// =============================================================================
// 1. DASHBOARD HERO BANNER (refined mobile-first design matching web features)
// =============================================================================

class DashboardBannerCard extends StatelessWidget {
  const DashboardBannerCard({
    super.key,
    required this.user,
    required this.brandDisplayName,
    required this.activeYearName,
    required this.isBn,
    required this.isRefreshing,
    required this.onRefresh,
  });

  final AuthUser? user;
  final String brandDisplayName;
  final String? activeYearName;
  final bool isBn;
  final bool isRefreshing;
  final VoidCallback onRefresh;

  @override
  Widget build(BuildContext context) {
    final isTeacher = user?.isTeacherOnly ?? false;
    final isPrincipal = user?.isPrincipalOrAdmin ?? false;

    final roleOverline = isPrincipal
        ? (isBn ? 'অধ্যক্ষ / প্রধান শিক্ষক' : 'PRINCIPAL / HEADMASTER')
        : isTeacher
        ? (isBn ? 'শিক্ষক ড্যাশবোর্ড' : 'TEACHER DASHBOARD')
        : (isBn ? 'স্টাফ পোর্টাল' : 'STAFF PORTAL');

    final userName =
        user?.fullName ??
        (isTeacher
            ? (isBn ? 'শিক্ষক' : 'Teacher')
            : (isBn ? 'অধ্যক্ষ' : 'Principal'));

    final activeBranchName =
        user?.activeBranch?.displayName(bangla: isBn) ??
        (isBn ? 'মূল ক্যাম্পাস' : 'Main Campus');

    return Container(
      key: const Key('dashboard_banner_card'),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        borderRadius: BorderRadius.zero,
        border: Border.all(color: BrandColors.borderLight),
        boxShadow: _elevatedCardShadow,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Top emerald accent header strip
          Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 14),
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Color(0xFF1B5E20),
                  Color(0xFF2E7D32),
                  Color(0xFF388E3C),
                ],
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.16),
                        borderRadius: BorderRadius.zero,
                        border: Border.all(
                          color: Colors.white.withValues(alpha: 0.24),
                        ),
                      ),
                      child: Text(
                        roleOverline,
                        style: const TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 0.8,
                          color: Colors.white,
                        ),
                      ),
                    ),
                    const Spacer(),
                    Material(
                      color: Colors.white.withValues(alpha: 0.16),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.zero,
                        side: BorderSide(
                          color: Colors.white.withValues(alpha: 0.24),
                        ),
                      ),
                      child: InkWell(
                        key: const Key('dashboard_refresh_btn'),
                        borderRadius: BorderRadius.zero,
                        onTap: isRefreshing ? null : onRefresh,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 6,
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              if (isRefreshing)
                                const SizedBox(
                                  width: 12,
                                  height: 12,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: Colors.white,
                                  ),
                                )
                              else
                                const Icon(
                                  Icons.refresh_rounded,
                                  size: 14,
                                  color: Colors.white,
                                ),
                              const SizedBox(width: 5),
                              Text(
                                isRefreshing
                                    ? (isBn ? 'আপডেট হচ্ছে' : 'Refreshing')
                                    : (isBn ? 'রিফ্রেশ' : 'Refresh'),
                                style: const TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: Colors.white,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  isBn ? 'স্বাগতম, $userName!' : 'Welcome, $userName!',
                  style: const TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                    color: Colors.white,
                    height: 1.2,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  isTeacher
                      ? (isBn
                            ? '$brandDisplayName — নির্ধারিত শ্রেণি, হাজিরা ও পরীক্ষা।'
                            : '$brandDisplayName — Assigned classes, attendance & exams.')
                      : (isBn
                            ? '$brandDisplayName — একাডেমিক ও প্রশাসনিক সারসংক্ষেপ।'
                            : '$brandDisplayName — Academic & administrative overview.'),
                  style: TextStyle(
                    fontSize: 12,
                    color: Colors.white.withValues(alpha: 0.88),
                    height: 1.35,
                  ),
                ),
              ],
            ),
          ),

          // Quick Actions + Schedule & Session Info
          Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // 2-button quick action row
                Row(
                  children: [
                    if (isTeacher) ...[
                      Expanded(
                        child: _PillActionButton(
                          label: isBn ? 'হাজিরা নিন' : 'Take Attendance',
                          icon: Icons.fact_check_rounded,
                          variant: _ButtonVariant.primary,
                          onTap: () => context.go('/attendance'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: _PillActionButton(
                          label: isBn ? 'আমার উপস্থিতি' : 'My Attendance',
                          icon: Icons.calendar_month_rounded,
                          variant: _ButtonVariant.greenTint,
                          onTap: () => context.go('/dashboard/my-attendance'),
                        ),
                      ),
                    ] else ...[
                      Expanded(
                        child: _PillActionButton(
                          label: isBn ? 'একাডেমিক সেটআপ' : 'Academic Setup',
                          icon: Icons.tune_rounded,
                          variant: _ButtonVariant.primary,
                          onTap: () => context.go('/dashboard/setup'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: _PillActionButton(
                          label: isBn ? 'নতুন ভর্তি' : 'New Admission',
                          icon: Icons.person_add_alt_1_rounded,
                          variant: _ButtonVariant.outline,
                          onTap: () => context.go('/dashboard/admissions'),
                        ),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 12),

                // Compact side-by-side Working Hours & Active Session Strip (4-corner)
                Row(
                  children: [
                    Expanded(
                      child: Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: BrandColors.surfaceBand,
                          borderRadius: BorderRadius.zero,
                          border: Border.all(color: BrandColors.borderLight),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                const Icon(
                                  Icons.schedule_rounded,
                                  size: 14,
                                  color: BrandColors.dashboardGreen,
                                ),
                                const SizedBox(width: 5),
                                Expanded(
                                  child: Text(
                                    isBn ? 'কর্মঘণ্টা' : 'Working Hours',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w600,
                                      color: BrandColors.textMuted,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 5),
                            Text(
                              isBn
                                  ? 'সকাল ৯:০০ – বিকাল ৪:০০'
                                  : '09:00 AM – 04:00 PM',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                                color: BrandColors.darkInk,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              isBn
                                  ? 'ছুটি: শুক্র – শনি'
                                  : 'Weekly Off: Fri – Sat',
                              style: const TextStyle(
                                fontSize: 10,
                                color: BrandColors.textSubtle,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: InkWell(
                        borderRadius: BorderRadius.zero,
                        onTap: () => context.go(
                          isTeacher
                              ? '/dashboard/my-attendance'
                              : '/dashboard/attendance-calendar',
                        ),
                        child: Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: BrandColors.surfaceBand,
                            borderRadius: BorderRadius.zero,
                            border: Border.all(color: BrandColors.borderLight),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  const Icon(
                                    Icons.calendar_today_rounded,
                                    size: 13,
                                    color: BrandColors.dashboardGreen,
                                  ),
                                  const SizedBox(width: 5),
                                  Expanded(
                                    child: Text(
                                      isBn
                                          ? 'শিক্ষাবর্ষ ও শাখা'
                                          : 'Session & Campus',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 10.5,
                                        fontWeight: FontWeight.w600,
                                        color: BrandColors.textMuted,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 5),
                              Text(
                                activeYearName != null
                                    ? '$activeYearName · $activeBranchName'
                                    : activeBranchName,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                  color: BrandColors.darkInk,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                isTeacher
                                    ? (isBn
                                          ? 'আমার ক্যালেন্ডার →'
                                          : 'My Calendar →')
                                    : (isBn ? 'উপস্থিতি →' : 'Attendance →'),
                                style: const TextStyle(
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w700,
                                  color: BrandColors.dashboardGreen,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

enum _ButtonVariant { primary, outline, greenTint }

class _PillActionButton extends StatelessWidget {
  const _PillActionButton({
    required this.label,
    required this.variant,
    required this.onTap,
    this.icon,
  });

  final String label;
  final _ButtonVariant variant;
  final VoidCallback? onTap;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final Color bg;
    final Color fg;
    final Color border;

    switch (variant) {
      case _ButtonVariant.primary:
        bg = BrandColors.dashboardGreen;
        fg = Colors.white;
        border = BrandColors.dashboardGreen;
      case _ButtonVariant.greenTint:
        bg = BrandColors.dashboardGreenTint;
        fg = BrandColors.dashboardGreen;
        border = const Color(0xFFA7F3D0);
      case _ButtonVariant.outline:
        bg = BrandColors.surfaceWhite;
        fg = BrandColors.textBody;
        border = BrandColors.borderButton;
    }

    return Material(
      color: bg,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.zero,
        side: BorderSide(color: border),
      ),
      child: InkWell(
        borderRadius: BorderRadius.zero,
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (icon != null) ...[
                Icon(icon, size: 15, color: fg),
                const SizedBox(width: 6),
              ],
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: fg,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// =============================================================================
// 2. KPI SUMMARY GRID (Responsive 2x2 on phones, 4-col on tablets)
// =============================================================================

class DashboardKpisSection extends StatelessWidget {
  const DashboardKpisSection({
    super.key,
    required this.kpis,
    required this.isTeacher,
    required this.isBn,
  });

  final DashboardKpis kpis;
  final bool isTeacher;
  final bool isBn;

  @override
  Widget build(BuildContext context) {
    if (isTeacher) {
      final teacherCards = [
        _WebKpiCard(
          label: isBn ? 'আমার শিক্ষার্থী' : 'MY STUDENTS',
          value: kpis.loaded
              ? (isBn
                    ? '${_fmtInt(kpis.totalStudents, true)} জন'
                    : _fmtInt(kpis.totalStudents, false))
              : '...',
          subtitle: isBn ? 'ক্লাসের শিক্ষার্থী' : 'Under classes',
          icon: Icons.groups_rounded,
          iconBg: BrandColors.dashboardGreenTint,
          iconColor: BrandColors.dashboardGreen,
          accentColor: BrandColors.dashboardGreen,
          onTap: () => context.go('/dashboard/people'),
        ),
        _WebKpiCard(
          label: isBn ? 'নির্ধারিত শ্রেণি' : 'MY CLASSES',
          value: kpis.loaded
              ? (isBn
                    ? '${_fmtInt(kpis.assignedClassesCount, true)}টি'
                    : _fmtInt(kpis.assignedClassesCount, false))
              : '...',
          subtitle: isBn ? 'নির্ধারিত শ্রেণি' : 'Assigned',
          icon: Icons.school_rounded,
          iconBg: const Color(0xFFEFF6FF),
          iconColor: const Color(0xFF1D4ED8),
          accentColor: const Color(0xFF2563EB),
          onTap: () => context.go('/attendance'),
        ),
        _WebKpiCard(
          label: isBn ? 'নির্ধারিত শাখা' : 'MY SECTIONS',
          value: kpis.loaded
              ? (isBn
                    ? '${_fmtInt(kpis.assignedSectionsCount, true)}টি'
                    : _fmtInt(kpis.assignedSectionsCount, false))
              : '...',
          subtitle: isBn ? 'দৈনিক হাজিরা' : 'Daily roll call',
          icon: Icons.view_list_rounded,
          iconBg: const Color(0xFFFFFBEB),
          iconColor: const Color(0xFFB45309),
          accentColor: const Color(0xFFD97706),
          onTap: () => context.go('/attendance'),
        ),
        _WebKpiCard(
          label: isBn ? 'পরীক্ষা ও নোটিশ' : 'EXAMS & NOTICES',
          value: kpis.loaded
              ? '${_fmtInt(kpis.totalExams, isBn)} / ${_fmtInt(kpis.recentNotices.length, isBn)}'
              : '...',
          subtitle: isBn ? 'নম্বর ও নোটিশ' : 'Marks & alerts',
          icon: Icons.bar_chart_rounded,
          iconBg: const Color(0xFFFAF5FF),
          iconColor: const Color(0xFF7E22CE),
          accentColor: const Color(0xFF7C3AED),
          onTap: () => context.go('/dashboard/exams'),
        ),
      ];

      return Column(
        key: const Key('dashboard_teacher_kpis'),
        children: [
          _KpiGridLayout(cards: teacherCards),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: BrandColors.surfaceWhite,
              border: Border.all(color: BrandColors.borderLight),
              borderRadius: BorderRadius.zero,
              boxShadow: _elevatedCardShadow,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        isBn
                            ? 'আমার নির্ধারিত শ্রেণি ও শাখাসমূহ'
                            : 'My Assigned Classes & Sections',
                        style: const TextStyle(
                          fontSize: 14.5,
                          fontWeight: FontWeight.w800,
                          color: BrandColors.darkInk,
                        ),
                      ),
                    ),
                    InkWell(
                      onTap: () => context.go('/attendance'),
                      child: Text(
                        isBn ? 'হাজিরা নিন →' : 'Take Attendance →',
                        style: const TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: BrandColors.dashboardGreen,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                if (kpis.assignedSections.isEmpty)
                  Text(
                    isBn
                        ? 'এখনও আপনাকে কোনো শ্রেণি বা শাখা নির্ধারণ করা হয়নি। অনুগ্রহ করে অধ্যক্ষের সাথে যোগাযোগ করুন।'
                        : 'No classes or sections have been assigned to you yet. Please contact the Principal.',
                    style: const TextStyle(
                      fontSize: 12,
                      color: BrandColors.textMuted,
                    ),
                  )
                else
                  Column(
                    children: [
                      for (final sec in kpis.assignedSections)
                        Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: BrandColors.surfaceBand,
                            border: Border.all(color: BrandColors.borderLight),
                            borderRadius: BorderRadius.zero,
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      '${isBn ? sec.levelNameBn : sec.levelName} — ${sec.name}',
                                      style: const TextStyle(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w700,
                                        color: BrandColors.darkInk,
                                      ),
                                    ),
                                    if (sec.classTeacherName != null &&
                                        sec.classTeacherName!.isNotEmpty)
                                      Padding(
                                        padding: const EdgeInsets.only(top: 2),
                                        child: Text(
                                          '${isBn ? 'গাইড শিক্ষক:' : 'Guide Teacher:'} ${sec.classTeacherName}',
                                          style: const TextStyle(
                                            fontSize: 11,
                                            color: Color(0xFF4338CA),
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                              OutlinedButton(
                                onPressed: () => context.go('/attendance'),
                                style: OutlinedButton.styleFrom(
                                  visualDensity: VisualDensity.compact,
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 4,
                                  ),
                                ),
                                child: Text(
                                  isBn ? 'হাজিরা' : 'Attendance',
                                  style: const TextStyle(fontSize: 11.5),
                                ),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
              ],
            ),
          ),
        ],
      );
    }

    // Admin / Principal / Staff 4 KPI Cards in crisp 2x2 grid
    final adminCards = [
      _WebKpiCard(
        label: isBn ? 'মোট শিক্ষার্থী' : 'TOTAL STUDENTS',
        value: kpis.loaded
            ? (isBn
                  ? '${_fmtInt(kpis.totalStudents, true)} জন'
                  : _fmtInt(kpis.totalStudents, false))
            : '...',
        subtitle: isBn ? 'সক্রিয় শিক্ষার্থী' : 'Active enrolled',
        icon: Icons.groups_rounded,
        iconBg: BrandColors.dashboardGreenTint,
        iconColor: BrandColors.dashboardGreen,
        accentColor: BrandColors.dashboardGreen,
        onTap: () => context.go('/dashboard/people'),
      ),
      _WebKpiCard(
        label: isBn ? 'শিক্ষক ও স্টাফ' : 'TEACHERS & STAFF',
        value: kpis.loaded
            ? (isBn
                  ? '${_fmtInt(kpis.totalStaff, true)} জন'
                  : _fmtInt(kpis.totalStaff, false))
            : '...',
        subtitle: isBn ? 'শিক্ষক ও কর্মচারী' : 'HR & faculty',
        icon: Icons.school_rounded,
        iconBg: const Color(0xFFECFDF5),
        iconColor: const Color(0xFF059669),
        accentColor: const Color(0xFF059669),
        onTap: () => context.go('/dashboard/hr'),
      ),
      _WebKpiCard(
        label: isBn ? 'ভর্তি চক্র' : 'ADMISSION CYCLES',
        value: kpis.loaded ? _fmtInt(kpis.activeAdmissions, isBn) : '...',
        subtitle: isBn ? 'চলমান ভর্তি' : 'Open cycles',
        icon: Icons.how_to_reg_rounded,
        iconBg: const Color(0xFFFFFBEB),
        iconColor: const Color(0xFFD97706),
        accentColor: const Color(0xFFD97706),
        onTap: () => context.go('/dashboard/admissions'),
      ),
      _WebKpiCard(
        label: isBn ? 'পরীক্ষা ও শাখা' : 'EXAMS & BRANCHES',
        value: kpis.loaded
            ? '${_fmtInt(kpis.totalExams, isBn)} / ${_fmtInt(kpis.branchesCount, isBn)}'
            : '...',
        subtitle: isBn ? 'পরীক্ষা / ক্যাম্পাস' : 'Exams / campuses',
        icon: Icons.bar_chart_rounded,
        iconBg: const Color(0xFFF0F9FF),
        iconColor: const Color(0xFF0284C7),
        accentColor: const Color(0xFF0284C7),
        onTap: () => context.go('/dashboard/exams'),
      ),
    ];

    return KeyedSubtree(
      key: const Key('dashboard_admin_kpis'),
      child: _KpiGridLayout(cards: adminCards),
    );
  }
}

class _KpiGridLayout extends StatelessWidget {
  const _KpiGridLayout({required this.cards});

  final List<Widget> cards;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final cols = constraints.maxWidth >= 720 ? 4 : 2;
        if (cols == 4) {
          return Row(
            children: [
              for (var i = 0; i < cards.length; i++) ...[
                if (i > 0) const SizedBox(width: 10),
                Expanded(child: cards[i]),
              ],
            ],
          );
        }
        return Column(
          children: [
            for (var r = 0; r < cards.length; r += 2) ...[
              if (r > 0) const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: cards[r]),
                  const SizedBox(width: 10),
                  Expanded(
                    child: r + 1 < cards.length
                        ? cards[r + 1]
                        : const SizedBox.shrink(),
                  ),
                ],
              ),
            ],
          ],
        );
      },
    );
  }
}

class _WebKpiCard extends StatelessWidget {
  const _WebKpiCard({
    required this.label,
    required this.value,
    required this.subtitle,
    required this.icon,
    required this.iconBg,
    required this.iconColor,
    required this.accentColor,
    required this.onTap,
  });

  final String label;
  final String value;
  final String subtitle;
  final IconData icon;
  final Color iconBg;
  final Color iconColor;
  final Color accentColor;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        borderRadius: BorderRadius.zero,
        border: Border.all(color: BrandColors.borderLight),
        boxShadow: _elevatedCardShadow,
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(height: 3, color: accentColor.withValues(alpha: 0.85)),
              Padding(
                padding: const EdgeInsets.fromLTRB(13, 12, 12, 13),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            label,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.5,
                              color: BrandColors.textMuted,
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Container(
                          width: 32,
                          height: 32,
                          decoration: BoxDecoration(
                            color: iconBg,
                            borderRadius: BorderRadius.zero,
                          ),
                          child: Icon(icon, size: 17, color: iconColor),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      value,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                        color: BrandColors.darkInk,
                        height: 1.1,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 10.5,
                        color: BrandColors.textSubtle,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// =============================================================================
// 3. ATTENDANCE OVERVIEW SECTION (mirrors `dashboard-attendance-summary.tsx`)
// =============================================================================

class DashboardAttendanceSection extends StatelessWidget {
  const DashboardAttendanceSection({
    super.key,
    required this.dashboardState,
    required this.isPrincipalOrTeacher,
    required this.isBn,
    required this.onScopeChanged,
    required this.onPickDate,
    required this.onStepMonth,
  });

  final DashboardViewState dashboardState;
  final bool isPrincipalOrTeacher;
  final bool isBn;
  final ValueChanged<String> onScopeChanged;
  final VoidCallback onPickDate;
  final ValueChanged<int> onStepMonth;

  @override
  Widget build(BuildContext context) {
    if (!isPrincipalOrTeacher) {
      return _CompactMyStaffAttendanceCard(
        summary: dashboardState.myStaffAttendance,
        isLoading: dashboardState.isLoadingAttendance,
        month: dashboardState.attendanceMonth,
        isBn: isBn,
      );
    }

    final overview = dashboardState.attendanceOverview;
    final scope = dashboardState.attendanceScope;
    final isLoading = dashboardState.isLoadingAttendance;

    return Column(
      key: const Key('dashboard_attendance_overview_section'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Header Card (4-corner)
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            borderRadius: BorderRadius.zero,
            border: Border.all(color: BrandColors.borderLight),
            boxShadow: _elevatedCardShadow,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 34,
                    height: 34,
                    decoration: const BoxDecoration(
                      color: BrandColors.dashboardGreenTint,
                      borderRadius: BorderRadius.zero,
                    ),
                    child: const Icon(
                      Icons.fact_check_rounded,
                      size: 18,
                      color: BrandColors.dashboardGreen,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          isBn
                              ? 'উপস্থিতির সারাংশ (শিক্ষক ও শিক্ষার্থী)'
                              : 'Attendance Overview',
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                            color: BrandColors.darkInk,
                          ),
                        ),
                        Text(
                          isBn
                              ? 'উপস্থিত, অনুপস্থিত, দেরি, ছুটি ও হাফ-ডে হিসাব'
                              : 'Live Teachers & Students breakdown',
                          style: const TextStyle(
                            fontSize: 11,
                            color: BrandColors.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  // Crisp 4-corner Today / This Month toggle
                  Container(
                    decoration: BoxDecoration(
                      color: BrandColors.surfaceWhite,
                      borderRadius: BorderRadius.zero,
                      border: Border.all(color: BrandColors.borderButton),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        _ScopeToggleTab(
                          key: const Key('attendance_scope_today'),
                          label: isBn ? 'আজ' : 'Today',
                          active: scope == 'today',
                          onTap: () => onScopeChanged('today'),
                        ),
                        _ScopeToggleTab(
                          key: const Key('attendance_scope_month'),
                          label: isBn ? 'এই মাস' : 'This Month',
                          active: scope == 'month',
                          onTap: () => onScopeChanged('month'),
                        ),
                      ],
                    ),
                  ),

                  // Date or Month Selector (4-corner)
                  if (scope == 'today')
                    InkWell(
                      borderRadius: BorderRadius.zero,
                      onTap: onPickDate,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 7,
                        ),
                        decoration: BoxDecoration(
                          color: BrandColors.surfaceWhite,
                          borderRadius: BorderRadius.zero,
                          border: Border.all(color: BrandColors.borderButton),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.calendar_today_rounded,
                              size: 13,
                              color: BrandColors.dashboardGreen,
                            ),
                            const SizedBox(width: 6),
                            Text(
                              dashboardState.attendanceDate,
                              style: const TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: BrandColors.darkSlate,
                              ),
                            ),
                          ],
                        ),
                      ),
                    )
                  else
                    Container(
                      decoration: BoxDecoration(
                        color: BrandColors.surfaceWhite,
                        borderRadius: BorderRadius.zero,
                        border: Border.all(color: BrandColors.borderButton),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          InkWell(
                            borderRadius: BorderRadius.zero,
                            onTap: () => onStepMonth(-1),
                            child: const Padding(
                              padding: EdgeInsets.symmetric(
                                horizontal: 7,
                                vertical: 6,
                              ),
                              child: Icon(
                                Icons.chevron_left_rounded,
                                size: 16,
                                color: BrandColors.darkSlate,
                              ),
                            ),
                          ),
                          Text(
                            _formatYearMonthLabel(
                              dashboardState.attendanceMonth,
                              isBn,
                            ),
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: BrandColors.darkSlate,
                            ),
                          ),
                          const SizedBox(width: 4),
                          const Icon(
                            Icons.calendar_today_outlined,
                            size: 12.5,
                            color: BrandColors.dashboardGreen,
                          ),
                          InkWell(
                            borderRadius: BorderRadius.zero,
                            onTap: () => onStepMonth(1),
                            child: const Padding(
                              padding: EdgeInsets.symmetric(
                                horizontal: 7,
                                vertical: 6,
                              ),
                              child: Icon(
                                Icons.chevron_right_rounded,
                                size: 16,
                                color: BrandColors.darkSlate,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),

                  _PillActionButton(
                    label: isBn
                        ? 'উপস্থিতি সেন্টার →'
                        : 'Attendance Center →',
                    variant: _ButtonVariant.primary,
                    onTap: () => context.go('/dashboard/attendance-calendar'),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),

        _AttendanceGroupCard(
          title: isBn ? 'শিক্ষক ও স্টাফ উপস্থিতি' : 'Teachers & Staff Attendance',
          subtitle: isBn
              ? 'শিক্ষক, হিসাবরক্ষক ও গ্রন্থাগারিক'
              : 'Teachers, Accountants & Librarians',
          stats: overview?.teachers ?? const AttendanceGroupOverview(),
          isLoading: isLoading,
          isBn: isBn,
        ),
        const SizedBox(height: 10),
        _AttendanceGroupCard(
          title: isBn ? 'শিক্ষার্থী উপস্থিতি' : 'Students Attendance',
          subtitle: isBn
              ? 'সকল শ্রেণি ও শাখা (দৈনিক)'
              : 'All Classes & Sections (Daily)',
          stats: overview?.students ?? const AttendanceGroupOverview(),
          isLoading: isLoading,
          isBn: isBn,
        ),
      ],
    );
  }
}

class _ScopeToggleTab extends StatelessWidget {
  const _ScopeToggleTab({
    super.key,
    required this.label,
    required this.active,
    required this.onTap,
  });

  final String label;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.zero,
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
        decoration: BoxDecoration(
          color: active ? BrandColors.dashboardGreen : BrandColors.surfaceWhite,
          borderRadius: BorderRadius.zero,
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w700,
            color: active ? Colors.white : BrandColors.textBody,
          ),
        ),
      ),
    );
  }
}

class _AttendanceGroupCard extends StatelessWidget {
  const _AttendanceGroupCard({
    required this.title,
    required this.subtitle,
    required this.stats,
    required this.isLoading,
    required this.isBn,
  });

  final String title;
  final String subtitle;
  final AttendanceGroupOverview stats;
  final bool isLoading;
  final bool isBn;

  @override
  Widget build(BuildContext context) {
    final total = stats.eligibleCount > 0 ? stats.eligibleCount : 1;

    final metrics = [
      (
        label: isBn ? 'উপস্থিত' : 'PRESENT',
        count: stats.presentCount,
        pct: stats.presentPercentage,
        borderColor: BrandColors.dashboardGreen,
        bgColor: const Color(0xFFF1F9F2),
        textColor: BrandColors.dashboardGreen,
      ),
      (
        label: isBn ? 'অনুপস্থিত' : 'ABSENT',
        count: stats.absentCount,
        pct: stats.absentPercentage,
        borderColor: const Color(0xFFE11D48),
        bgColor: const Color(0xFFFFF1F2),
        textColor: const Color(0xFFBE123C),
      ),
      (
        label: isBn ? 'দেরি' : 'LATE',
        count: stats.lateCount,
        pct: stats.latePercentage,
        borderColor: const Color(0xFFF59E0B),
        bgColor: const Color(0xFFFFFBEB),
        textColor: const Color(0xFFB45309),
      ),
      (
        label: isBn ? 'ছুটি' : 'LEAVE',
        count: stats.leaveCount,
        pct: stats.leavePercentage,
        borderColor: const Color(0xFF7C3AED),
        bgColor: const Color(0xFFF5F3FF),
        textColor: const Color(0xFF6D28D9),
      ),
      (
        label: isBn ? 'হাফ ডে' : 'HALF DAY',
        count: stats.halfDayCount,
        pct: stats.halfDayPercentage,
        borderColor: const Color(0xFF0284C7),
        bgColor: const Color(0xFFF0F9FF),
        textColor: const Color(0xFF0369A1),
      ),
    ];

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        borderRadius: BorderRadius.zero,
        border: Border.all(color: BrandColors.borderLight),
        boxShadow: _elevatedCardShadow,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                        color: BrandColors.darkInk,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: const TextStyle(
                        fontSize: 11,
                        color: BrandColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    isLoading
                        ? '…'
                        : '${_fmtPct(stats.attendancePercentage, isBn)}%',
                    style: const TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w900,
                      color: BrandColors.dashboardGreen,
                      height: 1,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    isBn ? 'উপস্থিতির হার' : 'ATTENDANCE RATE',
                    style: const TextStyle(
                      fontSize: 9.5,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.5,
                      color: BrandColors.textSubtle,
                    ),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Crisp 4-corner stacked progress bar
          ClipRect(
            child: SizedBox(
              height: 9,
              child: DecoratedBox(
                decoration: const BoxDecoration(color: Color(0xFFF1F5F9)),
                child: stats.eligibleCount > 0
                    ? Row(
                        children: [
                          if (stats.presentCount > 0)
                            Expanded(
                              flex: stats.presentCount,
                              child: Container(
                                color: BrandColors.dashboardGreen,
                              ),
                            ),
                          if (stats.lateCount > 0)
                            Expanded(
                              flex: stats.lateCount,
                              child: Container(color: const Color(0xFFF59E0B)),
                            ),
                          if (stats.halfDayCount > 0)
                            Expanded(
                              flex: stats.halfDayCount,
                              child: Container(color: const Color(0xFF0EA5E9)),
                            ),
                          if (stats.leaveCount > 0)
                            Expanded(
                              flex: stats.leaveCount,
                              child: Container(color: const Color(0xFF8B5CF6)),
                            ),
                          if (stats.absentCount > 0)
                            Expanded(
                              flex: stats.absentCount,
                              child: Container(color: const Color(0xFFF43F5E)),
                            ),
                          if (total >
                              stats.presentCount +
                                  stats.lateCount +
                                  stats.halfDayCount +
                                  stats.leaveCount +
                                  stats.absentCount)
                            Expanded(
                              flex:
                                  total -
                                  (stats.presentCount +
                                      stats.lateCount +
                                      stats.halfDayCount +
                                      stats.leaveCount +
                                      stats.absentCount),
                              child: const SizedBox.shrink(),
                            ),
                        ],
                      )
                    : const SizedBox.expand(),
              ),
            ),
          ),
          const SizedBox(height: 7),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '${isBn ? 'মোট রেকর্ড' : 'Total Marked'}: ${_fmtInt(stats.totalMarked, isBn)}',
                style: const TextStyle(
                  fontSize: 11,
                  color: BrandColors.textMuted,
                  fontWeight: FontWeight.w600,
                ),
              ),
              Text(
                '${isBn ? 'অনুপস্থিতির হার' : 'Absent Rate'}: ${_fmtPct(stats.absentPercentage, isBn)}%',
                style: const TextStyle(
                  fontSize: 11,
                  color: Color(0xFFBE123C),
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // 2-column crisp rounded breakdown tiles
          Column(
            children: [
              for (var row = 0; row < metrics.length; row += 2) ...[
                if (row > 0) const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: _AttendanceStatusTile(
                        label: metrics[row].label,
                        countText: isLoading
                            ? '–'
                            : _fmtInt(metrics[row].count, isBn),
                        pctText: isLoading
                            ? '–'
                            : '${_fmtPct(metrics[row].pct, isBn)}%',
                        borderColor: metrics[row].borderColor,
                        bgColor: metrics[row].bgColor,
                        textColor: metrics[row].textColor,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: row + 1 < metrics.length
                          ? _AttendanceStatusTile(
                              label: metrics[row + 1].label,
                              countText: isLoading
                                  ? '–'
                                  : _fmtInt(metrics[row + 1].count, isBn),
                              pctText: isLoading
                                  ? '–'
                                  : '${_fmtPct(metrics[row + 1].pct, isBn)}%',
                              borderColor: metrics[row + 1].borderColor,
                              bgColor: metrics[row + 1].bgColor,
                              textColor: metrics[row + 1].textColor,
                            )
                          : const SizedBox.shrink(),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }
}

class _AttendanceStatusTile extends StatelessWidget {
  const _AttendanceStatusTile({
    required this.label,
    required this.countText,
    required this.pctText,
    required this.borderColor,
    required this.bgColor,
    required this.textColor,
  });

  final String label;
  final String countText;
  final String pctText;
  final Color borderColor;
  final Color bgColor;
  final Color textColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.zero,
        border: Border.all(color: BrandColors.borderLight),
      ),
      child: IntrinsicHeight(
        child: Row(
          children: [
            Container(width: 3.5, color: borderColor),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 9,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 9.5,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.4,
                        color: BrandColors.textMuted,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.baseline,
                      textBaseline: TextBaseline.alphabetic,
                      children: [
                        Text(
                          countText,
                          style: TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w800,
                            color: textColor,
                            height: 1.1,
                          ),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          pctText,
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: BrandColors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CompactMyStaffAttendanceCard extends StatelessWidget {
  const _CompactMyStaffAttendanceCard({
    required this.summary,
    required this.isLoading,
    required this.month,
    required this.isBn,
  });

  final MyStaffAttendanceSummary? summary;
  final bool isLoading;
  final String month;
  final bool isBn;

  @override
  Widget build(BuildContext context) {
    final s = summary ?? const MyStaffAttendanceSummary();
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
        borderRadius: BorderRadius.zero,
        boxShadow: _elevatedCardShadow,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    isBn ? 'আমার উপস্থিতি সারাংশ' : 'My Attendance Summary',
                    style: const TextStyle(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w800,
                      color: BrandColors.darkInk,
                    ),
                  ),
                  Text(
                    _formatYearMonthLabel(month, isBn),
                    style: const TextStyle(
                      fontSize: 11,
                      color: BrandColors.textMuted,
                    ),
                  ),
                ],
              ),
              Text(
                isLoading
                    ? '…'
                    : '${_fmtPct(s.attendancePercentage, isBn)}%',
                style: const TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w900,
                  color: BrandColors.dashboardGreen,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              _MiniPill(
                label: isBn ? 'উপস্থিত' : 'Present',
                value: _fmtInt(s.presentDays, isBn),
                color: BrandColors.dashboardGreen,
              ),
              _MiniPill(
                label: isBn ? 'দেরি' : 'Late',
                value: _fmtInt(s.lateDays, isBn),
                color: const Color(0xFFB45309),
              ),
              _MiniPill(
                label: isBn ? 'ছুটি' : 'Leave',
                value: _fmtInt(s.onLeaveDays, isBn),
                color: const Color(0xFF6D28D9),
              ),
              _MiniPill(
                label: isBn ? 'অনুপস্থিত' : 'Absent',
                value: _fmtInt(s.absentDays, isBn),
                color: const Color(0xFFBE123C),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Align(
            alignment: Alignment.centerRight,
            child: InkWell(
              onTap: () => context.go('/dashboard/my-attendance'),
              child: Text(
                isBn ? 'বিস্তারিত ক্যালেন্ডার →' : 'Open My Calendar →',
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: BrandColors.dashboardGreen,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _MiniPill extends StatelessWidget {
  const _MiniPill({
    required this.label,
    required this.value,
    required this.color,
  });

  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: BrandColors.surfaceBand,
        border: Border.all(color: BrandColors.borderLight),
        borderRadius: BorderRadius.zero,
      ),
      child: Text(
        '$label: $value',
        style: TextStyle(
          fontSize: 11.5,
          fontWeight: FontWeight.w700,
          color: color,
        ),
      ),
    );
  }
}

// =============================================================================
// 4. ANALYTICS ROW (Dual Donut Charts, Ranked Sections, 8-bar Activity Chart)
// =============================================================================

class _DonutSegment {
  const _DonutSegment({
    required this.labelEn,
    required this.labelBn,
    required this.value,
    required this.color,
  });

  final String labelEn;
  final String labelBn;
  final int value;
  final Color color;
}

class _DonutChartPainter extends CustomPainter {
  _DonutChartPainter({required this.segments});

  final List<_DonutSegment> segments;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    const strokeWidth = 16.0;
    final radius = (math.min(size.width, size.height) - strokeWidth) / 2;
    final rect = Rect.fromCircle(center: center, radius: radius);

    final trackPaint = Paint()
      ..color = const Color(0xFFF1F5F9)
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth;
    canvas.drawCircle(center, radius, trackPaint);

    final total = segments.fold<int>(0, (acc, s) => acc + s.value);
    if (total <= 0) return;

    var startAngle = -math.pi / 2;
    for (final seg in segments) {
      if (seg.value <= 0) continue;
      final sweep = (seg.value / total) * 2 * math.pi;
      final segPaint = Paint()
        ..color = seg.color
        ..style = PaintingStyle.stroke
        ..strokeWidth = strokeWidth
        ..strokeCap = StrokeCap.butt;
      canvas.drawArc(rect, startAngle, sweep, false, segPaint);
      startAngle += sweep;
    }
  }

  @override
  bool shouldRepaint(covariant _DonutChartPainter oldDelegate) =>
      oldDelegate.segments != segments;
}

class DashboardAnalyticsSection extends StatelessWidget {
  const DashboardAnalyticsSection({
    super.key,
    required this.kpis,
    required this.isBn,
  });

  final DashboardKpis kpis;
  final bool isBn;

  @override
  Widget build(BuildContext context) {
    final peopleSegments = [
      _DonutSegment(
        labelEn: 'Students',
        labelBn: 'শিক্ষার্থী',
        value: kpis.totalStudents,
        color: BrandColors.dashboardGreen,
      ),
      _DonutSegment(
        labelEn: 'Staff',
        labelBn: 'শিক্ষক ও স্টাফ',
        value: kpis.totalStaff,
        color: const Color(0xFF43A047),
      ),
      _DonutSegment(
        labelEn: 'Admissions',
        labelBn: 'ভর্তি চক্র',
        value: kpis.activeAdmissions,
        color: const Color(0xFFF59E0B),
      ),
    ];
    final peopleTotal = kpis.totalStudents + kpis.totalStaff;

    final academicSegments = [
      _DonutSegment(
        labelEn: 'Classes',
        labelBn: 'শ্রেণি',
        value: kpis.assignedClassesCount,
        color: const Color(0xFF2563EB),
      ),
      _DonutSegment(
        labelEn: 'Sections',
        labelBn: 'শাখা',
        value: kpis.assignedSectionsCount,
        color: const Color(0xFF16A34A),
      ),
      _DonutSegment(
        labelEn: 'Exams',
        labelBn: 'পরীক্ষা',
        value: kpis.totalExams,
        color: const Color(0xFFEA6A20),
      ),
      _DonutSegment(
        labelEn: 'Notices',
        labelBn: 'নোটিশ',
        value: kpis.recentNotices.length,
        color: const Color(0xFF8B5CF6),
      ),
    ];
    final academicTotal =
        kpis.assignedClassesCount +
        kpis.assignedSectionsCount +
        kpis.totalExams +
        kpis.recentNotices.length;

    final metricsBars = [
      (en: 'Students', bn: 'শিক্ষার্থী', value: kpis.totalStudents),
      (en: 'Staff', bn: 'স্টাফ', value: kpis.totalStaff),
      (en: 'Classes', bn: 'শ্রেণি', value: kpis.assignedClassesCount),
      (en: 'Sections', bn: 'শাখা', value: kpis.assignedSectionsCount),
      (en: 'Admit', bn: 'ভর্তি', value: kpis.activeAdmissions),
      (en: 'Exams', bn: 'পরীক্ষা', value: kpis.totalExams),
      (en: 'Notices', bn: 'নোটিশ', value: kpis.recentNotices.length),
      (en: 'Branch', bn: 'ক্যাম্পাস', value: kpis.branchesCount),
    ];
    final maxBarVal = metricsBars.fold<int>(
      1,
      (m, item) => item.value > m ? item.value : m,
    );
    final topSections = kpis.assignedSections.take(5).toList();

    return Column(
      key: const Key('dashboard_analytics_section'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _DonutAnalyticsCard(
          title: isBn ? 'ক্যাম্পাস সদস্য পরিসংখ্যান' : 'Campus People Status',
          subtitle: kpis.activeYearName != null
              ? (isBn
                    ? '${kpis.activeYearName} শিক্ষাবর্ষের লাইভ হিসাব'
                    : 'Live count for ${kpis.activeYearName}')
              : (isBn
                    ? 'প্রতিষ্ঠানের লাইভ পরিসংখ্যান'
                    : 'Live institutional count'),
          actionLabel: isBn ? 'তালিকা' : 'Directory',
          onAction: () => context.go('/dashboard/people'),
          centerValue: kpis.loaded ? _fmtInt(peopleTotal, isBn) : '...',
          centerLabel: isBn ? 'মোট সদস্য' : 'Total People',
          segments: peopleSegments,
          loaded: kpis.loaded,
          isBn: isBn,
        ),
        const SizedBox(height: 12),

        _DonutAnalyticsCard(
          title: isBn ? 'একাডেমিক কার্যক্রম' : 'Academic Breakdown',
          subtitle: isBn
              ? 'শ্রেণি, শাখা, পরীক্ষা ও নোটিশ'
              : 'Classes, sections, exams & notices',
          actionLabel: isBn ? 'উপস্থিতি' : 'Attendance',
          onAction: () => context.go('/dashboard/attendance-calendar'),
          centerValue: kpis.loaded ? _fmtInt(academicTotal, isBn) : '...',
          centerLabel: isBn ? 'মোট কার্যক্রম' : 'Active Items',
          segments: academicSegments,
          loaded: kpis.loaded,
          isBn: isBn,
        ),
        const SizedBox(height: 12),

        // Ranked Active Classes & Sections Card (4-corner)
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
            borderRadius: BorderRadius.zero,
            boxShadow: _elevatedCardShadow,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          isBn
                              ? 'সক্রিয় শ্রেণি ও শাখা'
                              : 'Active Classes & Sections',
                          style: const TextStyle(
                            fontSize: 14.5,
                            fontWeight: FontWeight.w800,
                            color: BrandColors.darkInk,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          isBn
                              ? 'শ্রেণি শিক্ষক ও দৈনিক হাজিরা'
                              : 'Class teachers & daily attendance',
                          style: const TextStyle(
                            fontSize: 11,
                            color: BrandColors.textSubtle,
                          ),
                        ),
                      ],
                    ),
                  ),
                  InkWell(
                    onTap: () => context.go('/attendance'),
                    child: Text(
                      isBn ? 'সব' : 'All',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: BrandColors.dashboardGreen,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              if (topSections.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  child: Center(
                    child: Column(
                      children: [
                        Text(
                          isBn
                              ? 'এখনও কোনো একাডেমিক শাখা সেটআপ করা হয়নি।'
                              : 'No academic sections configured yet.',
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 12,
                            color: BrandColors.textSubtle,
                          ),
                        ),
                        const SizedBox(height: 10),
                        _PillActionButton(
                          label: isBn
                              ? 'শ্রেণি সেটআপ করুন →'
                              : 'Setup Classes →',
                          variant: _ButtonVariant.greenTint,
                          onTap: () => context.go('/dashboard/setup'),
                        ),
                      ],
                    ),
                  ),
                )
              else
                Column(
                  children: [
                    for (var i = 0; i < topSections.length; i++) ...[
                      if (i > 0) const Divider(),
                      InkWell(
                        onTap: () => context.go('/attendance'),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 9),
                          child: Row(
                            children: [
                              Container(
                                width: 26,
                                height: 26,
                                alignment: Alignment.center,
                                decoration: const BoxDecoration(
                                  color: BrandColors.dashboardGreenTint,
                                  borderRadius: BorderRadius.zero,
                                ),
                                child: Text(
                                  '#${i + 1}',
                                  style: const TextStyle(
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w800,
                                    color: BrandColors.dashboardGreen,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      '${isBn ? topSections[i].levelNameBn : topSections[i].levelName} — ${topSections[i].name}',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w700,
                                        color: BrandColors.darkInk,
                                      ),
                                    ),
                                    Text(
                                      topSections[i].classTeacherName != null &&
                                              topSections[i]
                                                  .classTeacherName!
                                                  .isNotEmpty
                                          ? '${isBn ? 'শিক্ষক:' : 'Teacher:'} ${topSections[i].classTeacherName}'
                                          : (isBn
                                                ? 'সক্রিয় শাখা'
                                                : 'Active section'),
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 11,
                                        color: BrandColors.textSubtle,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              Text(
                                isBn ? 'খুলুন →' : 'Open →',
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                  color: BrandColors.dashboardGreen,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Campus Activity Overview 8-Bar Chart (4-corner)
        Container(
          key: const Key('dashboard_activity_bar_chart'),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
            borderRadius: BorderRadius.zero,
            boxShadow: _elevatedCardShadow,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                spacing: 8,
                runSpacing: 6,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Text(
                    isBn
                        ? 'ক্যাম্পাস কার্যক্রম ওভারভিউ'
                        : 'Campus Activity Overview',
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: BrandColors.darkInk,
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 9,
                      vertical: 3,
                    ),
                    decoration: BoxDecoration(
                      color: BrandColors.dashboardGreenTint,
                      borderRadius: BorderRadius.zero,
                      border: Border.all(
                        color: BrandColors.dashboardGreen.withValues(
                          alpha: 0.28,
                        ),
                      ),
                    ),
                    child: Text(
                      isBn
                          ? '${_fmtInt(kpis.totalStudents, true)} শিক্ষার্থী · ${_fmtInt(kpis.totalStaff, true)} স্টাফ'
                          : '${_fmtInt(kpis.totalStudents, false)} students · ${_fmtInt(kpis.totalStaff, false)} staff',
                      style: const TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w700,
                        color: BrandColors.dashboardGreen,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                isBn
                    ? 'একাডেমিক, ভর্তি, পরীক্ষা এবং স্টাফ কার্যক্রমের লাইভ পরিসংখ্যান'
                    : 'Live institutional distribution across academics, admissions, exams, and staff',
                style: const TextStyle(
                  fontSize: 11.5,
                  color: BrandColors.textSubtle,
                ),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  _PillActionButton(
                    label: isBn ? 'স্টাফ উপস্থিতি' : 'Staff Attendance',
                    variant: _ButtonVariant.greenTint,
                    onTap: () => context.go('/dashboard/attendance-calendar'),
                  ),
                  _PillActionButton(
                    label: isBn ? 'পূর্ণ রিপোর্ট →' : 'Full reports →',
                    variant: _ButtonVariant.greenTint,
                    onTap: () => context.go('/dashboard/reports'),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              SizedBox(
                height: 158,
                child: Stack(
                  children: [
                    Positioned.fill(
                      top: 22,
                      bottom: 24,
                      child: CustomPaint(
                        painter: _DashedGridlinesPainter(),
                      ),
                    ),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: metricsBars.map((bar) {
                        final pct = bar.value > 0
                            ? math.max(0.12, bar.value / maxBarVal)
                            : 0.05;
                        return Expanded(
                          child: Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 2.5,
                            ),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.end,
                              children: [
                                Text(
                                  kpis.loaded ? _fmtInt(bar.value, isBn) : '·',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w700,
                                    color: BrandColors.textSecondary,
                                  ),
                                ),
                                const SizedBox(height: 5),
                                SizedBox(
                                  height: 104,
                                  child: Align(
                                    alignment: Alignment.bottomCenter,
                                    child: FractionallySizedBox(
                                      heightFactor: pct.clamp(0.05, 1.0),
                                      widthFactor: 0.72,
                                      child: Container(
                                        decoration: BoxDecoration(
                                          borderRadius: BorderRadius.zero,
                                          gradient: bar.value > 0
                                              ? const LinearGradient(
                                                  begin: Alignment.bottomCenter,
                                                  end: Alignment.topCenter,
                                                  colors: [
                                                    BrandColors.dashboardGreen,
                                                    Color(0xFF4CAF50),
                                                  ],
                                                )
                                              : null,
                                          color: bar.value > 0
                                              ? null
                                              : const Color(0xFFD1FAE5),
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  isBn ? bar.bn : bar.en,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(
                                    fontSize: 9.5,
                                    fontWeight: FontWeight.w600,
                                    color: BrandColors.textMuted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      }).toList(),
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

class _DonutAnalyticsCard extends StatelessWidget {
  const _DonutAnalyticsCard({
    required this.title,
    required this.subtitle,
    required this.actionLabel,
    required this.onAction,
    required this.centerValue,
    required this.centerLabel,
    required this.segments,
    required this.loaded,
    required this.isBn,
  });

  final String title;
  final String subtitle;
  final String actionLabel;
  final VoidCallback onAction;
  final String centerValue;
  final String centerLabel;
  final List<_DonutSegment> segments;
  final bool loaded;
  final bool isBn;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
        borderRadius: BorderRadius.zero,
        boxShadow: _elevatedCardShadow,
      ),
      child: Column(
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w800,
                        color: BrandColors.darkInk,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: const TextStyle(
                        fontSize: 11,
                        color: BrandColors.textSubtle,
                      ),
                    ),
                  ],
                ),
              ),
              InkWell(
                onTap: onAction,
                child: Text(
                  actionLabel,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: BrandColors.dashboardGreen,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          SizedBox(
            width: 140,
            height: 140,
            child: Stack(
              alignment: Alignment.center,
              children: [
                CustomPaint(
                  size: const Size(140, 140),
                  painter: _DonutChartPainter(segments: segments),
                ),
                Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      centerValue,
                      style: const TextStyle(
                        fontSize: 21,
                        fontWeight: FontWeight.w800,
                        color: BrandColors.darkInk,
                        height: 1,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      centerLabel,
                      style: const TextStyle(
                        fontSize: 10.5,
                        color: BrandColors.textSubtle,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          const Divider(),
          const SizedBox(height: 12),
          if (segments.length == 4)
            Column(
              children: [
                for (var r = 0; r < 4; r += 2) ...[
                  if (r > 0) const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(child: _legendItem(segments[r])),
                      Expanded(child: _legendItem(segments[r + 1])),
                    ],
                  ),
                ],
              ],
            )
          else
            Row(
              children: segments
                  .map((seg) => Expanded(child: _legendItem(seg)))
                  .toList(),
            ),
        ],
      ),
    );
  }

  Widget _legendItem(_DonutSegment seg) {
    return Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 8,
              height: 8,
              color: seg.color,
            ),
            const SizedBox(width: 5),
            Flexible(
              child: Text(
                isBn ? seg.labelBn : seg.labelEn,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 11,
                  color: BrandColors.textMuted,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 3),
        Text(
          loaded ? _fmtInt(seg.value, isBn) : '·',
          style: const TextStyle(
            fontSize: 12.5,
            fontWeight: FontWeight.w800,
            color: BrandColors.darkInk,
          ),
        ),
      ],
    );
  }
}

class _DashedGridlinesPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final dashedPaint = Paint()
      ..color = const Color(0xFFF1F5F9)
      ..strokeWidth = 1;
    final basePaint = Paint()
      ..color = const Color(0xFFE2E8F0)
      ..strokeWidth = 1;

    for (var i = 0; i < 4; i++) {
      final y = (size.height / 3) * i;
      if (i == 3) {
        canvas.drawLine(Offset(0, y), Offset(size.width, y), basePaint);
      } else {
        var x = 0.0;
        while (x < size.width) {
          canvas.drawLine(
            Offset(x, y),
            Offset(math.min(x + 4, size.width), y),
            dashedPaint,
          );
          x += 7;
        }
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

// =============================================================================
// 5. CORE MANAGEMENT MODULES — RESPONSIVE COMPACT BOX GRID
//    (2 boxes/row on <340dp, 3 boxes/row on phones, 4 boxes/row on tablets)
// =============================================================================

class _CuratedModuleSpec {
  const _CuratedModuleSpec({
    required this.route,
    required this.icon,
    required this.iconBg,
    required this.iconColor,
    required this.titleEn,
    required this.titleBn,
    required this.shortEn,
    required this.shortBn,
  });

  final String route;
  final IconData icon;
  final Color iconBg;
  final Color iconColor;
  final String titleEn;
  final String titleBn;
  final String shortEn;
  final String shortBn;
}

const List<_CuratedModuleSpec> _adminCoreModules = [
  _CuratedModuleSpec(
    route: '/dashboard/setup',
    icon: Icons.tune_rounded,
    iconBg: BrandColors.dashboardGreenTint,
    iconColor: BrandColors.dashboardGreen,
    titleEn: 'Setup & Curriculum',
    titleBn: 'সেটআপ ও কারিকুলাম',
    shortEn: 'Setup',
    shortBn: 'সেটআপ',
  ),
  _CuratedModuleSpec(
    route: '/dashboard/admissions',
    icon: Icons.how_to_reg_rounded,
    iconBg: Color(0xFFFFFBEB),
    iconColor: Color(0xFFD97706),
    titleEn: 'Admissions',
    titleBn: 'ভর্তি ও শিক্ষার্থী',
    shortEn: 'Admissions',
    shortBn: 'ভর্তি',
  ),
  _CuratedModuleSpec(
    route: '/dashboard/attendance-calendar',
    icon: Icons.fact_check_rounded,
    iconBg: Color(0xFFECFDF5),
    iconColor: Color(0xFF059669),
    titleEn: 'Daily Attendance',
    titleBn: 'দৈনিক উপস্থিতি',
    shortEn: 'Attendance',
    shortBn: 'উপস্থিতি',
  ),
  _CuratedModuleSpec(
    route: '/fees',
    icon: Icons.account_balance_wallet_rounded,
    iconBg: Color(0xFFF0F9FF),
    iconColor: Color(0xFF0284C7),
    titleEn: 'Finance & Fees',
    titleBn: 'হিসাব ও ফি',
    shortEn: 'Finance',
    shortBn: 'হিসাব ও ফি',
  ),
  _CuratedModuleSpec(
    route: '/dashboard/exams',
    icon: Icons.bar_chart_rounded,
    iconBg: Color(0xFFF5F3FF),
    iconColor: Color(0xFF7C3AED),
    titleEn: 'Exams & Results',
    titleBn: 'পরীক্ষা ও ফলাফল',
    shortEn: 'Exams',
    shortBn: 'পরীক্ষা',
  ),
  _CuratedModuleSpec(
    route: '/dashboard/accounting',
    icon: Icons.menu_book_rounded,
    iconBg: Color(0xFFF0FDFA),
    iconColor: Color(0xFF0F766E),
    titleEn: 'Accounting',
    titleBn: 'অ্যাকাউন্টিং',
    shortEn: 'Accounting',
    shortBn: 'খতিয়ান',
  ),
  _CuratedModuleSpec(
    route: '/dashboard/payroll',
    icon: Icons.payments_rounded,
    iconBg: Color(0xFFEEF2FF),
    iconColor: Color(0xFF4F46E5),
    titleEn: 'Payroll',
    titleBn: 'বেতন ও পেরোল',
    shortEn: 'Payroll',
    shortBn: 'পেরোল',
  ),
  _CuratedModuleSpec(
    route: '/dashboard/library',
    icon: Icons.local_library_rounded,
    iconBg: Color(0xFFFFF1F2),
    iconColor: Color(0xFFE11D48),
    titleEn: 'Library',
    titleBn: 'লাইব্রেরি ও বই',
    shortEn: 'Library',
    shortBn: 'লাইব্রেরি',
  ),
  _CuratedModuleSpec(
    route: '/dashboard/transport',
    icon: Icons.directions_bus_rounded,
    iconBg: Color(0xFFFFF7ED),
    iconColor: Color(0xFFEA580C),
    titleEn: 'Transport & GPS',
    titleBn: 'পরিবহন ও জিপিএস',
    shortEn: 'Transport',
    shortBn: 'পরিবহন',
  ),
  _CuratedModuleSpec(
    route: '/dashboard/inventory',
    icon: Icons.inventory_2_rounded,
    iconBg: Color(0xFFECFEFF),
    iconColor: Color(0xFF0891B2),
    titleEn: 'Inventory',
    titleBn: 'ইনভেন্টরি ও স্টোর',
    shortEn: 'Inventory',
    shortBn: 'স্টোর',
  ),
  _CuratedModuleSpec(
    route: '/dashboard/canteen',
    icon: Icons.restaurant_rounded,
    iconBg: Color(0xFFF7FEE7),
    iconColor: Color(0xFF4D7C0F),
    titleEn: 'Canteen POS',
    titleBn: 'ক্যান্টিন পিওএস',
    shortEn: 'Canteen',
    shortBn: 'ক্যান্টিন',
  ),
  _CuratedModuleSpec(
    route: '/dashboard/cms',
    icon: Icons.web_rounded,
    iconBg: Color(0xFFF1F5F9),
    iconColor: Color(0xFF334155),
    titleEn: 'Website CMS',
    titleBn: 'ওয়েবসাইট সিএমএস',
    shortEn: 'CMS',
    shortBn: 'সিএমএস',
  ),
];

const List<_CuratedModuleSpec> _teacherWorkspaceModules = [
  _CuratedModuleSpec(
    route: '/attendance',
    icon: Icons.fact_check_rounded,
    iconBg: BrandColors.dashboardGreenTint,
    iconColor: BrandColors.dashboardGreen,
    titleEn: 'Daily Attendance',
    titleBn: 'দৈনিক উপস্থিতি',
    shortEn: 'Attendance',
    shortBn: 'উপস্থিতি',
  ),
  _CuratedModuleSpec(
    route: '/dashboard/people',
    icon: Icons.groups_rounded,
    iconBg: Color(0xFFF0F9FF),
    iconColor: Color(0xFF0284C7),
    titleEn: 'My Students',
    titleBn: 'আমার শিক্ষার্থী',
    shortEn: 'Students',
    shortBn: 'শিক্ষার্থী',
  ),
  _CuratedModuleSpec(
    route: '/dashboard/exams',
    icon: Icons.bar_chart_rounded,
    iconBg: Color(0xFFF5F3FF),
    iconColor: Color(0xFF7C3AED),
    titleEn: 'Exams & Marks',
    titleBn: 'পরীক্ষা ও নম্বর',
    shortEn: 'Exams',
    shortBn: 'পরীক্ষা',
  ),
  _CuratedModuleSpec(
    route: '/dashboard/courses',
    icon: Icons.cast_for_education_rounded,
    iconBg: Color(0xFFEEF2FF),
    iconColor: Color(0xFF4F46E5),
    titleEn: 'LMS & Courses',
    titleBn: 'এলএমএস ও কোর্স',
    shortEn: 'Courses',
    shortBn: 'কোর্স',
  ),
  _CuratedModuleSpec(
    route: '/notices',
    icon: Icons.campaign_rounded,
    iconBg: Color(0xFFFFFBEB),
    iconColor: Color(0xFFD97706),
    titleEn: 'Notice Board',
    titleBn: 'নোটিশ বোর্ড',
    shortEn: 'Notices',
    shortBn: 'নোটিশ',
  ),
  _CuratedModuleSpec(
    route: '/dashboard/events',
    icon: Icons.event_rounded,
    iconBg: Color(0xFFECFDF5),
    iconColor: Color(0xFF059669),
    titleEn: 'Events',
    titleBn: 'ইভেন্ট ও ছুটি',
    shortEn: 'Events',
    shortBn: 'ইভেন্ট',
  ),
];

class DashboardModulesSection extends StatelessWidget {
  const DashboardModulesSection({
    super.key,
    required this.isTeacher,
    required this.isBn,
    required this.permittedRoutes,
    required this.onOpenAllModules,
  });

  final bool isTeacher;
  final bool isBn;
  final Set<String> permittedRoutes;
  final VoidCallback onOpenAllModules;

  @override
  Widget build(BuildContext context) {
    final base = isTeacher ? _teacherWorkspaceModules : _adminCoreModules;
    final modules = base
        .where(
          (m) => permittedRoutes.isEmpty || permittedRoutes.contains(m.route),
        )
        .toList();
    if (modules.isEmpty) return const SizedBox.shrink();

    return Container(
      key: const Key('dashboard_modules_section'),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
        borderRadius: BorderRadius.zero,
        boxShadow: _elevatedCardShadow,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isTeacher
                          ? (isBn ? 'শিক্ষক ওয়ার্কস্পেস' : 'Teacher Workspace')
                          : (isBn
                                ? 'প্রধান ম্যানেজমেন্ট মডিউল'
                                : 'Core Management Modules'),
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                        color: BrandColors.darkInk,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      isBn
                          ? 'প্রয়োজনীয় মডিউলে দ্রুত প্রবেশ করুন'
                          : 'Quick access to academic, finance & campus tools',
                      style: const TextStyle(
                        fontSize: 11,
                        color: BrandColors.textSubtle,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              _PillActionButton(
                label: isBn ? 'সব মডিউল' : 'All modules',
                variant: _ButtonVariant.outline,
                onTap: onOpenAllModules,
              ),
            ],
          ),
          const SizedBox(height: 14),
          LayoutBuilder(
            builder: (context, constraints) {
              // Responsive box grid: 2/row on tiny phones, 3/row on standard phones, 4/row on tablets
              final crossAxisCount = constraints.maxWidth >= 600
                  ? 4
                  : constraints.maxWidth >= 310
                  ? 3
                  : 2;
              return GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: modules.length,
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: crossAxisCount,
                  mainAxisSpacing: 10,
                  crossAxisSpacing: 10,
                  childAspectRatio: crossAxisCount >= 3 ? 1.02 : 1.25,
                ),
                itemBuilder: (context, idx) {
                  final mod = modules[idx];
                  return Material(
                    color: BrandColors.surfaceBand,
                    shape: const RoundedRectangleBorder(
                      borderRadius: BorderRadius.zero,
                      side: BorderSide(color: BrandColors.borderLight),
                    ),
                    child: InkWell(
                      borderRadius: BorderRadius.zero,
                      onTap: () => context.go(mod.route),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 12,
                        ),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Container(
                              width: 42,
                              height: 42,
                              decoration: BoxDecoration(
                                color: mod.iconBg,
                                borderRadius: BorderRadius.zero,
                              ),
                              child: Icon(
                                mod.icon,
                                size: 21,
                                color: mod.iconColor,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              isBn ? mod.shortBn : mod.shortEn,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              textAlign: TextAlign.center,
                              style: const TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: BrandColors.darkInk,
                                height: 1.2,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                },
              );
            },
          ),
        ],
      ),
    );
  }
}

// =============================================================================
// 6. NOTICES & ALERTS CARD (mirrors `dashboard-notices-card.tsx`)
// =============================================================================

class DashboardNoticesSection extends StatelessWidget {
  const DashboardNoticesSection({
    super.key,
    required this.notices,
    required this.isBn,
  });

  final List<DashboardNoticeItem> notices;
  final bool isBn;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('dashboard_notices_card'),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
        borderRadius: BorderRadius.zero,
        boxShadow: _elevatedCardShadow,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Container(
                    width: 30,
                    height: 30,
                    decoration: const BoxDecoration(
                      color: Color(0xFFFFFBEB),
                      borderRadius: BorderRadius.zero,
                    ),
                    child: const Icon(
                      Icons.campaign_rounded,
                      size: 16,
                      color: Color(0xFFD97706),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    isBn ? 'নোটিশ ও আপডেট' : 'Notices & Alerts',
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: BrandColors.darkInk,
                    ),
                  ),
                ],
              ),
              InkWell(
                onTap: () => context.go('/notices'),
                child: Text(
                  isBn ? 'সব দেখুন' : 'All',
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: BrandColors.dashboardGreen,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (notices.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 20),
              child: Center(
                child: Text(
                  isBn
                      ? 'এখনও কোনো নোটিশ প্রকাশিত হয়নি।'
                      : 'No notices published yet.',
                  style: const TextStyle(
                    fontSize: 12,
                    color: BrandColors.textSubtle,
                  ),
                ),
              ),
            )
          else
            Column(
              children: notices.take(5).map((n) {
                final formattedDate = DhakaTime.formatDate(
                  n.effectiveDate,
                  bangla: isBn,
                );
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Material(
                    color: BrandColors.surfaceBand,
                    shape: const RoundedRectangleBorder(
                      borderRadius: BorderRadius.zero,
                      side: BorderSide(color: BrandColors.borderLight),
                    ),
                    child: InkWell(
                      borderRadius: BorderRadius.zero,
                      onTap: () => context.go('/notices'),
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              n.displayTitle(bangla: isBn),
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: BrandColors.darkInk,
                              ),
                            ),
                            if (formattedDate != '-') ...[
                              const SizedBox(height: 4),
                              Text(
                                formattedDate,
                                style: const TextStyle(
                                  fontSize: 10.5,
                                  color: BrandColors.textSubtle,
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              }).toList(),
            ),
        ],
      ),
    );
  }
}

// =============================================================================
// 7. SECURITY LAYER FOOTER (mirrors `dashboard-security-footer.tsx`)
// =============================================================================

class DashboardSecurityFooter extends StatelessWidget {
  const DashboardSecurityFooter({
    super.key,
    required this.user,
    required this.isBn,
  });

  final AuthUser? user;
  final bool isBn;

  @override
  Widget build(BuildContext context) {
    final canViewAudit =
        (user?.hasPermission('security.manage') ?? false) ||
        (user?.isPrincipalOrAdmin ?? false);

    return Container(
      key: const Key('dashboard_security_footer'),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 16),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
        borderRadius: BorderRadius.zero,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(
                Icons.verified_user_outlined,
                size: 16,
                color: BrandColors.dashboardGreen,
              ),
              const SizedBox(width: 6),
              Flexible(
                child: Text.rich(
                  textAlign: TextAlign.center,
                  TextSpan(
                    text: isBn ? 'নিরাপত্তা স্তর: ' : 'Security Layer: ',
                    style: const TextStyle(
                      fontSize: 11.5,
                      color: BrandColors.textMuted,
                    ),
                    children: [
                      TextSpan(
                        text: isBn
                            ? 'RLS আইসোলেশন ও অডিট লগিং সক্রিয়'
                            : 'RLS Isolation & Audit Logging Active',
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          color: BrandColors.textBody,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            alignment: WrapAlignment.center,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 8,
            runSpacing: 6,
            children: [
              if (canViewAudit) ...[
                _FooterLink(
                  label: isBn ? 'অডিট ট্রেইল দেখুন' : 'View Audit Trail',
                  onTap: () => context.go('/dashboard/users'),
                ),
                const Text(
                  '•',
                  style: TextStyle(color: BrandColors.textSubtle, fontSize: 11),
                ),
              ],
              _FooterLink(
                label: isBn ? 'সক্রিয় সেশন' : 'Active Sessions',
                onTap: () => context.go('/sessions'),
              ),
              const Text(
                '•',
                style: TextStyle(color: BrandColors.textSubtle, fontSize: 11),
              ),
              _FooterLink(
                label: isBn ? 'নিরাপত্তা সেটিংস' : 'Security Settings',
                onTap: () => context.go('/dashboard/settings/security'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _FooterLink extends StatelessWidget {
  const _FooterLink({required this.label, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Text(
        label,
        style: const TextStyle(
          fontSize: 11.5,
          fontWeight: FontWeight.w700,
          color: Color(0xFF92400E),
        ),
      ),
    );
  }
}
