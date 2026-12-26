import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/theme/brand_theme.dart';
import '../../core/utils/dhaka_time.dart';
import '../../core/utils/money_formatter.dart';
import '../auth/auth_state.dart';
import 'dashboard_catalog.dart';

/// Unified, web-matched (`#F8F9FB` / `#2E7D32`) live dashboard workspace screen
/// powering every `/dashboard/*` module path with pull-to-refresh, search,
/// sub-tabs, and formatted live backend records.
class DashboardModuleScreen extends ConsumerStatefulWidget {
  const DashboardModuleScreen({super.key, required this.routePath});

  final String routePath;

  @override
  ConsumerState<DashboardModuleScreen> createState() =>
      _DashboardModuleScreenState();
}

class _DashboardModuleScreenState extends ConsumerState<DashboardModuleScreen> {
  int _selectedEndpointIdx = 0;
  bool _loading = false;
  String? _error;
  List<Map<String, dynamic>> _items = const [];
  Map<String, dynamic>? _summaryMap;
  String _searchQuery = '';

  // Change-password state for `/dashboard/settings/security`
  final _currentPwdCtrl = TextEditingController();
  final _newPwdCtrl = TextEditingController();
  bool _changingPwd = false;
  String? _pwdNotice;

  DashboardNavItem? get _item => findDashboardItemByPath(widget.routePath);

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  @override
  void didUpdateWidget(covariant DashboardModuleScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.routePath != widget.routePath) {
      _selectedEndpointIdx = 0;
      _searchQuery = '';
      _loadData();
    }
  }

  @override
  void dispose() {
    _currentPwdCtrl.dispose();
    _newPwdCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadData({bool forceRefresh = false}) async {
    final item = _item;
    if (item == null || item.endpoints.isEmpty) {
      if (mounted) {
        setState(() {
          _loading = false;
          _error = null;
          _items = const [];
          _summaryMap = null;
        });
      }
      return;
    }

    final ep =
        item.endpoints[_selectedEndpointIdx.clamp(0, item.endpoints.length - 1)];
    final api = ref.read(apiClientProvider);
    final query = ep.queryParams.isEmpty ? null : ep.queryParams;

    // Instant render from in-memory cache with ZERO loading flicker and ZERO API call
    if (!forceRefresh) {
      final cached = api.peekCachedJson(ep.path, queryParameters: query);
      if (cached != null) {
        final extracted = _extractList(cached);
        if (mounted) {
          setState(() {
            _items = extracted;
            _summaryMap = extracted.isEmpty ? cached : null;
            _error = null;
            _loading = false;
          });
        }
        return;
      }
    }

    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final res = await api.getJson(
        ep.path,
        queryParameters: query,
        forceRefresh: forceRefresh,
      );

      final extracted = _extractList(res);
      if (mounted) {
        setState(() {
          _items = extracted;
          _summaryMap = extracted.isEmpty ? res : null;
          _loading = false;
        });
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _error = e.message;
          _loading = false;
        });
      }
    }
  }

  List<Map<String, dynamic>> _extractList(Map<String, dynamic> res) {
    for (final key in const [
      'data',
      'items',
      'records',
      'users',
      'roles',
      'students',
      'teachers',
      'staff',
      'sections',
      'years',
      'cycles',
      'applications',
      'accounts',
      'vouchers',
      'runs',
      'books',
      'routes',
      'vehicles',
      'devices',
      'pages',
      'news',
      'assets',
      'events',
      'complaints',
      'visitors',
      'branches',
      'tickets',
      'logs',
      'invoices',
      'endpoints',
      'keys',
    ]) {
      final candidate = res[key];
      if (candidate is List) {
        return candidate
            .whereType<Map>()
            .map((m) => m.map((k, v) => MapEntry(k.toString(), v)))
            .toList();
      }
    }
    return const [];
  }

  Future<void> _submitChangePassword(bool isBn) async {
    if (_currentPwdCtrl.text.isEmpty || _newPwdCtrl.text.length < 10) {
      setState(() {
        _pwdNotice = isBn
            ? 'বর্তমান পাসওয়ার্ড ও কমপক্ষে ১০ অক্ষরের নতুন পাসওয়ার্ড দিন।'
            : 'Provide current password and a new password (min 10 chars).';
      });
      return;
    }
    setState(() {
      _changingPwd = true;
      _pwdNotice = null;
    });
    try {
      await ref
          .read(apiClientProvider)
          .postJson(
            '/auth/change-password',
            data: {
              'currentPassword': _currentPwdCtrl.text,
              'newPassword': _newPwdCtrl.text,
            },
          );
      _currentPwdCtrl.clear();
      _newPwdCtrl.clear();
      if (mounted) {
        setState(() {
          _changingPwd = false;
          _pwdNotice = isBn
              ? 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।'
              : 'Password updated successfully.';
        });
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _changingPwd = false;
          _pwdNotice = e.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(localeProvider) == AppLanguage.bn;
    final user = ref.watch(authProvider).user;
    final item = _item;

    if (item == null) {
      return Center(
        child: Text(isBn ? 'মডিউল পাওয়া যায়নি' : 'Module not found'),
      );
    }

    final isSecurityPage = item.id == 'sec';
    final filteredItems = _searchQuery.trim().isEmpty
        ? _items
        : _items.where((row) {
            final q = _searchQuery.trim().toLowerCase();
            return row.values.any(
              (v) => v != null && v.toString().toLowerCase().contains(q),
            );
          }).toList();

    return Container(
      color: BrandColors.dashboardCanvas,
      child: RefreshIndicator(
        color: BrandColors.dashboardGreen,
        onRefresh: () => _loadData(forceRefresh: true),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: ClampingScrollPhysics(),
          ),
          padding: const EdgeInsets.all(16),
          children: [
            // Web-style flat module header card
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: BrandColors.surfaceWhite,
                border: Border.all(color: BrandColors.borderLight),
                borderRadius: BorderRadius.circular(4),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 38,
                        height: 38,
                        decoration: BoxDecoration(
                          color: BrandColors.dashboardGreenTint,
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: Icon(
                          item.activeIcon,
                          color: BrandColors.dashboardGreen,
                          size: 20,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              isBn ? item.sectionBn : item.sectionEn,
                              style: const TextStyle(
                                color: BrandColors.dashboardGreen,
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 0.9,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              isBn ? item.titleBn : item.titleEn,
                              style: const TextStyle(
                                color: BrandColors.darkInk,
                                fontSize: 17,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (_items.isNotEmpty)
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: BrandColors.dashboardGreenTint,
                            borderRadius: BorderRadius.circular(3),
                          ),
                          child: Text(
                            isBn
                                ? MoneyFormatter.toBanglaDigits(
                                    '${filteredItems.length}',
                                  )
                                : '${filteredItems.length}',
                            style: const TextStyle(
                              fontFamily: 'monospace',
                              color: BrandColors.dashboardGreen,
                              fontWeight: FontWeight.w700,
                              fontSize: 12,
                            ),
                          ),
                        ),
                    ],
                  ),
                  if ((isBn ? item.descBn : item.descEn).isNotEmpty) ...[
                    const SizedBox(height: 10),
                    Text(
                      isBn ? item.descBn : item.descEn,
                      style: const TextStyle(
                        color: BrandColors.textSecondary,
                        fontSize: 13,
                        height: 1.45,
                      ),
                    ),
                  ],

                  // Sub-tabs when module exposes multiple endpoints (e.g. Students | Teachers)
                  if (item.endpoints.length > 1) ...[
                    const SizedBox(height: 14),
                    const Divider(),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: List.generate(item.endpoints.length, (i) {
                        final ep = item.endpoints[i];
                        final active = i == _selectedEndpointIdx;
                        return InkWell(
                          onTap: () {
                            if (!active) {
                              setState(() => _selectedEndpointIdx = i);
                              _loadData();
                            }
                          },
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 7,
                            ),
                            decoration: BoxDecoration(
                              color: active
                                  ? BrandColors.dashboardGreen
                                  : BrandColors.surfaceBand,
                              border: Border.all(
                                color: active
                                    ? BrandColors.dashboardGreen
                                    : BrandColors.borderLight,
                              ),
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: Text(
                              isBn ? ep.labelBn : ep.labelEn,
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: active
                                    ? Colors.white
                                    : BrandColors.textBody,
                              ),
                            ),
                          ),
                        );
                      }),
                    ),
                  ],
                ],
              ),
            ),

            const SizedBox(height: 14),

            // Special Security Settings View
            if (isSecurityPage) ...[
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: BrandColors.surfaceWhite,
                  border: Border.all(color: BrandColors.borderLight),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          isBn
                              ? 'টু-ফ্যাক্টর সুরক্ষা (2FA)'
                              : 'Two-Factor Auth (2FA)',
                          style: const TextStyle(
                            fontWeight: FontWeight.w700,
                            color: BrandColors.darkInk,
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 3,
                          ),
                          decoration: BoxDecoration(
                            color: (user?.twoFactorEnabled ?? false)
                                ? BrandColors.dashboardGreenTint
                                : Colors.amber.shade50,
                            borderRadius: BorderRadius.circular(3),
                          ),
                          child: Text(
                            (user?.twoFactorEnabled ?? false)
                                ? (isBn ? 'চালু আছে' : 'ENABLED')
                                : (isBn ? 'বন্ধ আছে' : 'NOT ENABLED'),
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: (user?.twoFactorEnabled ?? false)
                                  ? BrandColors.dashboardGreen
                                  : Colors.amber.shade900,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    OutlinedButton.icon(
                      onPressed: () => context.go('/sessions'),
                      icon: const Icon(Icons.devices_rounded, size: 18),
                      label: Text(
                        isBn
                            ? 'সক্রিয় সেশনসমূহ দেখুন'
                            : 'Manage Active Sessions',
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: BrandColors.surfaceWhite,
                  border: Border.all(color: BrandColors.borderLight),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      isBn ? 'পাসওয়ার্ড পরিবর্তন করুন' : 'Change Password',
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 15,
                        color: BrandColors.darkInk,
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _currentPwdCtrl,
                      obscureText: true,
                      decoration: InputDecoration(
                        isDense: true,
                        labelText: isBn
                            ? 'বর্তমান পাসওয়ার্ড'
                            : 'Current Password',
                      ),
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      controller: _newPwdCtrl,
                      obscureText: true,
                      decoration: InputDecoration(
                        isDense: true,
                        labelText: isBn
                            ? 'নতুন পাসওয়ার্ড (কমপক্ষে ১০ অক্ষর)'
                            : 'New Password (min 10 chars)',
                      ),
                    ),
                    if (_pwdNotice != null) ...[
                      const SizedBox(height: 10),
                      Text(
                        _pwdNotice!,
                        style: const TextStyle(
                          fontSize: 12.5,
                          color: BrandColors.dashboardGreen,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                    const SizedBox(height: 14),
                    SizedBox(
                      height: 44,
                      child: FilledButton(
                        onPressed: _changingPwd
                            ? null
                            : () => _submitChangePassword(isBn),
                        style: FilledButton.styleFrom(
                          backgroundColor: BrandColors.dashboardGreen,
                        ),
                        child: Text(
                          isBn ? 'পাসওয়ার্ড আপডেট করুন' : 'Update Password',
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ] else ...[
              // Search Filter Box when list has items
              if (_items.length > 3) ...[
                TextField(
                  onChanged: (v) => setState(() => _searchQuery = v),
                  decoration: InputDecoration(
                    isDense: true,
                    prefixIcon: const Icon(Icons.search_rounded, size: 18),
                    hintText: isBn ? 'খুঁজুন...' : 'Search records...',
                  ),
                ),
                const SizedBox(height: 12),
              ],

              if (_loading)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 48),
                  child: Center(
                    child: CircularProgressIndicator(
                      color: BrandColors.dashboardGreen,
                    ),
                  ),
                )
              else if (_error != null)
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    color: BrandColors.surfaceWhite,
                    border: Border.all(color: BrandColors.borderLight),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Column(
                    children: [
                      Text(
                        _error!,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: BrandColors.textSecondary,
                          fontSize: 13,
                        ),
                      ),
                      const SizedBox(height: 12),
                      FilledButton(
                        onPressed: () => _loadData(forceRefresh: true),
                        style: FilledButton.styleFrom(
                          backgroundColor: BrandColors.dashboardGreen,
                        ),
                        child: Text(isBn ? 'আবার চেষ্টা করুন' : 'Retry'),
                      ),
                    ],
                  ),
                )
              else if (filteredItems.isNotEmpty)
                Container(
                  decoration: BoxDecoration(
                    color: BrandColors.surfaceWhite,
                    border: Border.all(color: BrandColors.borderLight),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Column(
                    children: [
                      for (var i = 0; i < filteredItems.length; i++) ...[
                        if (i > 0) const Divider(),
                        _RecordRowTile(record: filteredItems[i], isBn: isBn),
                      ],
                    ],
                  ),
                )
              else if (_summaryMap != null && _summaryMap!.isNotEmpty)
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: BrandColors.surfaceWhite,
                    border: Border.all(color: BrandColors.borderLight),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: _summaryMap!.entries
                        .where(
                          (e) =>
                              e.value != null &&
                              e.value is! Map &&
                              e.value is! List,
                        )
                        .take(10)
                        .map(
                          (e) => Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  e.key,
                                  style: const TextStyle(
                                    color: BrandColors.textMuted,
                                    fontSize: 12.5,
                                  ),
                                ),
                                Flexible(
                                  child: Text(
                                    e.value.toString(),
                                    textAlign: TextAlign.end,
                                    style: const TextStyle(
                                      fontFamily: 'monospace',
                                      fontWeight: FontWeight.w700,
                                      fontSize: 12.5,
                                      color: BrandColors.darkInk,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        )
                        .toList(),
                  ),
                )
              else
                Container(
                  padding: const EdgeInsets.all(28),
                  decoration: BoxDecoration(
                    color: BrandColors.surfaceWhite,
                    border: Border.all(color: BrandColors.borderLight),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Column(
                    children: [
                      Icon(
                        item.icon,
                        size: 32,
                        color: BrandColors.textSubtle,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        isBn
                            ? 'এই মডিউলে এখনো কোনো রেকর্ড নেই'
                            : 'No records found in this module yet',
                        style: const TextStyle(
                          color: BrandColors.textMuted,
                          fontSize: 13,
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ],
        ),
      ),
    );
  }
}

class _RecordRowTile extends StatelessWidget {
  const _RecordRowTile({required this.record, required this.isBn});

  final Map<String, dynamic> record;
  final bool isBn;

  String _pickTitle() {
    for (final key in [
      if (isBn) 'nameBn',
      if (isBn) 'titleBn',
      'fullName',
      'name',
      'nameEn',
      'title',
      'subject',
      'code',
      'ticketNumber',
      'voucherNumber',
      'invoiceNumber',
      'email',
      'id',
    ]) {
      final v = record[key]?.toString().trim();
      if (v != null && v.isNotEmpty) return v;
    }
    return isBn ? 'রেকর্ড' : 'Record';
  }

  String _pickSubtitle() {
    final parts = <String>[];
    for (final key in const [
      'studentId',
      'employeeCode',
      'rollNumber',
      'email',
      'role',
      'category',
      'period',
      'type',
    ]) {
      final v = record[key]?.toString().trim();
      if (v != null && v.isNotEmpty && v != _pickTitle()) {
        parts.add(v);
        if (parts.length == 2) break;
      }
    }
    final dateRaw = (record['createdAt'] ?? record['date'] ?? record['startDate'])
        ?.toString();
    if (dateRaw != null && dateRaw.isNotEmpty) {
      final formatted = DhakaTime.formatDate(dateRaw, bangla: isBn);
      if (formatted != '-') parts.add(formatted);
    }
    return parts.join(' • ');
  }

  String? _pickBadge() {
    final status = record['status']?.toString().trim();
    if (status != null && status.isNotEmpty) return status;
    final poisha = record['amountPoisha'] ?? record['netAmountPoisha'];
    if (poisha != null) {
      return MoneyFormatter.formatBdt(
        MoneyFormatter.parsePoisha(poisha),
        banglaDigits: isBn,
      );
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final title = _pickTitle();
    final subtitle = _pickSubtitle();
    final badge = _pickBadge();

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: BrandColors.darkInk,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                if (subtitle.isNotEmpty) ...[
                  const SizedBox(height: 3),
                  Text(
                    subtitle,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: BrandColors.textMuted,
                      fontSize: 12,
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (badge != null) ...[
            const SizedBox(width: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: BrandColors.surfaceBand,
                border: Border.all(color: BrandColors.borderLight),
                borderRadius: BorderRadius.circular(3),
              ),
              child: Text(
                badge,
                style: const TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  color: BrandColors.darkSlate,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
