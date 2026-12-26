import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/realtime/socket_service.dart';
import '../../core/tenancy/tenant_state.dart';
import '../../core/theme/brand_theme.dart';
import '../auth/auth_state.dart';
import '../dashboard/dashboard_catalog.dart';
import '../home/dashboard_state.dart';

/// Unified web-matched (`http://demo.localhost:3000/dashboard`) mobile shell:
/// - Clean `#FFFFFF` top bar with `#2E7D32` institution badge, active module title,
///   Bangla/English toggle, notification bell, and full grouped module drawer.
/// - Compact horizontally scrollable (`left ↔ right`) bottom navigation bar
///   with icon + name underneath for every permitted dashboard module.
class AppShell extends ConsumerStatefulWidget {
  const AppShell({
    super.key,
    required this.location,
    required this.child,
  });

  final String location;
  final Widget child;

  @override
  ConsumerState<AppShell> createState() => _AppShellState();
}

class _AppShellState extends ConsumerState<AppShell> {
  static const double _navItemWidth = 76.0;
  final ScrollController _navScrollController = ScrollController();
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();

  @override
  void didUpdateWidget(covariant AppShell oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.location != widget.location) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _scrollActiveIntoView());
    }
  }

  @override
  void dispose() {
    _navScrollController.dispose();
    super.dispose();
  }

  int _findSelectedIndex(List<DashboardNavItem> items, String location) {
    final exactIdx = items.indexWhere((it) => it.route == location);
    if (exactIdx >= 0) return exactIdx;
    final prefixIdx = items.indexWhere(
      (it) => it.route != '/home' && location.startsWith('${it.route}/'),
    );
    return prefixIdx >= 0 ? prefixIdx : 0;
  }

  void _scrollActiveIntoView() {
    if (!mounted || !_navScrollController.hasClients) return;
    final user = ref.read(authProvider).user;
    final tenant = ref.read(tenantProvider).tenant;
    final items = filterDashboardNavItems(
      user,
      fallbackInstitutionType: tenant?.institutionType,
    );
    if (items.isEmpty) return;

    final selectedIndex = _findSelectedIndex(items, widget.location);
    final viewportWidth = _navScrollController.position.viewportDimension;
    final targetOffset =
        (selectedIndex * _navItemWidth) - (viewportWidth / 2) + (_navItemWidth / 2);
    final clamped = targetOffset.clamp(
      0.0,
      _navScrollController.position.maxScrollExtent,
    );

    _navScrollController.animateTo(
      clamped,
      duration: const Duration(milliseconds: 220),
      curve: Curves.easeOutCubic,
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(appStringsProvider);
    final lang = ref.watch(localeProvider);
    final isBn = lang == AppLanguage.bn;
    final user = ref.watch(authProvider).user;
    final tenant = ref.watch(tenantProvider).tenant;
    final realtime = ref.watch(realtimeProvider);

    final items = filterDashboardNavItems(
      user,
      fallbackInstitutionType: tenant?.institutionType,
    );
    final selectedIndex = items.isEmpty
        ? 0
        : _findSelectedIndex(items, widget.location);
    final activeItem = items.isNotEmpty ? items[selectedIndex] : null;
    final instName = tenant?.displayName(bangla: isBn) ?? s.t('app_name');
    final headerTitle = (activeItem != null && activeItem.route != '/home')
        ? (isBn ? activeItem.titleBn : activeItem.titleEn)
        : instName;
    final userInitial = (user?.fullName.trim().isNotEmpty == true
            ? user!.fullName.trim().substring(0, 1)
            : 'U')
        .toUpperCase();
    final branches = user?.branches ?? const <BranchSummary>[];
    final activeBranch = user?.activeBranch;
    final branchCode = (activeBranch?.code ?? 'MAIN').toUpperCase();

    Future<void> openBranchSheet() async {
      if (branches.length <= 1) return;
      final selectedId = await showModalBottomSheet<String>(
        context: context,
        backgroundColor: BrandColors.surfaceWhite,
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
        builder: (sheetCtx) {
          return SafeArea(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Container(
                  padding: const EdgeInsets.fromLTRB(16, 14, 12, 12),
                  decoration: const BoxDecoration(
                    border: Border(
                      bottom: BorderSide(color: BrandColors.borderLight),
                    ),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        isBn
                            ? 'ক্যাম্পাস / শাখা নির্বাচন করুন'
                            : 'Select Campus / Branch',
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                          color: BrandColors.darkInk,
                        ),
                      ),
                      IconButton(
                        visualDensity: VisualDensity.compact,
                        onPressed: () => Navigator.of(sheetCtx).pop(),
                        icon: const Icon(Icons.close_rounded, size: 18),
                      ),
                    ],
                  ),
                ),
                for (final b in branches)
                  ListTile(
                    dense: true,
                    leading: Icon(
                      b.id == activeBranch?.id
                          ? Icons.radio_button_checked_rounded
                          : Icons.radio_button_off_rounded,
                      size: 18,
                      color: b.id == activeBranch?.id
                          ? BrandColors.dashboardGreen
                          : BrandColors.textMuted,
                    ),
                    title: Text(
                      b.displayName(bangla: isBn),
                      style: TextStyle(
                        fontSize: 13.5,
                        fontWeight: b.id == activeBranch?.id
                            ? FontWeight.w800
                            : FontWeight.w500,
                      ),
                    ),
                    subtitle: Text(
                      b.isDefault ? '${b.code} ★' : b.code,
                      style: const TextStyle(fontSize: 11),
                    ),
                    onTap: () => Navigator.of(sheetCtx).pop(b.id),
                  ),
              ],
            ),
          );
        },
      );

      if (selectedId != null && selectedId != activeBranch?.id && context.mounted) {
        final err = await ref.read(authProvider.notifier).switchBranch(selectedId);
        if (err != null && context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err)));
        } else {
          await ref.read(dashboardProvider.notifier).ensureLoaded(forceRefresh: true);
        }
      }
    }

    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: BrandColors.dashboardCanvas,
      appBar: PreferredSize(
        preferredSize: const Size.fromHeight(58),
        child: Container(
          decoration: const BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border(bottom: BorderSide(color: BrandColors.borderLight)),
          ),
          child: SafeArea(
            bottom: false,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10),
              child: Row(
                children: [
                  // Left Hamburger button opening web-matched grouped modules drawer
                  IconButton(
                    key: const Key('header_menu_button'),
                    tooltip: isBn ? 'মেনু খুলুন' : 'Open menu',
                    visualDensity: VisualDensity.compact,
                    onPressed: () => _scaffoldKey.currentState?.openDrawer(),
                    icon: const Icon(
                      Icons.menu_rounded,
                      size: 22,
                      color: BrandColors.textBody,
                    ),
                  ),
                  const SizedBox(width: 4),
                  Expanded(
                    child: InkWell(
                      onTap: () => context.go('/home'),
                      child: Text(
                        headerTitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: BrandColors.darkInk,
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          height: 1.2,
                        ),
                      ),
                    ),
                  ),

                  // Compact Branch Switcher / Active Branch Code Pill (4-corner crisp)
                  if (user?.isTeacherOrStaff ?? false) ...[
                    InkWell(
                      key: const Key('header_branch_pill'),
                      borderRadius: BorderRadius.zero,
                      onTap: branches.length > 1 ? openBranchSheet : null,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 5,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF1F5F9),
                          border: Border.all(color: BrandColors.borderLight),
                          borderRadius: BorderRadius.zero,
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              width: 6,
                              height: 6,
                              color: const Color(0xFF10B981),
                            ),
                            const SizedBox(width: 5),
                            Text(
                              branchCode,
                              style: const TextStyle(
                                color: BrandColors.textBody,
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 0.4,
                              ),
                            ),
                            if (branches.length > 1) ...[
                              const SizedBox(width: 2),
                              const Icon(
                                Icons.keyboard_arrow_down_rounded,
                                size: 14,
                                color: BrandColors.textMuted,
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                  ],

                  // Compact BN / EN toggle (4-corner crisp)
                  InkWell(
                    borderRadius: BorderRadius.zero,
                    onTap: () {
                      ref
                          .read(localeProvider.notifier)
                          .setLanguage(
                            isBn ? AppLanguage.en : AppLanguage.bn,
                          );
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 5,
                      ),
                      decoration: BoxDecoration(
                        color: BrandColors.surfaceWhite,
                        border: Border.all(color: BrandColors.borderLight),
                        borderRadius: BorderRadius.zero,
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.translate_rounded,
                            size: 13,
                            color: BrandColors.dashboardGreen,
                          ),
                          const SizedBox(width: 4),
                          Text(
                            isBn ? 'EN' : 'বাংলা',
                            style: const TextStyle(
                              color: BrandColors.textBody,
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 6),

                  // 4-corner square bordered notification bell shortcut
                  InkWell(
                    borderRadius: BorderRadius.zero,
                    onTap: () => context.go('/notices'),
                    child: Container(
                      width: 32,
                      height: 30,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: BrandColors.surfaceWhite,
                        border: Border.all(color: BrandColors.borderLight),
                        borderRadius: BorderRadius.zero,
                      ),
                      child: realtime.unreadCount > 0
                          ? Badge.count(
                              count: realtime.unreadCount,
                              backgroundColor: BrandColors.dashboardGreen,
                              child: const Icon(
                                Icons.notifications_outlined,
                                size: 17,
                                color: BrandColors.textBody,
                              ),
                            )
                          : const Icon(
                              Icons.notifications_outlined,
                              size: 17,
                              color: BrandColors.textBody,
                            ),
                    ),
                  ),
                  const SizedBox(width: 6),

                  // 4-corner green profile avatar box
                  InkWell(
                    key: const Key('header_profile_avatar'),
                    borderRadius: BorderRadius.zero,
                    onTap: () => context.go('/profile'),
                    child: Container(
                      width: 30,
                      height: 30,
                      alignment: Alignment.center,
                      decoration: const BoxDecoration(
                        color: BrandColors.dashboardGreen,
                        borderRadius: BorderRadius.zero,
                      ),
                      child: Text(
                        userInitial,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
      drawer: _DashboardModulesDrawer(
        items: items,
        selectedRoute: activeItem?.route ?? widget.location,
        instName: instName,
        user: user,
        isBn: isBn,
        unreadCount: realtime.unreadCount,
        onSelect: (route) {
          Navigator.of(context).pop();
          context.go(route);
        },
        onLogout: () {
          Navigator.of(context).pop();
          ref.read(authProvider.notifier).logout();
        },
      ),
      body: Column(
        children: [
          // Suspended Tenant Persistent Warning Banner (mirrors web DashboardLayout)
          if (user?.isSuspended ?? false)
            Container(
              key: const Key('suspended_tenant_banner'),
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: const BoxDecoration(
                color: Color(0xFFFFF1F2),
                border: Border(
                  bottom: BorderSide(color: Color(0xFFFDA4AF)),
                ),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.warning_amber_rounded,
                    size: 18,
                    color: Color(0xFFE11D48),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      isBn
                          ? 'সতর্কতা: প্রতিষ্ঠানের সাবস্ক্রিপশন স্থগিত আছে (Read-only মোড)।'
                          : 'Warning: Institution subscription is suspended (read-only mode).',
                      style: const TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF881337),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  FilledButton(
                    onPressed: () => context.go('/dashboard/billing'),
                    style: FilledButton.styleFrom(
                      backgroundColor: const Color(0xFFE11D48),
                      visualDensity: VisualDensity.compact,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                    ),
                    child: Text(
                      isBn ? 'বিল পরিশোধ' : 'Pay Invoice',
                      style: const TextStyle(fontSize: 11),
                    ),
                  ),
                ],
              ),
            ),
          Expanded(child: widget.child),
        ],
      ),
      bottomNavigationBar: items.isEmpty
          ? null
          : _ScrollableDashboardBottomNav(
              key: const Key('dashboard_scrollable_bottom_nav'),
              items: items,
              selectedIndex: selectedIndex,
              isBn: isBn,
              unreadCount: realtime.unreadCount,
              itemWidth: _navItemWidth,
              controller: _navScrollController,
              onSelect: (route) => context.go(route),
            ),
    );
  }
}

/// Compact horizontally scrollable (`left ↔ right`) bottom navigation bar
/// displaying each module's icon on top and short name underneath.
class _ScrollableDashboardBottomNav extends StatelessWidget {
  const _ScrollableDashboardBottomNav({
    super.key,
    required this.items,
    required this.selectedIndex,
    required this.isBn,
    required this.unreadCount,
    required this.itemWidth,
    required this.controller,
    required this.onSelect,
  });

  final List<DashboardNavItem> items;
  final int selectedIndex;
  final bool isBn;
  final int unreadCount;
  final double itemWidth;
  final ScrollController controller;
  final ValueChanged<String> onSelect;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border(top: BorderSide(color: BrandColors.borderLight)),
      ),
      child: SafeArea(
        top: false,
        child: SizedBox(
          height: 60,
          child: ListView.builder(
            key: const Key('dashboard_bottom_nav_listview'),
            controller: controller,
            scrollDirection: Axis.horizontal,
            physics: const BouncingScrollPhysics(),
            padding: const EdgeInsets.symmetric(horizontal: 4),
            itemCount: items.length,
            itemBuilder: (context, index) {
              final item = items[index];
              final isSelected = index == selectedIndex;
              final label = isBn ? item.shortBn : item.shortEn;

              Widget iconWidget = Icon(
                isSelected ? item.activeIcon : item.icon,
                size: 20,
                color: isSelected
                    ? BrandColors.dashboardGreen
                    : BrandColors.textMuted,
              );

              if (item.showUnreadBadge && unreadCount > 0) {
                iconWidget = Badge.count(
                  count: unreadCount,
                  backgroundColor: BrandColors.dashboardGreen,
                  child: iconWidget,
                );
              }

              return SizedBox(
                width: itemWidth,
                child: Material(
                  color: isSelected
                      ? BrandColors.dashboardGreenTint
                      : Colors.transparent,
                  child: InkWell(
                    key: Key('nav_item_${item.id}'),
                    onTap: () => onSelect(item.route),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          height: 2.5,
                          width: isSelected ? 34 : 0,
                          margin: const EdgeInsets.only(bottom: 5),
                          color: BrandColors.dashboardGreen,
                        ),
                        iconWidget,
                        const SizedBox(height: 3),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 3),
                          child: Text(
                            label,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 10.5,
                              height: 1.15,
                              fontWeight: isSelected
                                  ? FontWeight.w800
                                  : FontWeight.w500,
                              color: isSelected
                                  ? BrandColors.dashboardGreen
                                  : BrandColors.textSecondary,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}

/// Slide-over drawer mirroring the web dashboard sidebar sections
/// (`OVERVIEW`, `ACADEMICS`, `PEOPLE & HR`, `FINANCE`, `CAMPUS OPS`, `CONTENT`, `SETTINGS`).
class _DashboardModulesDrawer extends StatelessWidget {
  const _DashboardModulesDrawer({
    required this.items,
    required this.selectedRoute,
    required this.instName,
    required this.user,
    required this.isBn,
    required this.unreadCount,
    required this.onSelect,
    required this.onLogout,
  });

  final List<DashboardNavItem> items;
  final String selectedRoute;
  final String instName;
  final AuthUser? user;
  final bool isBn;
  final int unreadCount;
  final ValueChanged<String> onSelect;
  final VoidCallback onLogout;

  static const List<String> _sectionOrder = [
    'OVERVIEW',
    'ACADEMICS',
    'PEOPLE & HR',
    'FINANCE',
    'CAMPUS OPS',
    'CONTENT',
    'SETTINGS',
    'PORTAL',
  ];

  @override
  Widget build(BuildContext context) {
    final grouped = <String, List<DashboardNavItem>>{};
    for (final item in items) {
      grouped.putIfAbsent(item.sectionEn, () => []).add(item);
    }

    final orderedSections = _sectionOrder
        .where((sec) => (grouped[sec]?.isNotEmpty ?? false))
        .toList();

    return Drawer(
      backgroundColor: BrandColors.surfaceWhite,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: SafeArea(
        child: Column(
          children: [
            // Drawer Header
            Container(
              padding: const EdgeInsets.fromLTRB(16, 14, 12, 14),
              decoration: const BoxDecoration(
                border: Border(
                  bottom: BorderSide(color: BrandColors.borderLight),
                ),
              ),
              child: Row(
                children: [
                  Container(
                    width: 34,
                    height: 34,
                    alignment: Alignment.center,
                    color: BrandColors.dashboardGreen,
                    child: Text(
                      (user?.fullName.isNotEmpty == true
                              ? user!.fullName[0]
                              : 'U')
                          .toUpperCase(),
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          user?.fullName ?? 'User',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: BrandColors.darkInk,
                            fontWeight: FontWeight.w800,
                            fontSize: 13.5,
                          ),
                        ),
                        Text(
                          '${user?.normalizedRole ?? 'USER'} • $instName',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: BrandColors.textMuted,
                            fontSize: 11,
                          ),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    visualDensity: VisualDensity.compact,
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close_rounded, size: 20),
                  ),
                ],
              ),
            ),

            // Sectioned Module List
            Expanded(
              child: ListView(
                padding: const EdgeInsets.symmetric(vertical: 8),
                children: [
                  for (final secKey in orderedSections) ...[
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
                      child: Text(
                        isBn
                            ? grouped[secKey]!.first.sectionBn
                            : grouped[secKey]!.first.sectionEn,
                        style: const TextStyle(
                          color: BrandColors.textMuted,
                          fontSize: 10.5,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 0.9,
                        ),
                      ),
                    ),
                    for (final item in grouped[secKey]!)
                      _DrawerModuleTile(
                        item: item,
                        isSelected: item.route == selectedRoute,
                        isBn: isBn,
                        unreadCount: unreadCount,
                        onTap: () => onSelect(item.route),
                      ),
                  ],
                ],
              ),
            ),

            // Footer Logout
            Container(
              decoration: const BoxDecoration(
                border: Border(
                  top: BorderSide(color: BrandColors.borderLight),
                ),
              ),
              child: ListTile(
                dense: true,
                leading: const Icon(
                  Icons.logout_rounded,
                  size: 19,
                  color: Color(0xFFB91C1C),
                ),
                title: Text(
                  isBn ? 'লগআউট করুন' : 'Sign Out',
                  style: const TextStyle(
                    color: Color(0xFFB91C1C),
                    fontWeight: FontWeight.w700,
                    fontSize: 13,
                  ),
                ),
                onTap: onLogout,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _DrawerModuleTile extends StatelessWidget {
  const _DrawerModuleTile({
    required this.item,
    required this.isSelected,
    required this.isBn,
    required this.unreadCount,
    required this.onTap,
  });

  final DashboardNavItem item;
  final bool isSelected;
  final bool isBn;
  final int unreadCount;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 8, vertical: 1),
      color: isSelected ? BrandColors.dashboardGreenTint : Colors.transparent,
      child: ListTile(
        dense: true,
        visualDensity: const VisualDensity(vertical: -2),
        leading: Icon(
          isSelected ? item.activeIcon : item.icon,
          size: 19,
          color: isSelected ? BrandColors.dashboardGreen : BrandColors.textMuted,
        ),
        title: Text(
          isBn ? item.titleBn : item.titleEn,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontSize: 13,
            fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
            color: isSelected
                ? BrandColors.dashboardGreen
                : BrandColors.textBody,
          ),
        ),
        trailing: item.showUnreadBadge && unreadCount > 0
            ? Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                color: BrandColors.dashboardGreen,
                child: Text(
                  '$unreadCount',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              )
            : null,
        onTap: onTap,
      ),
    );
  }
}
