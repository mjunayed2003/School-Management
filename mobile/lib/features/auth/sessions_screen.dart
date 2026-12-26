import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/theme/brand_theme.dart';
import '../../core/utils/dhaka_time.dart';
import 'auth_state.dart';

class SessionsScreen extends ConsumerStatefulWidget {
  const SessionsScreen({super.key});

  @override
  ConsumerState<SessionsScreen> createState() => _SessionsScreenState();
}

class _SessionsScreenState extends ConsumerState<SessionsScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _sessions = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await ref.read(apiClientProvider).getJson('/auth/sessions');
      final raw = res['sessions'];
      setState(() {
        _sessions = raw is List
            ? raw
                  .whereType<Map>()
                  .map((e) => e.map((k, v) => MapEntry(k.toString(), v)))
                  .toList()
            : [];
        _loading = false;
      });
    } on ApiException catch (e) {
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  Future<void> _revoke(String id) async {
    try {
      await ref.read(apiClientProvider).deleteJson('/auth/sessions/$id');
      await _load();
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(e.message)));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(appStringsProvider);

    return Container(
      color: BrandColors.dashboardCanvas,
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            decoration: const BoxDecoration(
              color: BrandColors.surfaceWhite,
              border: Border(bottom: BorderSide(color: BrandColors.borderLight)),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  s.t('active_sessions'),
                  style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    color: BrandColors.darkInk,
                  ),
                ),
                TextButton(
                  onPressed: () =>
                      ref.read(authProvider.notifier).logout(allDevices: true),
                  child: Text(s.t('logout_all')),
                ),
              ],
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(
                    child: CircularProgressIndicator(
                      color: BrandColors.dashboardGreen,
                    ),
                  )
          : _error != null
          ? Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(_error!),
                  const SizedBox(height: 8),
                  FilledButton(onPressed: _load, child: Text(s.t('retry'))),
                ],
              ),
            )
          : RefreshIndicator(
              onRefresh: _load,
              child: _sessions.isEmpty
                  ? ListView(
                      children: [
                        const SizedBox(height: 80),
                        Center(child: Text(s.t('no_data'))),
                      ],
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.all(16),
                      itemCount: _sessions.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 8),
                      itemBuilder: (context, index) {
                        final item = _sessions[index];
                        final id = (item['id'] ?? '').toString();
                        final isCurrent = item['isCurrent'] == true;
                        final ua = (item['userAgent'] ?? 'Device').toString();
                        final ip = (item['ipAddress'] ?? '-').toString();
                        final createdAt = DhakaTime.formatDate(
                          item['createdAt']?.toString(),
                          bangla: s.isBn,
                          includeTime: true,
                        );
                        return Card(
                          child: ListTile(
                            leading: Icon(
                              isCurrent
                                  ? Icons.smartphone_rounded
                                  : Icons.devices_other_rounded,
                            ),
                            title: Text(
                              ua,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                            subtitle: Text('$ip • $createdAt'),
                            trailing: isCurrent
                                ? Chip(
                                    label: Text(s.isBn ? 'বর্তমান' : 'Current'),
                                  )
                                : IconButton(
                                    icon: const Icon(Icons.logout_rounded),
                                    onPressed: id.isEmpty
                                        ? null
                                        : () => _revoke(id),
                                  ),
                          ),
                        );
                      },
                    ),
            ),
          ),
        ],
      ),
    );
  }
}
