import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/realtime/socket_service.dart';
import '../../core/utils/dhaka_time.dart';

class NoticesScreen extends ConsumerStatefulWidget {
  const NoticesScreen({super.key});

  @override
  ConsumerState<NoticesScreen> createState() => _NoticesScreenState();
}

class _NoticesScreenState extends ConsumerState<NoticesScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _notices = [];

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Future<void> _loadAll() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final api = ref.read(apiClientProvider);

    try {
      final results = await Future.wait([
        api.getJson('/notices').catchError((_) => <String, dynamic>{}),
        api
            .getJson('/notifications/realtime/feed')
            .catchError((_) => <String, dynamic>{}),
      ]);

      final noticesRes = results[0];
      final rawNotices =
          noticesRes['data'] ?? noticesRes['items'] ?? noticesRes['notices'];

      final feedRes = results[1];
      final rawFeed = feedRes['items'];
      if (rawFeed is List) {
        ref
            .read(realtimeProvider.notifier)
            .hydrateFeed(
              rawFeed
                  .whereType<Map>()
                  .map(
                    (m) => LiveNotification.fromJson(
                      m.map((k, v) => MapEntry(k.toString(), v)),
                    ),
                  )
                  .toList(),
            );
      }

      setState(() {
        _notices = rawNotices is List
            ? rawNotices
                  .whereType<Map>()
                  .map((m) => m.map((k, v) => MapEntry(k.toString(), v)))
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

  Future<void> _markAllRead() async {
    ref.read(realtimeProvider.notifier).markReadLocal();
    try {
      await ref.read(apiClientProvider).postJson('/notifications/realtime/read');
    } catch (_) {
      // Best effort
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(appStringsProvider);
    final realtime = ref.watch(realtimeProvider);
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: Text(s.t('notices_title')),
        actions: [
          if (realtime.unreadCount > 0)
            TextButton(
              onPressed: _markAllRead,
              child: Text(s.isBn ? 'সব পঠিত' : 'Mark Read'),
            ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
          ? Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(_error!),
                  const SizedBox(height: 8),
                  FilledButton(onPressed: _loadAll, child: Text(s.t('retry'))),
                ],
              ),
            )
          : RefreshIndicator(
              onRefresh: _loadAll,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (realtime.items.isNotEmpty) ...[
                    Text(
                      s.isBn ? 'লাইভ নোটিফিকেশন' : 'Live Notifications',
                      style: theme.textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 8),
                    ...realtime.items.map((item) {
                      return Card(
                        margin: const EdgeInsets.only(bottom: 8),
                        child: ListTile(
                          leading: Icon(
                            Icons.notifications_rounded,
                            color: item.read
                                ? theme.colorScheme.outline
                                : theme.colorScheme.primary,
                          ),
                          title: Text(
                            item.localizedTitle(bangla: s.isBn),
                            style: TextStyle(
                              fontWeight: item.read
                                  ? FontWeight.normal
                                  : FontWeight.bold,
                            ),
                          ),
                          subtitle: Text(item.localizedMessage(bangla: s.isBn)),
                          trailing: Text(
                            DhakaTime.formatDate(item.createdAt, bangla: s.isBn),
                            style: theme.textTheme.labelSmall,
                          ),
                        ),
                      );
                    }),
                    const SizedBox(height: 16),
                  ],

                  Text(
                    s.isBn ? 'প্রতিষ্ঠানের নোটিশ বোর্ড' : 'Institution Notices',
                    style: theme.textTheme.titleSmall?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 8),
                  if (_notices.isEmpty)
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(24),
                        child: Center(child: Text(s.t('no_data'))),
                      ),
                    )
                  else
                    ..._notices.map((n) {
                      final title = (n['titleBn'] != null && s.isBn)
                          ? n['titleBn'].toString()
                          : (n['title'] ?? 'Notice').toString();
                      final body = (n['body'] ?? n['content'] ?? '').toString();
                      final date = DhakaTime.formatDate(
                        (n['publishedAt'] ?? n['createdAt'])?.toString(),
                        bangla: s.isBn,
                      );
                      return Card(
                        margin: const EdgeInsets.only(bottom: 10),
                        child: ListTile(
                          title: Text(
                            title,
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                          subtitle: body.isNotEmpty
                              ? Padding(
                                  padding: const EdgeInsets.only(top: 4),
                                  child: Text(
                                    body,
                                    maxLines: 3,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                )
                              : null,
                          trailing: Text(date, style: theme.textTheme.labelSmall),
                        ),
                      );
                    }),
                ],
              ),
            ),
    );
  }
}
