import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/realtime/socket_service.dart';
import '../../core/tenancy/tenant_state.dart';
import '../../core/utils/dhaka_time.dart';
import '../auth/auth_state.dart';

class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  bool _loadingFeed = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _refreshFeed());
  }

  Future<void> _refreshFeed() async {
    if (_loadingFeed) return;
    setState(() => _loadingFeed = true);
    try {
      final res = await ref
          .read(apiClientProvider)
          .getJson('/notifications/realtime/feed');
      final rawItems = res['items'];
      if (rawItems is List) {
        final items = rawItems
            .whereType<Map>()
            .map(
              (m) => LiveNotification.fromJson(
                m.map((k, v) => MapEntry(k.toString(), v)),
              ),
            )
            .toList();
        ref.read(realtimeProvider.notifier).hydrateFeed(items);
      }
    } catch (_) {
      // Non-fatal on offline start
    } finally {
      if (mounted) setState(() => _loadingFeed = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(appStringsProvider);
    final tenant = ref.watch(tenantProvider).tenant;
    final user = ref.watch(authProvider).user;
    final realtime = ref.watch(realtimeProvider);
    final theme = Theme.of(context);
    final isStaff = user?.isTeacherOrStaff ?? false;

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              tenant?.displayName(bangla: s.isBn) ?? s.t('app_name'),
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            Text(
              DhakaTime.formatDate(
                DateTime.now().toUtc().toIso8601String(),
                bangla: s.isBn,
              ),
              style: theme.textTheme.labelSmall?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
          ],
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Chip(
              visualDensity: VisualDensity.compact,
              avatar: Icon(
                Icons.circle,
                size: 10,
                color: realtime.connected ? Colors.green : Colors.grey,
              ),
              label: Text(
                realtime.connected
                    ? s.t('realtime_connected')
                    : s.t('realtime_offline'),
                style: theme.textTheme.labelSmall,
              ),
            ),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _refreshFeed,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            // Hero Greeting Card
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    theme.colorScheme.primary,
                    theme.colorScheme.primary.withValues(alpha: 0.8),
                  ],
                  begin: AlignmentDirectional.topStart,
                  end: AlignmentDirectional.bottomEnd,
                ),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    s.t('welcome_back'),
                    style: theme.textTheme.labelLarge?.copyWith(
                      color: theme.colorScheme.onPrimary.withValues(alpha: 0.85),
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    user?.fullName ?? 'User',
                    style: theme.textTheme.headlineSmall?.copyWith(
                      color: theme.colorScheme.onPrimary,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    children: [
                      _HeroPill(label: user?.normalizedRole ?? 'USER'),
                      if (tenant != null)
                        _HeroPill(label: tenant.institutionType),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            // Quick Actions Grid
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 12,
              crossAxisSpacing: 12,
              childAspectRatio: 1.35,
              children: isStaff
                  ? [
                      _QuickActionCard(
                        icon: Icons.fact_check_rounded,
                        title: s.t('take_attendance'),
                        color: Colors.teal,
                        onTap: () => context.go('/attendance'),
                      ),
                      _QuickActionCard(
                        icon: Icons.qr_code_scanner_rounded,
                        title: s.t('nav_qr_scan'),
                        color: Colors.indigo,
                        onTap: () => context.go('/qr-scan'),
                      ),
                      _QuickActionCard(
                        icon: Icons.campaign_rounded,
                        title: s.t('nav_notices'),
                        color: Colors.amber.shade800,
                        onTap: () => context.go('/notices'),
                      ),
                      _QuickActionCard(
                        icon: Icons.grade_rounded,
                        title: s.t('results'),
                        color: Colors.deepPurple,
                        onTap: () => context.go('/results'),
                      ),
                    ]
                  : [
                      _QuickActionCard(
                        icon: Icons.calendar_month_rounded,
                        title: s.t('attendance_summary'),
                        color: Colors.teal,
                        onTap: () => context.go('/attendance'),
                      ),
                      _QuickActionCard(
                        icon: Icons.account_balance_wallet_rounded,
                        title: s.t('due_fees'),
                        color: Colors.orange.shade800,
                        onTap: () => context.go('/fees'),
                      ),
                      _QuickActionCard(
                        icon: Icons.school_rounded,
                        title: s.t('results'),
                        color: Colors.indigo,
                        onTap: () => context.go('/results'),
                      ),
                      _QuickActionCard(
                        icon: Icons.campaign_rounded,
                        title: s.t('nav_notices'),
                        color: Colors.pink.shade700,
                        onTap: () => context.go('/notices'),
                      ),
                    ],
            ),

            // Institution-Type Contextual Banner (KG / Madrasa)
            if (tenant?.isMadrasa == true || tenant?.isKg == true) ...[
              const SizedBox(height: 16),
              Card(
                child: ListTile(
                  leading: Icon(
                    tenant?.isMadrasa == true
                        ? Icons.menu_book_rounded
                        : Icons.child_care_rounded,
                    color: theme.colorScheme.primary,
                  ),
                  title: Text(
                    tenant?.isMadrasa == true
                        ? (s.isBn
                              ? 'মাদ্রাসা হিফজ ও হোস্টেল মডিউল সক্রিয়'
                              : 'Madrasa Hifz & Hostel Module Active')
                        : (s.isBn
                              ? 'কেজি ডেইলি ডায়েরি ও গেট পিকআপ সক্রিয়'
                              : 'KG Daily Diary & Gate Pickup Active'),
                  ),
                  subtitle: Text(
                    s.isBn
                        ? 'আপনার প্রতিষ্ঠানের ধরন অনুযায়ী কনফিগার করা হয়েছে'
                        : 'Configured dynamically for your institution type',
                  ),
                ),
              ),
            ],

            // Recent Live Notifications Preview
            const SizedBox(height: 20),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  s.t('notices_title'),
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                ),
                TextButton(
                  onPressed: () => context.go('/notices'),
                  child: Text(s.isBn ? 'সব দেখুন' : 'View All'),
                ),
              ],
            ),
            if (realtime.items.isEmpty)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Center(
                    child: Text(
                      s.t('no_data'),
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: theme.colorScheme.onSurfaceVariant,
                      ),
                    ),
                  ),
                ),
              )
            else
              ...realtime.items.take(3).map((item) {
                return Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: item.read
                          ? theme.colorScheme.surfaceContainerHighest
                          : theme.colorScheme.primaryContainer,
                      child: Icon(
                        Icons.notifications_active_outlined,
                        size: 20,
                        color: theme.colorScheme.primary,
                      ),
                    ),
                    title: Text(
                      item.localizedTitle(bangla: s.isBn),
                      style: TextStyle(
                        fontWeight: item.read
                            ? FontWeight.normal
                            : FontWeight.bold,
                      ),
                    ),
                    subtitle: Text(
                      item.localizedMessage(bangla: s.isBn),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    trailing: Text(
                      DhakaTime.formatDate(item.createdAt, bangla: s.isBn),
                      style: theme.textTheme.labelSmall,
                    ),
                    onTap: () => context.go('/notices'),
                  ),
                );
              }),
          ],
        ),
      ),
    );
  }
}

class _HeroPill extends StatelessWidget {
  const _HeroPill({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.2),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        label,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 12,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

class _QuickActionCard extends StatelessWidget {
  const _QuickActionCard({
    required this.icon,
    required this.title,
    required this.color,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      elevation: 0,
      color: color.withValues(alpha: 0.08),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: color.withValues(alpha: 0.2)),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              CircleAvatar(
                radius: 20,
                backgroundColor: color.withValues(alpha: 0.16),
                child: Icon(icon, color: color),
              ),
              Text(
                title,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.titleSmall?.copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
