import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/utils/dhaka_time.dart';
import '../../core/utils/money_formatter.dart';

class FeesScreen extends ConsumerStatefulWidget {
  const FeesScreen({super.key});

  @override
  ConsumerState<FeesScreen> createState() => _FeesScreenState();
}

class _FeesScreenState extends ConsumerState<FeesScreen> {
  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _invoices = [];

  @override
  void initState() {
    super.initState();
    _loadFees();
  }

  Future<void> _loadFees() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await ref
          .read(apiClientProvider)
          .getJson('/finance/reports/due-list');
      final raw = res['data'] ?? res['items'] ?? res['invoices'];
      setState(() {
        _invoices = raw is List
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
    final theme = Theme.of(context);

    final totalDuePoisha = _invoices.fold<int>(0, (sum, inv) {
      final due = MoneyFormatter.parsePoisha(
        inv['dueAmount'] ?? inv['dueAmountPoisha'] ?? inv['netAmountPoisha'],
      );
      return sum + due;
    });

    return Scaffold(
      appBar: AppBar(
        title: Text(s.t('nav_fees')),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            onPressed: _loadFees,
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
                  Text(_error!, textAlign: TextAlign.center),
                  const SizedBox(height: 10),
                  FilledButton(onPressed: _loadFees, child: Text(s.t('retry'))),
                ],
              ),
            )
          : RefreshIndicator(
              onRefresh: _loadFees,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  // Total Due Summary Card (Integer Poisha ONLY!)
                  Card(
                    color: theme.colorScheme.primaryContainer,
                    child: Padding(
                      padding: const EdgeInsets.all(20),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            s.t('due_fees'),
                            style: theme.textTheme.labelLarge,
                          ),
                          const SizedBox(height: 6),
                          Text(
                            MoneyFormatter.formatBdt(
                              totalDuePoisha,
                              banglaDigits: s.isBn,
                            ),
                            style: theme.textTheme.headlineMedium?.copyWith(
                              fontWeight: FontWeight.bold,
                              color: theme.colorScheme.onPrimaryContainer,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),

                  if (_invoices.isEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 48),
                      child: Center(child: Text(s.t('no_data'))),
                    )
                  else
                    ..._invoices.map((inv) {
                      final invNo = (inv['invoiceNumber'] ?? inv['invoiceNo'] ?? '-')
                          .toString();
                      final period = (inv['billingMonth'] ?? inv['period'] ?? '-')
                          .toString();
                      final dueDate = DhakaTime.formatDate(
                        inv['dueDate']?.toString(),
                        bangla: s.isBn,
                      );
                      final duePoisha = MoneyFormatter.parsePoisha(
                        inv['dueAmount'] ??
                            inv['dueAmountPoisha'] ??
                            inv['netAmountPoisha'],
                      );
                      return Card(
                        margin: const EdgeInsets.only(bottom: 10),
                        child: ListTile(
                          leading: const CircleAvatar(
                            child: Icon(Icons.receipt_long_rounded),
                          ),
                          title: Text('$invNo • $period'),
                          subtitle: Text(
                            s.isBn ? 'শেষ তারিখ: $dueDate' : 'Due: $dueDate',
                          ),
                          trailing: Text(
                            MoneyFormatter.formatBdt(
                              duePoisha,
                              banglaDigits: s.isBn,
                            ),
                            style: theme.textTheme.titleSmall?.copyWith(
                              fontWeight: FontWeight.bold,
                              color: theme.colorScheme.primary,
                            ),
                          ),
                        ),
                      );
                    }),
                ],
              ),
            ),
    );
  }
}
