import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/tenancy/tenant_state.dart';
import '../../core/theme/brand_theme.dart';
import '../../core/utils/dhaka_time.dart';
import '../../core/utils/money_formatter.dart';
import '../auth/auth_state.dart';
import '../dashboard/dashboard_catalog.dart';
import 'dashboard_state.dart';
import 'widgets/dashboard_widgets.dart';

/// Mirrors `http://demo.localhost:3000/dashboard` (`DashboardClientShell`):
/// 1. DashboardBanner (role overline, greeting, Refresh + role CTAs, Working Hours + Active Session strip)
/// 2. DashboardKpisGrid (Admin 4 KPIs or Teacher 4 KPIs + Assigned Classes & Sections)
/// 3. DashboardAttendanceSummary (Today/Month toggle, Teachers & Students stacked bars + 5-status breakdown;
///    or compact MyStaffAttendance summary for Accountant/Librarian/Staff)
/// 4. DashboardAnalyticsRow (Dual Donut charts, Ranked Active Classes & Sections, 8-bar Campus Activity chart)
/// 5. DashboardModulesGrid (Core Management Modules or Teacher Workspace)
/// 6. DashboardNoticesCard (Notices & Alerts)
/// 7. DashboardSecurityFooter (RLS & Audit Layer footer)
///
/// Backed by [dashboardProvider] + [ApiClient] in-memory cache so revisiting `/home`
/// renders instantly with ZERO duplicate API calls until invalidated or explicitly refreshed.
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        ref.read(dashboardProvider.notifier).ensureLoaded();
      }
    });
  }

  Future<void> _handlePickDate() async {
    final current =
        DateTime.tryParse(ref.read(dashboardProvider).attendanceDate) ??
        DhakaTime.toDhaka(DateTime.now().toUtc());
    final picked = await showDatePicker(
      context: context,
      initialDate: current,
      firstDate: DateTime(2020, 1, 1),
      lastDate: DateTime(2035, 12, 31),
    );
    if (picked == null || !mounted) return;
    final iso =
        '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
    await ref.read(dashboardProvider.notifier).setAttendanceDate(iso);
  }

  Future<void> _handleStepMonth(int deltaMonths) async {
    final current = ref.read(dashboardProvider).attendanceMonth;
    final parts = current.split('-');
    final year = int.tryParse(parts.isNotEmpty ? parts[0] : '') ?? 2026;
    final month = int.tryParse(parts.length > 1 ? parts[1] : '') ?? 1;
    final target = DateTime(year, month + deltaMonths, 1);
    final isoMonth =
        '${target.year.toString().padLeft(4, '0')}-${target.month.toString().padLeft(2, '0')}';
    await ref.read(dashboardProvider.notifier).setAttendanceMonth(isoMonth);
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(appStringsProvider);
    final isBn = s.isBn;
    final tenant = ref.watch(tenantProvider).tenant;
    final user = ref.watch(authProvider).user;
    final dashState = ref.watch(dashboardProvider);

    final isStaff = user?.isTeacherOrStaff ?? false;
    final isTeacher = user?.isTeacherOnly ?? false;
    final isPrincipalOrTeacher =
        (user?.isPrincipalOrAdmin ?? false) || isTeacher;

    final brandDisplayName =
        tenant?.displayName(bangla: isBn) ?? s.t('app_name');

    final permittedRoutes = filterDashboardNavItems(
      user,
      fallbackInstitutionType: tenant?.institutionType,
    ).map((m) => m.route).toSet();

    Future<void> refreshAll() =>
        ref.read(dashboardProvider.notifier).ensureLoaded(forceRefresh: true);

    if (!isStaff) {
      return _PortalHomeBody(
        s: s,
        user: user,
        brandDisplayName: brandDisplayName,
        dashState: dashState,
        onRefresh: refreshAll,
      );
    }

    return Container(
      color: BrandColors.dashboardCanvas,
      child: RefreshIndicator(
        color: BrandColors.dashboardGreen,
        onRefresh: refreshAll,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: ClampingScrollPhysics(),
          ),
          padding: const EdgeInsets.all(14),
          children: [
            // 1. Banner + Quick Schedule & Session Strip
            DashboardBannerCard(
              user: user,
              brandDisplayName: brandDisplayName,
              activeYearName: dashState.kpis.activeYearName,
              isBn: isBn,
              isRefreshing: dashState.isRefreshing,
              onRefresh: refreshAll,
            ),
            const SizedBox(height: 14),

            // 2. KPI Summary Grid (Admin vs Teacher + Assigned Sections)
            DashboardKpisSection(
              kpis: dashState.kpis,
              isTeacher: isTeacher,
              isBn: isBn,
            ),
            const SizedBox(height: 14),

            // 3. Attendance Overview (Principal & Teacher) or My Attendance (Other Staff)
            DashboardAttendanceSection(
              dashboardState: dashState,
              isPrincipalOrTeacher: isPrincipalOrTeacher,
              isBn: isBn,
              onScopeChanged: (scope) =>
                  ref.read(dashboardProvider.notifier).setAttendanceScope(scope),
              onPickDate: _handlePickDate,
              onStepMonth: _handleStepMonth,
            ),
            const SizedBox(height: 14),

            // 4. Analytics Row (Donut Charts, Ranked Sections, Campus Activity Bar Chart)
            if (!isTeacher) ...[
              DashboardAnalyticsSection(kpis: dashState.kpis, isBn: isBn),
              const SizedBox(height: 14),
            ],

            // 5. Core Management Modules / Teacher Workspace
            DashboardModulesSection(
              isTeacher: isTeacher,
              isBn: isBn,
              permittedRoutes: permittedRoutes,
              onOpenAllModules: () {
                final scaffold = Scaffold.maybeOf(context);
                if (scaffold != null && scaffold.hasDrawer) {
                  scaffold.openDrawer();
                } else {
                  context.go('/dashboard/setup');
                }
              },
            ),
            const SizedBox(height: 14),

            // 6. Notices & Alerts
            DashboardNoticesSection(
              notices: dashState.kpis.recentNotices,
              isBn: isBn,
            ),
            const SizedBox(height: 14),

            // 7. Security Layer Footer
            DashboardSecurityFooter(user: user, isBn: isBn),
            const SizedBox(height: 16),
          ],
        ),
      ),
    );
  }
}

