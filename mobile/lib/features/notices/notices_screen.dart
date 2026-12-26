import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/realtime/socket_service.dart';
import '../../core/theme/brand_theme.dart';
import '../../core/utils/dhaka_time.dart';
import '../../core/utils/money_formatter.dart';
import '../auth/auth_state.dart';

enum _NoticesTab { list, compose }

/// Mirrors `http://demo.localhost:3000/dashboard/notices` (`NoticesStaffPage`)
/// in strict 4-corner (`BorderRadius.zero`) PeopleDesk green (`#2E7D32`) style:
/// - Header card with `All Notices (N)` & `+ Compose New Notice` tabs (RBAC-gated)
/// - Notice cards with Status badge, Pinned badge, Audience, SMS indicator,
///   bordered body preview, Author, `View Full` modal, and `Approve & Publish`
/// - Full Compose New Notice form (`POST /notices`) with audience/level/role & checkboxes
/// - Event-driven RAM cache via [ApiClient] (`peekCachedJson` + mutation invalidation)
class NoticesScreen extends ConsumerStatefulWidget {
  const NoticesScreen({super.key});

  @override
  ConsumerState<NoticesScreen> createState() => _NoticesScreenState();
}

class _NoticesScreenState extends ConsumerState<NoticesScreen> {
  _NoticesTab _activeTab = _NoticesTab.list;
  bool _loading = true;
  bool _submitting = false;
  String? _error;
  String? _feedback;
  List<Map<String, dynamic>> _notices = const [];
  List<Map<String, dynamic>> _levels = const [];

  // Composer form state
  final _titleCtrl = TextEditingController();
  final _bodyCtrl = TextEditingController();
  String _targetType = 'ALL'; // ALL | ROLE | LEVEL
  String _targetRole = 'GUARDIAN';
  String _targetLevelId = '';
  bool _isPinned = false;
  bool _isPublic = false;
  bool _sendSms = false;
  bool _publishNow = true;

