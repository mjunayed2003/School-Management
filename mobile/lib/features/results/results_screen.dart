import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/theme/brand_theme.dart';
import '../../core/utils/dhaka_time.dart';

class ResultsScreen extends ConsumerStatefulWidget {
  const ResultsScreen({super.key});

  @override
  ConsumerState<ResultsScreen> createState() => _ResultsScreenState();
}

class _ResultsScreenState extends ConsumerState<ResultsScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _exams = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load({bool forceRefresh = false}) async {
    final api = ref.read(apiClientProvider);
    final cached = forceRefresh ? null : api.peekCachedJson('/exams');
    if (cached != null) {
      final raw = cached['data'] ?? cached['items'] ?? cached['exams'];
      setState(() {
        _exams = raw is List
            ? raw
                  .whereType<Map>()
                  .map((m) => m.map((k, v) => MapEntry(k.toString(), v)))
                  .toList()
            : [];
        _error = null;
        _loading = false;
      });
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await api.getJson('/exams', forceRefresh: forceRefresh);
      final raw = res['data'] ?? res['items'] ?? res['exams'];
      setState(() {
        _exams = raw is List
            ? raw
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

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(appStringsProvider);

    return Container(
      color: BrandColors.dashboardCanvas,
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
                  FilledButton(
                    onPressed: () => _load(forceRefresh: true),
                    child: Text(s.t('retry')),
                  ),
                ],
              ),
            )
          : _exams.isEmpty
          ? Center(child: Text(s.t('no_data')))
          : RefreshIndicator(
              onRefresh: () => _load(forceRefresh: true),
              child: ListView.separated(
                padding: const EdgeInsets.all(16),
                itemCount: _exams.length,
                separatorBuilder: (_, _) => const SizedBox(height: 8),
                itemBuilder: (context, index) {
                  final ex = _exams[index];
                  final name = (ex['name'] ?? ex['title'] ?? 'Exam').toString();
                  final status = (ex['status'] ?? '-').toString();
                  final date = DhakaTime.formatDate(
                    ex['startDate']?.toString(),
                    bangla: s.isBn,
                  );
                  return Card(
                    child: ListTile(
                      leading: const CircleAvatar(
                        child: Icon(Icons.assignment_turned_in_rounded),
                      ),
                      title: Text(name),
                      subtitle: Text(date),
                      trailing: Chip(label: Text(status)),
                    ),
                  );
                },
              ),
            ),
    );
  }
}
