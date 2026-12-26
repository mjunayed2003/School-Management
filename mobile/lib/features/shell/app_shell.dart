import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/realtime/socket_service.dart';
import '../auth/auth_state.dart';

class _NavItem {
  const _NavItem({
    required this.path,
    required this.labelKey,
    required this.icon,
    required this.selectedIcon,
    this.showUnreadBadge = false,
  });

  final String path;
  final String labelKey;
  final IconData icon;
  final IconData selectedIcon;
  final bool showUnreadBadge;
}

class AppShell extends ConsumerWidget {
  const AppShell({
    super.key,
    required this.location,
    required this.child,
  });

  final String location;
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = ref.watch(appStringsProvider);
    final user = ref.watch(authProvider).user;
    final realtime = ref.watch(realtimeProvider);
    final isStaff = user?.isTeacherOrStaff ?? false;

    final items = isStaff
        ? const [
            _NavItem(
              path: '/home',
              labelKey: 'nav_home',
              icon: Icons.home_outlined,
              selectedIcon: Icons.home_rounded,
            ),
            _NavItem(
              path: '/attendance',
              labelKey: 'nav_attendance',
              icon: Icons.fact_check_outlined,
              selectedIcon: Icons.fact_check_rounded,
            ),
            _NavItem(
              path: '/qr-scan',
              labelKey: 'nav_qr_scan',
              icon: Icons.qr_code_scanner_outlined,
              selectedIcon: Icons.qr_code_scanner_rounded,
            ),
            _NavItem(
              path: '/notices',
              labelKey: 'nav_notices',
              icon: Icons.notifications_outlined,
              selectedIcon: Icons.notifications_rounded,
              showUnreadBadge: true,
            ),
            _NavItem(
              path: '/profile',
              labelKey: 'nav_profile',
              icon: Icons.person_outline_rounded,
              selectedIcon: Icons.person_rounded,
            ),
          ]
        : const [
            _NavItem(
              path: '/home',
              labelKey: 'nav_home',
              icon: Icons.home_outlined,
              selectedIcon: Icons.home_rounded,
            ),
            _NavItem(
              path: '/attendance',
              labelKey: 'nav_attendance',
              icon: Icons.calendar_month_outlined,
              selectedIcon: Icons.calendar_month_rounded,
            ),
            _NavItem(
              path: '/fees',
              labelKey: 'nav_fees',
              icon: Icons.account_balance_wallet_outlined,
              selectedIcon: Icons.account_balance_wallet_rounded,
            ),
            _NavItem(
              path: '/notices',
              labelKey: 'nav_notices',
              icon: Icons.notifications_outlined,
              selectedIcon: Icons.notifications_rounded,
              showUnreadBadge: true,
            ),
            _NavItem(
              path: '/profile',
              labelKey: 'nav_profile',
              icon: Icons.person_outline_rounded,
              selectedIcon: Icons.person_rounded,
            ),
          ];

    final currentIndex = items.indexWhere((it) => location.startsWith(it.path));
    final selectedIndex = currentIndex >= 0 ? currentIndex : 0;

    return Scaffold(
      body: child,
      bottomNavigationBar: NavigationBar(
        selectedIndex: selectedIndex,
        onDestinationSelected: (idx) => context.go(items[idx].path),
        destinations: items.map((item) {
          Widget iconWidget = Icon(item.icon);
          Widget selectedWidget = Icon(item.selectedIcon);
          if (item.showUnreadBadge && realtime.unreadCount > 0) {
            iconWidget = Badge.count(
              count: realtime.unreadCount,
              child: iconWidget,
            );
            selectedWidget = Badge.count(
              count: realtime.unreadCount,
              child: selectedWidget,
            );
          }
          return NavigationDestination(
            icon: iconWidget,
            selectedIcon: selectedWidget,
            label: s.t(item.labelKey),
          );
        }).toList(),
      ),
    );
  }
}