  bool get _canPublish {
    final user = ref.read(authProvider).user;
    if (user == null) return false;
    return user.isPrincipalOrAdmin || user.hasPermission('notice.publish');
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _loadAll();
    });
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _bodyCtrl.dispose();
    super.dispose();
  }

  List<Map<String, dynamic>> _extractList(Map<String, dynamic> res) {
    for (final k in const ['data', 'items', 'notices', 'levels']) {
      final raw = res[k];
      if (raw is List) {
        return raw
            .whereType<Map>()
            .map((m) => m.map((key, val) => MapEntry(key.toString(), val)))
            .toList();
      }
    }
    return const [];
  }

  String _stripHtml(String raw) {
    return raw
        .replaceAll(RegExp(r'<br\s*/?>', caseSensitive: false), '\n')
        .replaceAll(RegExp(r'</p>', caseSensitive: false), '\n')
        .replaceAll(RegExp(r'<[^>]*>'), '')
        .replaceAll('&nbsp;', ' ')
        .replaceAll('&amp;', '&')
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .trim();
  }

  Future<void> _loadAll({bool forceRefresh = false}) async {
    final api = ref.read(apiClientProvider);
    final canPub = _canPublish;
    const noticesQuery = {'limit': 50};

    final cachedNotices = forceRefresh
        ? null
        : api.peekCachedJson('/notices', queryParameters: noticesQuery);
    final cachedFeed = forceRefresh
        ? null
        : api.peekCachedJson('/notifications/realtime/feed');
    final cachedLevels = (!canPub || forceRefresh)
        ? null
        : api.peekCachedJson('/academic-structure/levels');

    if (cachedNotices != null &&
        cachedFeed != null &&
        (!canPub || cachedLevels != null)) {
      _applyLoadedData(
        noticesRes: cachedNotices,
        feedRes: cachedFeed,
        levelsRes: cachedLevels,
      );
      return;
    }

    if (mounted) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }

    try {
      final results = await Future.wait<Map<String, dynamic>>([
        api.getJson(
          '/notices',
          queryParameters: noticesQuery,
          forceRefresh: forceRefresh,
        ),
        api
            .getJson(
              '/notifications/realtime/feed',
              forceRefresh: forceRefresh,
            )
            .catchError((_) => <String, dynamic>{}),
        if (canPub)
          api
              .getJson(
                '/academic-structure/levels',
                forceRefresh: forceRefresh,
              )
              .catchError((_) => <String, dynamic>{})
        else
          Future.value(const <String, dynamic>{}),
      ]);

      _applyLoadedData(
        noticesRes: results[0],
        feedRes: results[1],
        levelsRes: canPub ? results[2] : null,
      );
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _error = e.message;
          _loading = false;
        });
      }
    }
  }

  void _applyLoadedData({
    required Map<String, dynamic> noticesRes,
    required Map<String, dynamic> feedRes,
    Map<String, dynamic>? levelsRes,
  }) {
    final rawFeed = feedRes['items'];
    if (rawFeed is List && ref.read(realtimeProvider).items.isEmpty) {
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

    final parsedNotices = _extractList(noticesRes);
    final parsedLevels = levelsRes != null ? _extractList(levelsRes) : _levels;

    if (!mounted) return;
    setState(() {
      _notices = parsedNotices;
      _levels = parsedLevels;
      if (_targetLevelId.isEmpty && parsedLevels.isNotEmpty) {
        _targetLevelId = (parsedLevels.first['id'] ?? '').toString();
      }
      _error = null;
      _loading = false;
    });
  }

  Future<void> _handleCreateNotice(bool isBn) async {
    final title = _titleCtrl.text.trim();
    final body = _bodyCtrl.text.trim();
    if (title.length < 3 || body.isEmpty) {
      setState(() {
        _error = isBn
            ? 'শিরোনাম (কমপক্ষে ৩ অক্ষর) ও বিবরণ আবশ্যক।'
            : 'Title (min 3 chars) and body are required.';
        _feedback = null;
      });
      return;
    }

    setState(() {
      _submitting = true;
      _error = null;
      _feedback = null;
    });

    try {
      final payload = <String, dynamic>{
        'title': title,
        'body': body,
        'isRichText': false,
        'targetType': _targetType,
        'isPinned': _isPinned,
        'isPublic': _isPublic,
        'sendSms': _sendSms,
        'publishNow': _publishNow,
      };
      if (_targetType == 'ROLE') {
        payload['targetRoles'] = [_targetRole];
      }
      if (_targetType == 'LEVEL' && _targetLevelId.isNotEmpty) {
        payload['targetLevelIds'] = [_targetLevelId];
      }

      await ref.read(apiClientProvider).postJson('/notices', data: payload);

      _titleCtrl.clear();
      _bodyCtrl.clear();
      if (mounted) {
        setState(() {
          _isPinned = false;
          _isPublic = false;
          _sendSms = false;
          _activeTab = _NoticesTab.list;
          _feedback = _publishNow
              ? (isBn
                    ? 'নোটিশ সফলভাবে প্রকাশিত হয়েছে!'
                    : 'Notice published successfully!')
              : (isBn
                    ? 'নোটিশ খসড়া হিসেবে সংরক্ষিত হয়েছে।'
                    : 'Notice saved as draft / pending approval.');
        });
      }
      await _loadAll(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) {
        setState(() => _error = e.message);
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _handleApproveNotice(String id, bool isBn) async {
    if (id.isEmpty) return;
    setState(() {
      _submitting = true;
      _error = null;
      _feedback = null;
    });
    try {
      await ref
          .read(apiClientProvider)
          .postJson(
            '/notices/${Uri.encodeComponent(id)}/approve',
            data: {'approved': true},
          );
      if (mounted) {
        setState(() {
          _feedback = isBn
              ? 'নোটিশ অনুমোদিত ও প্রকাশিত হয়েছে!'
              : 'Notice approved and published!';
        });
      }
      await _loadAll(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) {
        setState(() => _error = e.message);
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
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

  void _openNoticeModal(Map<String, dynamic> notice, bool isBn) {
    final title = (isBn && notice['titleBn'] != null)
        ? notice['titleBn'].toString()
        : (notice['title'] ?? 'Notice').toString();
    final body = _stripHtml(
      (notice['body'] ?? notice['content'] ?? '').toString(),
    );
    final targetType = (notice['targetType'] ?? 'ALL').toString();
    final date = DhakaTime.formatDate(
      (notice['publishedAt'] ?? notice['createdAt'])?.toString(),
      bangla: isBn,
    );

    showDialog<void>(
      context: context,
      builder: (dialogCtx) {
        return Dialog(
          backgroundColor: BrandColors.surfaceWhite,
          shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
          insetPadding: const EdgeInsets.symmetric(
            horizontal: 16,
            vertical: 24,
          ),
          child: Container(
            key: const Key('notice_full_modal'),
            decoration: BoxDecoration(
              color: BrandColors.surfaceWhite,
              border: Border.all(color: BrandColors.borderLight),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Modal Header
                Container(
                  padding: const EdgeInsets.fromLTRB(16, 14, 10, 14),
                  decoration: const BoxDecoration(
                    border: Border(
                      bottom: BorderSide(color: BrandColors.borderLight),
                    ),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          title,
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                            color: BrandColors.darkInk,
                          ),
                        ),
                      ),
                      IconButton(
                        visualDensity: VisualDensity.compact,
                        onPressed: () => Navigator.of(dialogCtx).pop(),
                        icon: const Icon(Icons.close_rounded, size: 20),
                      ),
                    ],
                  ),
                ),

                // Modal Body
                Flexible(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              '${isBn ? 'প্রাপক:' : 'Audience:'} $targetType',
                              style: const TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: BrandColors.textMuted,
                              ),
                            ),
                            Text(
                              date,
                              style: const TextStyle(
                                fontSize: 11.5,
                                fontFamily: 'monospace',
                                color: BrandColors.textMuted,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: BrandColors.surfaceBand,
                            border: Border.all(color: BrandColors.borderLight),
                          ),
                          child: Text(
                            body.isEmpty
                                ? (isBn ? 'কোনো বিবরণ নেই।' : 'No content.')
                                : body,
                            style: const TextStyle(
                              fontSize: 13.5,
                              color: BrandColors.darkInk,
                              height: 1.5,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),

                // Modal Footer
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 12,
                  ),
                  decoration: const BoxDecoration(
                    border: Border(
                      top: BorderSide(color: BrandColors.borderLight),
                    ),
                  ),
                  child: Align(
                    alignment: Alignment.centerRight,
                    child: _SquareBtn(
                      label: isBn ? 'বন্ধ করুন' : 'Close',
                      primary: false,
                      onTap: () => Navigator.of(dialogCtx).pop(),
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(appStringsProvider);
    final isBn = s.isBn;
    final realtime = ref.watch(realtimeProvider);
    final user = ref.watch(authProvider).user;
    final canPublish =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('notice.publish'));
    final canApprove =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('notice.approve'));

    final countLabel = isBn
        ? MoneyFormatter.toBanglaDigits('${_notices.length}')
        : '${_notices.length}';

    return Container(
      color: BrandColors.dashboardCanvas,
      child: RefreshIndicator(
        color: BrandColors.dashboardGreen,
        onRefresh: () => _loadAll(forceRefresh: true),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: ClampingScrollPhysics(),
          ),
          padding: const EdgeInsets.all(14),
          children: [
            // 1. Web-matched 4-Corner Header Card with Tabs
            Container(
              key: const Key('notices_header_card'),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: BrandColors.surfaceWhite,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    isBn ? 'নোটিশ বোর্ড ও প্রকাশনা' : 'Notice Board & Publishing',
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: BrandColors.darkInk,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    isBn
                        ? 'প্রতিষ্ঠানব্যাপী বা শ্রেণিভিত্তিক নোটিশ প্রকাশ, পিন করা ও অনুমোদন ব্যবস্থাপনা।'
                        : 'Publish institution-wide or class-targeted notices with pinning, public website sync, and approval workflow.',
                    style: const TextStyle(
                      fontSize: 12,
                      color: BrandColors.textMuted,
                      height: 1.4,
                    ),
                  ),
                  const SizedBox(height: 14),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      _SquareBtn(
                        key: const Key('notices_tab_list'),
                        label: isBn
                            ? 'সকল নোটিশ ($countLabel)'
                            : 'All Notices ($countLabel)',
                        primary: _activeTab == _NoticesTab.list,
                        onTap: () => setState(() {
                          _activeTab = _NoticesTab.list;
                          _error = null;
                        }),
                      ),
                      if (canPublish)
                        _SquareBtn(
                          key: const Key('notices_tab_compose'),
                          label: isBn
                              ? '+ নতুন নোটিশ লিখুন'
                              : '+ Compose New Notice',
                          primary: _activeTab == _NoticesTab.compose,
                          onTap: () => setState(() {
                            _activeTab = _NoticesTab.compose;
                            _error = null;
                            _feedback = null;
                          }),
                        ),
                    ],
                  ),
                ],
              ),
            ),

            // 2. Error / Feedback Banners (4-corner)
            if (_error != null) ...[
              const SizedBox(height: 12),
              Container(
                key: const Key('notices_error_banner'),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFFFF1F2),
                  border: Border.all(color: const Color(0xFFFECDD3)),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.warning_amber_rounded,
                      size: 17,
                      color: Color(0xFFE11D48),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _error!,
                        style: const TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                          color: Color(0xFF9F1239),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
            if (_feedback != null) ...[
              const SizedBox(height: 12),
              Container(
                key: const Key('notices_feedback_banner'),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: BrandColors.dashboardGreenTint,
                  border: Border.all(color: const Color(0xFFA7F3D0)),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.check_circle_outline_rounded,
                      size: 17,
                      color: BrandColors.dashboardGreen,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _feedback!,
                        style: const TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                          color: BrandColors.dashboardGreen,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],

            const SizedBox(height: 14),

            // 3. Active Tab Content: LIST vs COMPOSE
            if (_activeTab == _NoticesTab.compose && canPublish)
              _buildComposerForm(isBn)
            else ...[
              // Live Notifications Strip (if any unread/live alerts exist)
              if (realtime.items.isNotEmpty) ...[
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: BrandColors.surfaceWhite,
                    border: Border.all(color: BrandColors.borderLight),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            isBn ? 'লাইভ নোটিফিকেশন' : 'Live Notifications',
                            style: const TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w800,
                              color: BrandColors.darkInk,
                            ),
                          ),
                          if (realtime.unreadCount > 0)
                            InkWell(
                              onTap: _markAllRead,
                              child: Text(
                                isBn ? 'সব পঠিত' : 'Mark All Read',
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                  color: BrandColors.dashboardGreen,
                                ),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      for (var i = 0; i < realtime.items.take(3).length; i++) ...[
                        if (i > 0) const Divider(),
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 7),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Icon(
                                Icons.notifications_active_outlined,
                                size: 16,
                                color: realtime.items[i].read
                                    ? BrandColors.textSubtle
                                    : BrandColors.dashboardGreen,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      realtime.items[i].localizedTitle(
                                        bangla: isBn,
                                      ),
                                      style: TextStyle(
                                        fontSize: 12.5,
                                        fontWeight: realtime.items[i].read
                                            ? FontWeight.w500
                                            : FontWeight.w700,
                                        color: BrandColors.darkInk,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      realtime.items[i].localizedMessage(
                                        bangla: isBn,
                                      ),
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 11.5,
                                        color: BrandColors.textMuted,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 6),
                              Text(
                                DhakaTime.formatDate(
                                  realtime.items[i].createdAt,
                                  bangla: isBn,
                                ),
                                style: const TextStyle(
                                  fontSize: 10.5,
                                  color: BrandColors.textSubtle,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 14),
              ],

              if (_loading)
                Container(
                  padding: const EdgeInsets.all(36),
                  decoration: BoxDecoration(
                    color: BrandColors.surfaceWhite,
                    border: Border.all(color: BrandColors.borderLight),
                  ),
                  child: Column(
                    children: [
                      const CircularProgressIndicator(
                        color: BrandColors.dashboardGreen,
                      ),
                      const SizedBox(height: 12),
                      Text(
                        isBn ? 'নোটিশ লোড হচ্ছে...' : 'Loading notices...',
                        style: const TextStyle(
                          fontSize: 13,
                          color: BrandColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                )
              else if (_notices.isEmpty)
                Container(
                  padding: const EdgeInsets.all(28),
                  decoration: BoxDecoration(
                    color: BrandColors.surfaceWhite,
                    border: Border.all(color: BrandColors.borderLight),
                  ),
                  child: Text(
                    canPublish
                        ? (isBn
                              ? 'এখনো কোনো নোটিশ প্রকাশিত হয়নি। প্রথম নোটিশ দিতে "+ নতুন নোটিশ লিখুন" ক্লিক করুন।'
                              : 'No notices published yet. Tap "+ Compose New Notice" to publish the first notice.')
                        : (isBn
                              ? 'এখনো কোনো নোটিশ প্রকাশিত হয়নি।'
                              : 'No notices published yet.'),
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 13,
                      color: BrandColors.textMuted,
                      height: 1.45,
                    ),
                  ),
                )
              else
                Column(
                  children: _notices
                      .map(
                        (n) => Padding(
                          padding: const EdgeInsets.only(bottom: 12),
                          child: _NoticeBoardCard(
                            notice: n,
                            bodyPlain: _stripHtml(
                              (n['body'] ?? n['content'] ?? '').toString(),
                            ),
                            isBn: isBn,
                            canApprove: canApprove,
                            submitting: _submitting,
                            onViewFull: () => _openNoticeModal(n, isBn),
                            onApprove: () => _handleApproveNotice(
                              (n['id'] ?? '').toString(),
                              isBn,
                            ),
                          ),
                        ),
                      )
                      .toList(),
                ),
            ],
            const SizedBox(height: 16),
          ],
        ),
      ),
    );
  }

  Widget _buildComposerForm(bool isBn) {
    return Container(
      key: const Key('notices_compose_form'),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            isBn ? 'নতুন নোটিশ রচনা করুন' : 'Compose New Notice',
            style: const TextStyle(
              fontSize: 15.5,
              fontWeight: FontWeight.w800,
              color: BrandColors.darkInk,
            ),
          ),
          const SizedBox(height: 14),

          _FieldLabel(isBn ? 'নোটিশের শিরোনাম *' : 'Notice Title *'),
          const SizedBox(height: 5),
          TextField(
            key: const Key('compose_title_field'),
            controller: _titleCtrl,
            maxLength: 200,
            decoration: InputDecoration(
              counterText: '',
              isDense: true,
              hintText: isBn
                  ? 'যেমন: বিজয় দিবস উপলক্ষে ছুটির নোটিশ'
                  : 'e.g., Holiday Notice for Victory Day',
              border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
              enabledBorder: const OutlineInputBorder(
                borderRadius: BorderRadius.zero,
                borderSide: BorderSide(color: BrandColors.borderButton),
              ),
              focusedBorder: const OutlineInputBorder(
                borderRadius: BorderRadius.zero,
                borderSide: BorderSide(
                  color: BrandColors.dashboardGreen,
                  width: 1.5,
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),

          _FieldLabel(isBn ? 'প্রাপক নির্বাচন করুন *' : 'Target Audience *'),
          const SizedBox(height: 5),
          DropdownButtonFormField<String>(
            key: const Key('compose_target_type'),
            initialValue: _targetType,
            isDense: true,
            decoration: const InputDecoration(
              border: OutlineInputBorder(borderRadius: BorderRadius.zero),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.zero,
                borderSide: BorderSide(color: BrandColors.borderButton),
              ),
            ),
            items: [
              DropdownMenuItem(
                value: 'ALL',
                child: Text(
                  isBn ? 'সমগ্র প্রতিষ্ঠান (ALL)' : 'Entire Institution (ALL)',
                ),
              ),
              DropdownMenuItem(
                value: 'ROLE',
                child: Text(
                  isBn ? 'নির্দিষ্ট রোল (ROLE)' : 'Specific Role (ROLE)',
                ),
              ),
              DropdownMenuItem(
                value: 'LEVEL',
                child: Text(
                  isBn ? 'নির্দিষ্ট শ্রেণি (LEVEL)' : 'Specific Class (LEVEL)',
                ),
              ),
            ],
            onChanged: (v) {
              if (v != null) setState(() => _targetType = v);
            },
          ),

          if (_targetType == 'ROLE') ...[
            const SizedBox(height: 12),
            _FieldLabel(isBn ? 'রোল নির্বাচন করুন' : 'Select Role'),
            const SizedBox(height: 5),
            DropdownButtonFormField<String>(
              initialValue: _targetRole,
              isDense: true,
              decoration: const InputDecoration(
                border: OutlineInputBorder(borderRadius: BorderRadius.zero),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                  borderSide: BorderSide(color: BrandColors.borderButton),
                ),
              ),
              items: const [
                DropdownMenuItem(value: 'GUARDIAN', child: Text('GUARDIAN')),
                DropdownMenuItem(value: 'STUDENT', child: Text('STUDENT')),
                DropdownMenuItem(value: 'TEACHER', child: Text('TEACHER')),
              ],
              onChanged: (v) {
                if (v != null) setState(() => _targetRole = v);
              },
            ),
          ],

          if (_targetType == 'LEVEL') ...[
            const SizedBox(height: 12),
            _FieldLabel(isBn ? 'শ্রেণি নির্বাচন করুন' : 'Select Class / Level'),
            const SizedBox(height: 5),
            DropdownButtonFormField<String>(
              initialValue: _levels.any((l) => l['id']?.toString() == _targetLevelId)
                  ? _targetLevelId
                  : null,
              isDense: true,
              decoration: const InputDecoration(
                border: OutlineInputBorder(borderRadius: BorderRadius.zero),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                  borderSide: BorderSide(color: BrandColors.borderButton),
                ),
              ),
              hint: Text(isBn ? '-- শ্রেণি --' : '-- Select Class --'),
              items: _levels
                  .map(
                    (l) => DropdownMenuItem<String>(
                      value: (l['id'] ?? '').toString(),
                      child: Text((l['name'] ?? 'Class').toString()),
                    ),
                  )
                  .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _targetLevelId = v);
              },
            ),
          ],

          const SizedBox(height: 12),
          _FieldLabel(
            isBn ? 'নোটিশের বিস্তারিত বিবরণ *' : 'Notice Body *',
          ),
          const SizedBox(height: 5),
          TextField(
            key: const Key('compose_body_field'),
            controller: _bodyCtrl,
            maxLines: 5,
            decoration: InputDecoration(
              hintText: isBn
                  ? 'নোটিশের সম্পূর্ণ বিবরণ এখানে লিখুন...'
                  : 'Write the complete notice message here...',
              border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
              enabledBorder: const OutlineInputBorder(
                borderRadius: BorderRadius.zero,
                borderSide: BorderSide(color: BrandColors.borderButton),
              ),
              focusedBorder: const OutlineInputBorder(
                borderRadius: BorderRadius.zero,
                borderSide: BorderSide(
                  color: BrandColors.dashboardGreen,
                  width: 1.5,
                ),
              ),
            ),
          ),

          const SizedBox(height: 12),
          Wrap(
            spacing: 4,
            runSpacing: 0,
            children: [
              _OptionCheck(
                label: isBn ? 'তাৎক্ষণিক প্রকাশ করুন' : 'Publish Immediately',
                value: _publishNow,
                onChanged: (v) => setState(() => _publishNow = v),
              ),
              _OptionCheck(
                label: isBn ? 'উপরে পিন করুন' : 'Pin to Top',
                value: _isPinned,
                onChanged: (v) => setState(() => _isPinned = v),
              ),
              _OptionCheck(
                label: isBn
                    ? 'পাবলিক ওয়েবসাইটে দেখান'
                    : 'Show on Public Website',
                value: _isPublic,
                onChanged: (v) => setState(() => _isPublic = v),
              ),
              _OptionCheck(
                label: isBn ? 'এসএমএস নোটিফিকেশন পাঠান' : 'Send SMS Alert',
                value: _sendSms,
                onChanged: (v) => setState(() => _sendSms = v),
              ),
            ],
          ),

          const SizedBox(height: 14),
          const Divider(),
          const SizedBox(height: 12),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              _SquareBtn(
                label: isBn ? 'বাতিল' : 'Cancel',
                primary: false,
                onTap: () => setState(() {
                  _activeTab = _NoticesTab.list;
                  _error = null;
                }),
              ),
              const SizedBox(width: 8),
              _SquareBtn(
                key: const Key('compose_submit_btn'),
                label: _submitting
                    ? (isBn ? 'প্রকাশ হচ্ছে...' : 'Publishing...')
                    : (isBn ? 'নোটিশ প্রকাশ করুন' : 'Publish Notice'),
                primary: true,
                onTap: _submitting ? null : () => _handleCreateNotice(isBn),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _NoticeBoardCard extends StatelessWidget {
  const _NoticeBoardCard({
    required this.notice,
    required this.bodyPlain,
    required this.isBn,
    required this.canApprove,
    required this.submitting,
    required this.onViewFull,
    required this.onApprove,
  });

  final Map<String, dynamic> notice;
  final String bodyPlain;
  final bool isBn;
  final bool canApprove;
  final bool submitting;
  final VoidCallback onViewFull;
  final VoidCallback onApprove;

  @override
  Widget build(BuildContext context) {
    final status = (notice['status'] ?? 'PUBLISHED').toString().toUpperCase();
    final isPublished = status == 'PUBLISHED';
    final isPending = status == 'PENDING_APPROVAL';
    final isPinned = notice['isPinned'] == true;
    final sendSms = notice['sendSms'] == true;
    final targetType = (notice['targetType'] ?? 'ALL').toString();
    final title = (isBn && notice['titleBn'] != null)
        ? notice['titleBn'].toString()
        : (notice['title'] ?? 'Notice').toString();
    final authorMap = notice['author'];
    final authorName =
        (authorMap is Map ? authorMap['fullName']?.toString() : null) ??
        notice['authorName']?.toString() ??
        (isBn ? 'প্রশাসন' : 'Administration');
    final rawDate = (notice['publishedAt'] ?? notice['createdAt'])?.toString();
    final formattedDate = DhakaTime.formatDate(rawDate, bangla: isBn);

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Top Status + Pinned + Date row
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: isPublished
                      ? BrandColors.dashboardGreenTint
                      : const Color(0xFFFFFBEB),
                  border: Border.all(
                    color: isPublished
                        ? const Color(0xFFA7F3D0)
                        : const Color(0xFFFDE68A),
                  ),
                ),
                child: Text(
                  status,
                  style: TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w800,
                    color: isPublished
                        ? BrandColors.dashboardGreen
                        : const Color(0xFF92400E),
                  ),
                ),
              ),
              if (isPinned) ...[
                const SizedBox(width: 8),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.push_pin_rounded,
                      size: 13,
                      color: Color(0xFFE11D48),
                    ),
                    const SizedBox(width: 3),
                    Text(
                      isBn ? 'পিন করা' : 'Pinned',
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFFE11D48),
                      ),
                    ),
                  ],
                ),
              ],
              const Spacer(),
              Text(
                formattedDate,
                style: const TextStyle(
                  fontSize: 11,
                  fontFamily: 'monospace',
                  color: BrandColors.textSubtle,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),

          // Title
          Text(
            title,
            style: const TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: BrandColors.darkInk,
              height: 1.3,
            ),
          ),
          const SizedBox(height: 6),

          // Audience + SMS indicator
          Wrap(
            spacing: 6,
            runSpacing: 4,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text.rich(
                TextSpan(
                  text: isBn ? 'প্রাপক: ' : 'Audience: ',
                  style: const TextStyle(
                    fontSize: 11.5,
                    color: BrandColors.textMuted,
                  ),
                  children: [
                    TextSpan(
                      text: targetType,
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        color: BrandColors.textBody,
                      ),
                    ),
                  ],
                ),
              ),
              if (sendSms)
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Text(
                      '· ',
                      style: TextStyle(color: BrandColors.textMuted),
                    ),
                    const Icon(
                      Icons.sms_outlined,
                      size: 13,
                      color: BrandColors.dashboardGreen,
                    ),
                    const SizedBox(width: 3),
                    Text(
                      isBn ? 'এসএমএস চালু' : 'SMS Enabled',
                      style: const TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: BrandColors.dashboardGreen,
                      ),
                    ),
                  ],
                ),
            ],
          ),
          const SizedBox(height: 10),

          // Bordered gray body preview box
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(11),
            decoration: BoxDecoration(
              color: BrandColors.surfaceBand,
              border: Border.all(color: BrandColors.borderLight),
            ),
            child: Text(
              bodyPlain.isEmpty ? '—' : bodyPlain,
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 12,
                color: BrandColors.textBody,
                height: 1.45,
              ),
            ),
          ),
          const SizedBox(height: 12),
          const Divider(),
          const SizedBox(height: 10),

          // Footer: Author + View Full + Approve & Publish
          Row(
            children: [
              Expanded(
                child: Text(
                  '${isBn ? 'লেখক:' : 'Author:'} $authorName',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 11.5,
                    color: BrandColors.textMuted,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              _SquareBtn(
                label: isBn ? 'বিস্তারিত' : 'View Full',
                primary: false,
                greenOutline: true,
                onTap: onViewFull,
              ),
              if (isPending && canApprove) ...[
                const SizedBox(width: 6),
                _SquareBtn(
                  label: isBn ? 'অনুমোদন ও প্রকাশ' : 'Approve & Publish',
                  primary: true,
                  onTap: submitting ? null : onApprove,
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }
}

class _FieldLabel extends StatelessWidget {
  const _FieldLabel(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Text(
      text,
      style: const TextStyle(
        fontSize: 12,
        fontWeight: FontWeight.w700,
        color: BrandColors.textBody,
      ),
    );
  }
}

class _OptionCheck extends StatelessWidget {
  const _OptionCheck({
    required this.label,
    required this.value,
    required this.onChanged,
  });

  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: () => onChanged(!value),
      child: Padding(
        padding: const EdgeInsets.only(right: 12, top: 4, bottom: 4),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              width: 22,
              height: 22,
              child: Checkbox(
                value: value,
                activeColor: BrandColors.dashboardGreen,
                shape: const RoundedRectangleBorder(
                  borderRadius: BorderRadius.zero,
                ),
                onChanged: (v) => onChanged(v ?? false),
              ),
            ),
            const SizedBox(width: 6),
            Text(
              label,
              style: const TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: BrandColors.textBody,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SquareBtn extends StatelessWidget {
  const _SquareBtn({
    super.key,
    required this.label,
    required this.primary,
    required this.onTap,
    this.greenOutline = false,
  });

  final String label;
  final bool primary;
  final VoidCallback? onTap;
  final bool greenOutline;

  @override
  Widget build(BuildContext context) {
    final bg = primary ? BrandColors.dashboardGreen : BrandColors.surfaceWhite;
    final fg = primary
        ? Colors.white
        : (greenOutline ? BrandColors.dashboardGreen : BrandColors.textBody);
    final border = primary || greenOutline
        ? BrandColors.dashboardGreen
        : BrandColors.borderButton;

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
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
              color: fg,
            ),
          ),
        ),
      ),
    );
  }
}