/// Guardian / Student portal overview (preserves clean portal experience with
/// cached notices & quick access cards).
class _PortalHomeBody extends StatelessWidget {
  const _PortalHomeBody({
    required this.s,
    required this.user,
    required this.brandDisplayName,
    required this.dashState,
    required this.onRefresh,
  });

  final AppStrings s;
  final AuthUser? user;
  final String brandDisplayName;
  final DashboardViewState dashState;
  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) {
    final isBn = s.isBn;
    final notices = dashState.kpis.recentNotices;

    return Container(
      color: BrandColors.dashboardCanvas,
      child: RefreshIndicator(
        color: BrandColors.dashboardGreen,
        onRefresh: onRefresh,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: ClampingScrollPhysics(),
          ),
          padding: const EdgeInsets.all(14),
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: BrandColors.surfaceWhite,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          isBn
                              ? 'স্বাগতম, ${user?.fullName ?? 'শিক্ষার্থী'}!'
                              : 'Welcome, ${user?.fullName ?? 'Student'}!',
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: BrandColors.darkInk,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          '$brandDisplayName • ${DhakaTime.formatDate(DateTime.now().toUtc().toIso8601String(), bangla: isBn)}',
                          style: const TextStyle(
                            fontSize: 12,
                            color: BrandColors.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: dashState.isRefreshing ? null : onRefresh,
                    icon: const Icon(
                      Icons.refresh_rounded,
                      color: BrandColors.dashboardGreen,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 1.5,
              children: [
                _PortalQuickCard(
                  label: s.t('attendance_summary'),
                  value: isBn ? 'দেখুন' : 'View',
                  icon: Icons.calendar_month_rounded,
                  onTap: () => context.go('/attendance'),
                ),
                _PortalQuickCard(
                  label: s.t('due_fees'),
                  value: isBn ? 'দেখুন' : 'View',
                  icon: Icons.account_balance_wallet_rounded,
                  onTap: () => context.go('/fees'),
                ),
                _PortalQuickCard(
                  label: s.t('results'),
                  value: isBn ? 'দেখুন' : 'View',
                  icon: Icons.assignment_rounded,
                  onTap: () => context.go('/results'),
                ),
                _PortalQuickCard(
                  label: s.t('nav_notices'),
                  value: isBn
                      ? MoneyFormatter.toBanglaDigits('${notices.length}')
                      : '${notices.length}',
                  icon: Icons.campaign_rounded,
                  onTap: () => context.go('/notices'),
                ),
              ],
            ),
            const SizedBox(height: 14),
            DashboardNoticesSection(notices: notices, isBn: isBn),
          ],
        ),
      ),
    );
  }
}

class _PortalQuickCard extends StatelessWidget {
  const _PortalQuickCard({
    required this.label,
    required this.value,
    required this.icon,
    required this.onTap,
  });

  final String label;
  final String value;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: BrandColors.surfaceWhite,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.zero,
        side: BorderSide(color: BrandColors.borderLight),
      ),
      child: InkWell(
        borderRadius: BorderRadius.zero,
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                        color: BrandColors.textMuted,
                      ),
                    ),
                  ),
                  Container(
                    width: 30,
                    height: 30,
                    color: BrandColors.dashboardGreenTint,
                    child: Icon(
                      icon,
                      size: 16,
                      color: BrandColors.dashboardGreen,
                    ),
                  ),
                ],
              ),
              Text(
                value,
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
