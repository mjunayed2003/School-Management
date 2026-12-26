import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/theme/brand_theme.dart';
import '../../core/utils/dhaka_time.dart';
import '../../core/utils/money_formatter.dart';
import '../auth/auth_state.dart';

enum _EventsViewMode { month, list, holidays }

const List<({String key, String en, String bn})> _kWeekDays = [
  (key: 'SUNDAY', en: 'Sun', bn: 'রবি'),
  (key: 'MONDAY', en: 'Mon', bn: 'সোম'),
  (key: 'TUESDAY', en: 'Tue', bn: 'মঙ্গল'),
  (key: 'WEDNESDAY', en: 'Wed', bn: 'বুধ'),
  (key: 'THURSDAY', en: 'Thu', bn: 'বৃহঃ'),
  (key: 'FRIDAY', en: 'Fri', bn: 'শুক্র'),
  (key: 'SATURDAY', en: 'Sat', bn: 'শনি'),
];

const List<({String value, String en, String bn})> _kEventCategories = [
  (value: 'ACADEMIC', en: 'Academic', bn: 'একাডেমিক (ACADEMIC)'),
  (value: 'EXAM', en: 'Examination', bn: 'পরীক্ষা (EXAM)'),
  (value: 'HOLIDAY', en: 'Holiday', bn: 'ছুটির দিন (HOLIDAY)'),
  (
    value: 'PARENT_MEETING',
    en: 'Parent Meeting',
    bn: 'অভিভাবক সভা (PARENT_MEETING)',
  ),
  (value: 'SPORTS', en: 'Sports', bn: 'ক্রীড়া (SPORTS)'),
  (value: 'CULTURAL', en: 'Cultural', bn: 'সাংস্কৃতিক (CULTURAL)'),
  (value: 'MEETING', en: 'Meeting', bn: 'মিটিং (MEETING)'),
  (value: 'OTHER', en: 'Other', bn: 'অন্যান্য (OTHER)'),
];

/// Mirrors `http://demo.localhost:3000/dashboard/events` (`EventsCalendarStaffPage`)
/// in strict 4-corner (`BorderRadius.zero`) PeopleDesk green (`#2E7D32`) style:
/// - Month Grid (`Sun`–`Sat` calendar with category-colored event chips)
/// - List View (event cards with category badge, date range, location, description, RBAC Delete)
/// - Closed Days & SMS (Weekly Off day toggles, Auto Absent SMS switch, Official Holidays CRUD)
/// - `+ Add New Event` 4-corner modal (`POST /events` + auto-sync `POST /attendance/holidays` for HOLIDAY)
class EventsScreen extends ConsumerStatefulWidget {
  const EventsScreen({super.key});

  @override
  ConsumerState<EventsScreen> createState() => _EventsScreenState();
}

class _EventsScreenState extends ConsumerState<EventsScreen> {
  _EventsViewMode _viewMode = _EventsViewMode.month;
  late int _currentYear;
  late int _currentMonth; // 1..12

  List<Map<String, dynamic>> _events = const [];
  List<Map<String, dynamic>> _holidays = const [];
  List<String> _weeklyOffDays = ['FRIDAY', 'SATURDAY'];
  bool _enableAbsentSms = true;

  bool _loading = true;
  bool _submitting = false;
  bool _savingSettings = false;
  String? _error;
  String? _feedback;

  // Holiday quick-add form state
  final _holidayNameCtrl = TextEditingController();
  final _holidayDescCtrl = TextEditingController();
  late String _holidayStart;
  late String _holidayEnd;

  @override
  void initState() {
    super.initState();
    final dhakaNow = DhakaTime.toDhaka(DateTime.now().toUtc());
    _currentYear = dhakaNow.year;
    _currentMonth = dhakaNow.month;
    final today = DhakaTime.todayIsoDate();
    _holidayStart = today;
    _holidayEnd = today;

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _loadEvents();
    });
  }

  @override
  void dispose() {
    _holidayNameCtrl.dispose();
    _holidayDescCtrl.dispose();
    super.dispose();
  }

  List<Map<String, dynamic>> _extractList(Map<String, dynamic> res) {
    for (final k in const ['data', 'items', 'events', 'holidays']) {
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

  Future<void> _loadEvents({bool forceRefresh = false}) async {
    final api = ref.read(apiClientProvider);
    const eventsQuery = {'limit': 100};

    final cachedEvents = forceRefresh
        ? null
        : api.peekCachedJson('/events', queryParameters: eventsQuery);
    final cachedHolidays = forceRefresh
        ? null
        : api.peekCachedJson('/attendance/holidays');
    final cachedSettings = forceRefresh
        ? null
        : api.peekCachedJson('/attendance/settings');

    if (cachedEvents != null &&
        cachedHolidays != null &&
        cachedSettings != null) {
      _applyData(
        eventsRes: cachedEvents,
        holidaysRes: cachedHolidays,
        settingsRes: cachedSettings,
      );
      return;
    }

    if (mounted) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }

    String? loadErr;
    Map<String, dynamic> evRes = const {};
    Map<String, dynamic> holRes = const {};
    Map<String, dynamic> setRes = const {};

    await Future.wait([
      api
          .getJson(
            '/events',
            queryParameters: eventsQuery,
            forceRefresh: forceRefresh,
          )
          .then((r) => evRes = r)
          .catchError((Object e) {
            loadErr = e is ApiException
                ? e.message
                : 'Failed to load calendar events';
            return const <String, dynamic>{};
          }),
      api
          .getJson('/attendance/holidays', forceRefresh: forceRefresh)
          .then((r) => holRes = r)
          .catchError((_) => const <String, dynamic>{}),
      api
          .getJson('/attendance/settings', forceRefresh: forceRefresh)
          .then((r) => setRes = r)
          .catchError((_) => const <String, dynamic>{}),
    ]);

    _applyData(
      eventsRes: evRes,
      holidaysRes: holRes,
      settingsRes: setRes,
      errorMsg: loadErr,
    );
  }

  void _applyData({
    required Map<String, dynamic> eventsRes,
    required Map<String, dynamic> holidaysRes,
    required Map<String, dynamic> settingsRes,
    String? errorMsg,
  }) {
    if (!mounted) return;
    final rawOff = settingsRes['weeklyOffDays'];
    final nextOff = rawOff is List
        ? rawOff.map((e) => e.toString().toUpperCase()).toList()
        : _weeklyOffDays;
    final nextSms = settingsRes['enableAbsentSms'] is bool
        ? settingsRes['enableAbsentSms'] as bool
        : _enableAbsentSms;

    setState(() {
      _events = _extractList(eventsRes);
      _holidays = _extractList(holidaysRes);
      _weeklyOffDays = nextOff;
      _enableAbsentSms = nextSms;
      _error = errorMsg;
      _loading = false;
    });
  }

  void _shiftMonth(int delta) {
    final next = DateTime(_currentYear, _currentMonth + delta, 1);
    setState(() {
      _currentYear = next.year;
      _currentMonth = next.month;
    });
  }

  String _monthLabel(bool isBn) {
    const enMonths = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];
    const bnMonths = [
      'জানুয়ারি',
      'ফেব্রুয়ারি',
      'মার্চ',
      'এপ্রিল',
      'মে',
      'জুন',
      'জুলাই',
      'আগস্ট',
      'সেপ্টেম্বর',
      'অক্টোবর',
      'নভেম্বর',
      'ডিসেম্বর',
    ];
    final m = isBn ? bnMonths[_currentMonth - 1] : enMonths[_currentMonth - 1];
    final y = isBn
        ? MoneyFormatter.toBanglaDigits('$_currentYear')
        : '$_currentYear';
    return '$m $y';
  }

  List<Map<String, dynamic>> _eventsForDay(int day) {
    final target =
        '${_currentYear.toString().padLeft(4, '0')}-${_currentMonth.toString().padLeft(2, '0')}-${day.toString().padLeft(2, '0')}';
    return _events.where((ev) {
      final start = (ev['startDate'] ?? '').toString().split('T').first;
      final end = (ev['endDate'] ?? start).toString().split('T').first;
      if (start.isEmpty) return false;
      return target.compareTo(start) >= 0 && target.compareTo(end) <= 0;
    }).toList();
  }

  ({Color bg, Color fg}) _categoryColors(String type) {
    switch (type.toUpperCase()) {
      case 'EXAM':
        return (bg: const Color(0xFFFFE4E6), fg: const Color(0xFF9F1239));
      case 'HOLIDAY':
        return (bg: const Color(0xFFFEF3C7), fg: const Color(0xFF92400E));
      case 'PARENT_MEETING':
      case 'MEETING':
        return (bg: const Color(0xFFE0E7FF), fg: const Color(0xFF3730A3));
      case 'SPORTS':
      case 'CULTURAL':
        return (bg: const Color(0xFFD1FAE5), fg: const Color(0xFF065F46));
      default:
        return (bg: const Color(0xFFE0F2FE), fg: const Color(0xFF075985));
    }
  }

  Future<String?> _pickIsoDate(String currentIso) async {
    final initial =
        DateTime.tryParse(currentIso) ??
        DhakaTime.toDhaka(DateTime.now().toUtc());
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(2020, 1, 1),
      lastDate: DateTime(2035, 12, 31),
    );
    if (picked == null) return null;
    return '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
  }

  Future<void> _handleSaveCalendarSmsSettings(bool isBn) async {
    setState(() {
      _savingSettings = true;
      _error = null;
      _feedback = null;
    });
    try {
      await ref
          .read(apiClientProvider)
          .patchJson(
            '/attendance/settings',
            data: {
              'weeklyOffDays': _weeklyOffDays,
              'enableAbsentSms': _enableAbsentSms,
            },
          );
      if (mounted) {
        setState(() {
          _feedback = isBn
              ? 'সাপ্তাহিক বন্ধের দিন ও SMS নিয়ন্ত্রণ সেটিংস সংরক্ষিত হয়েছে!'
              : 'Weekly off days & SMS suppression rules saved!';
        });
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _savingSettings = false);
    }
  }

  Future<void> _handleAddHoliday(bool isBn) async {
    final name = _holidayNameCtrl.text.trim();
    if (name.isEmpty) {
      setState(() {
        _error = isBn
            ? 'ছুটি / বন্ধের কারণ লিখুন।'
            : 'Holiday / closure name is required.';
      });
      return;
    }
    setState(() {
      _savingSettings = true;
      _error = null;
      _feedback = null;
    });
    try {
      final desc = _holidayDescCtrl.text.trim();
      await ref
          .read(apiClientProvider)
          .postJson(
            '/attendance/holidays',
            data: {
              'name': name,
              'startDate': _holidayStart,
              'endDate': _holidayEnd.isNotEmpty ? _holidayEnd : _holidayStart,
              if (desc.isNotEmpty) 'description': desc,
            },
          );
      _holidayNameCtrl.clear();
      _holidayDescCtrl.clear();
      if (mounted) {
        setState(() {
          _feedback = isBn
              ? 'সরকারি/প্রতিষ্ঠানিক বন্ধের দিন যোগ হয়েছে! এই তারিখগুলোতে অটো Absent SMS বন্ধ থাকবে।'
              : 'Official holiday added! Absent SMS will be automatically paused on these dates.';
        });
      }
      await _loadEvents(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _savingSettings = false);
    }
  }

  Future<void> _handleDeleteHoliday(String id) async {
    if (id.isEmpty) return;
    setState(() {
      _savingSettings = true;
      _error = null;
    });
    try {
      await ref
          .read(apiClientProvider)
          .deleteJson('/attendance/holidays/${Uri.encodeComponent(id)}');
      await _loadEvents(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _savingSettings = false);
    }
  }

  Future<void> _handleDeleteEvent(String id, bool isBn) async {
    if (id.isEmpty) return;
    setState(() {
      _submitting = true;
      _error = null;
      _feedback = null;
    });
    try {
      await ref
          .read(apiClientProvider)
          .deleteJson('/events/${Uri.encodeComponent(id)}');
      if (mounted) {
        setState(() {
          _feedback = isBn
              ? 'ইভেন্টটি ক্যালেন্ডার থেকে মুছে ফেলা হয়েছে।'
              : 'Event removed from calendar.';
        });
      }
      await _loadEvents(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _openCreateEventModal(bool isBn) async {
    final created = await showDialog<bool>(
      context: context,
      builder: (_) => _CreateEventDialog(
        isBn: isBn,
        api: ref.read(apiClientProvider),
        pickIsoDate: _pickIsoDate,
      ),
    );

    if (created == true && mounted) {
      setState(() {
        _feedback = isBn
            ? 'নতুন ইভেন্ট সফলভাবে তৈরি হয়েছে!'
            : 'Calendar event created successfully!';
      });
      await _loadEvents(forceRefresh: true);
    }
  }

  InputDecoration _squareInputDecoration(String? hint) {
    return InputDecoration(
      isDense: true,
      hintText: hint,
      border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
      enabledBorder: const OutlineInputBorder(
        borderRadius: BorderRadius.zero,
        borderSide: BorderSide(color: BrandColors.borderButton),
      ),
      focusedBorder: const OutlineInputBorder(
        borderRadius: BorderRadius.zero,
        borderSide: BorderSide(color: BrandColors.dashboardGreen, width: 1.5),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(appStringsProvider).isBn;
    final user = ref.watch(authProvider).user;
    final canManage =
        user != null &&
        (user.isPrincipalOrAdmin || user.hasPermission('event.manage'));

    final evCount = isBn
        ? MoneyFormatter.toBanglaDigits('${_events.length}')
        : '${_events.length}';
    final holCount = isBn
        ? MoneyFormatter.toBanglaDigits('${_holidays.length}')
        : '${_holidays.length}';

    return Container(
      color: BrandColors.dashboardCanvas,
      child: RefreshIndicator(
        color: BrandColors.dashboardGreen,
        onRefresh: () => _loadEvents(forceRefresh: true),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: ClampingScrollPhysics(),
          ),
          padding: const EdgeInsets.all(14),
          children: [
            // 1. Header Card (4-corner)
            Container(
              key: const Key('events_header_card'),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: BrandColors.surfaceWhite,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    isBn
                        ? 'প্রতিষ্ঠানের ইভেন্ট ও একাডেমিক ক্যালেন্ডার'
                        : 'Institutional Events & Academic Calendar',
                    style: const TextStyle(
                      fontSize: 17.5,
                      fontWeight: FontWeight.w800,
                      color: BrandColors.darkInk,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    isBn
                        ? 'পরীক্ষা, অভিভাবক সভা, ছুটি ও সাংস্কৃতিক অনুষ্ঠানসমূহ পরিচালনা করুন।'
                        : 'Manage exams, parent-teacher meetings, holidays, and cultural events.',
                    style: const TextStyle(
                      fontSize: 12,
                      color: BrandColors.textMuted,
                      height: 1.4,
                    ),
                  ),
                  if (canManage) ...[
                    const SizedBox(height: 12),
                    _SquareBtn(
                      key: const Key('events_add_btn'),
                      label: isBn ? '+ নতুন ইভেন্ট যোগ করুন' : '+ Add New Event',
                      primary: true,
                      onTap: () => _openCreateEventModal(isBn),
                    ),
                  ],
                ],
              ),
            ),

            if (_error != null) ...[
              const SizedBox(height: 12),
              Container(
                key: const Key('events_error_banner'),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFFFF1F2),
                  border: Border.all(color: const Color(0xFFFECDD3)),
                ),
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
            if (_feedback != null) ...[
              const SizedBox(height: 12),
              Container(
                key: const Key('events_feedback_banner'),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: BrandColors.dashboardGreenTint,
                  border: Border.all(color: const Color(0xFFA7F3D0)),
                ),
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

            const SizedBox(height: 12),

            // 2. Toolbar: Month Navigation + 3 View Mode Tabs (4-corner)
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: BrandColors.surfaceWhite,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      _SquareBtn(
                        key: const Key('events_prev_month'),
                        label: '←',
                        primary: false,
                        onTap: () => _shiftMonth(-1),
                      ),
                      Text(
                        _monthLabel(isBn),
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                          color: BrandColors.darkInk,
                        ),
                      ),
                      _SquareBtn(
                        key: const Key('events_next_month'),
                        label: '→',
                        primary: false,
                        onTap: () => _shiftMonth(1),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      _SquareBtn(
                        key: const Key('events_tab_month'),
                        label: isBn ? 'মাসিক গ্রিড' : 'Month Grid',
                        primary: _viewMode == _EventsViewMode.month,
                        onTap: () =>
                            setState(() => _viewMode = _EventsViewMode.month),
                      ),
                      _SquareBtn(
                        key: const Key('events_tab_list'),
                        label: isBn
                            ? 'তালিকা ($evCount)'
                            : 'List View ($evCount)',
                        primary: _viewMode == _EventsViewMode.list,
                        onTap: () =>
                            setState(() => _viewMode = _EventsViewMode.list),
                      ),
                      _SquareBtn(
                        key: const Key('events_tab_holidays'),
                        label: isBn
                            ? 'বন্ধের দিন ও SMS ($holCount)'
                            : 'Closed Days & SMS ($holCount)',
                        primary: _viewMode == _EventsViewMode.holidays,
                        onTap: () => setState(
                          () => _viewMode = _EventsViewMode.holidays,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

            const SizedBox(height: 14),

            // 3. Content Area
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
                      isBn ? 'ইভেন্ট লোড হচ্ছে...' : 'Loading calendar events...',
                      style: const TextStyle(
                        fontSize: 13,
                        color: BrandColors.textMuted,
                      ),
                    ),
                  ],
                ),
              )
            else if (_viewMode == _EventsViewMode.month)
              _buildMonthGrid(isBn)
            else if (_viewMode == _EventsViewMode.holidays)
              _buildHolidaysSection(isBn)
            else
              _buildListView(isBn, canManage),

            const SizedBox(height: 16),
          ],
        ),
      ),
    );
  }

  Widget _buildMonthGrid(bool isBn) {
    final daysInMonth = DateTime(_currentYear, _currentMonth + 1, 0).day;
    // Sunday = 0 .. Saturday = 6 (matches web `getDay()`)
    final firstDayOffset = DateTime(_currentYear, _currentMonth, 1).weekday % 7;
    final totalCells = firstDayOffset + daysInMonth;
    final rowCount = (totalCells / 7).ceil();

    return Container(
      key: const Key('events_month_grid'),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
      ),
      child: Column(
        children: [
          // Weekday Header Row
          Container(
            color: BrandColors.surfaceBand,
            child: Row(
              children: _kWeekDays.map((d) {
                final color = d.key == 'FRIDAY'
                    ? const Color(0xFFE11D48)
                    : d.key == 'SATURDAY'
                    ? const Color(0xFFD97706)
                    : BrandColors.textSecondary;
                return Expanded(
                  child: Container(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    decoration: const BoxDecoration(
                      border: Border(
                        bottom: BorderSide(color: BrandColors.borderLight),
                      ),
                    ),
                    child: Text(
                      isBn ? d.bn : d.en,
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        color: color,
                      ),
                    ),
                  ),
                );
              }).toList(),
            ),
          ),

          // Day Rows
          for (var r = 0; r < rowCount; r++)
            IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: List.generate(7, (c) {
                  final cellIdx = r * 7 + c;
                  final day = cellIdx - firstDayOffset + 1;
                  if (day < 1 || day > daysInMonth) {
                    return Expanded(
                      child: Container(
                        constraints: const BoxConstraints(minHeight: 62),
                        decoration: BoxDecoration(
                          color: BrandColors.surfaceBand.withValues(alpha: 0.6),
                          border: Border(
                            right: c < 6
                                ? const BorderSide(
                                    color: BrandColors.borderLight,
                                  )
                                : BorderSide.none,
                            bottom: r < rowCount - 1
                                ? const BorderSide(
                                    color: BrandColors.borderLight,
                                  )
                                : BorderSide.none,
                          ),
                        ),
                      ),
                    );
                  }

                  final dayEvents = _eventsForDay(day);
                  final dayLabel = isBn
                      ? MoneyFormatter.toBanglaDigits('$day')
                      : '$day';
                  return Expanded(
                    child: Container(
                      constraints: const BoxConstraints(minHeight: 62),
                      padding: const EdgeInsets.all(4),
                      decoration: BoxDecoration(
                        border: Border(
                          right: c < 6
                              ? const BorderSide(color: BrandColors.borderLight)
                              : BorderSide.none,
                          bottom: r < rowCount - 1
                              ? const BorderSide(color: BrandColors.borderLight)
                              : BorderSide.none,
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            dayLabel,
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: BrandColors.textBody,
                            ),
                          ),
                          const SizedBox(height: 2),
                          for (final ev in dayEvents.take(2)) ...[
                            Builder(
                              builder: (_) {
                                final style = _categoryColors(
                                  (ev['eventType'] ?? 'ACADEMIC').toString(),
                                );
                                return Container(
                                  width: double.infinity,
                                  margin: const EdgeInsets.only(bottom: 2),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 3,
                                    vertical: 1.5,
                                  ),
                                  color: style.bg,
                                  child: Text(
                                    (ev['title'] ?? '').toString(),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 9,
                                      fontWeight: FontWeight.w700,
                                      color: style.fg,
                                    ),
                                  ),
                                );
                              },
                            ),
                          ],
                          if (dayEvents.length > 2)
                            Text(
                              '+${dayEvents.length - 2}',
                              style: const TextStyle(
                                fontSize: 9,
                                fontWeight: FontWeight.w700,
                                color: BrandColors.dashboardGreen,
                              ),
                            ),
                        ],
                      ),
                    ),
                  );
                }),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildListView(bool isBn, bool canManage) {
    if (_events.isEmpty) {
      return Container(
        padding: const EdgeInsets.all(28),
        decoration: BoxDecoration(
          color: BrandColors.surfaceWhite,
          border: Border.all(color: BrandColors.borderLight),
        ),
        child: Text(
          isBn
              ? 'এখনো কোনো ইভেন্ট যোগ করা হয়নি।'
              : 'No calendar events added yet.',
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 13, color: BrandColors.textMuted),
        ),
      );
    }

    return Column(
      key: const Key('events_list_view'),
      children: _events.map((ev) {
        final id = (ev['id'] ?? '').toString();
        final type = (ev['eventType'] ?? 'ACADEMIC').toString();
        final colors = _categoryColors(type);
        final start = (ev['startDate'] ?? '').toString().split('T').first;
        final end = (ev['endDate'] ?? start).toString().split('T').first;
        final title = (ev['title'] ?? 'Event').toString();
        final location = ev['location']?.toString() ?? '';
        final desc = ev['description']?.toString() ?? '';

        return Container(
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 3,
                    ),
                    color: colors.bg,
                    child: Text(
                      type,
                      style: TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w800,
                        color: colors.fg,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      '$start → $end',
                      style: const TextStyle(
                        fontSize: 11,
                        fontFamily: 'monospace',
                        color: BrandColors.textMuted,
                      ),
                    ),
                  ),
                  if (canManage)
                    InkWell(
                      onTap: _submitting
                          ? null
                          : () => _handleDeleteEvent(id, isBn),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 4,
                        ),
                        child: Text(
                          isBn ? 'মুছুন' : 'Delete',
                          style: const TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFFE11D48),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                title,
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              if (location.isNotEmpty) ...[
                const SizedBox(height: 4),
                Row(
                  children: [
                    const Icon(
                      Icons.location_on_outlined,
                      size: 14,
                      color: BrandColors.textMuted,
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        location,
                        style: const TextStyle(
                          fontSize: 12,
                          color: BrandColors.textMuted,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
              if (desc.isNotEmpty) ...[
                const SizedBox(height: 4),
                Text(
                  desc,
                  style: const TextStyle(
                    fontSize: 12,
                    color: BrandColors.textBody,
                    height: 1.4,
                  ),
                ),
              ],
            ],
          ),
        );
      }).toList(),
    );
  }

  Widget _buildHolidaysSection(bool isBn) {
    return Column(
      key: const Key('events_holidays_view'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Card 1: Weekly Off Days & SMS Suppression Rules
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn
                    ? 'সাপ্তাহিক বন্ধের দিন ও SMS নিয়ন্ত্রণ'
                    : 'Weekly Off Days & SMS Suppression Rules',
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                isBn
                    ? 'সাপ্তাহিক বন্ধের দিন, সরকারি/প্রতিষ্ঠানিক ছুটির দিন এবং LEAVE মার্ক করা শিক্ষার্থীর ফোনে কখনোই অটো Absent SMS যাবে না।'
                    : 'No automatic absent SMS will be dispatched on weekly off days, official holidays, or for students marked on Leave.',
                style: const TextStyle(
                  fontSize: 11.5,
                  color: BrandColors.textMuted,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 12),
              _FieldLabel(
                isBn
                    ? 'সাপ্তাহিক বন্ধের দিন নির্বাচন করুন'
                    : 'Select Weekly Closed Days',
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: _kWeekDays.map((d) {
                  final selected = _weeklyOffDays.contains(d.key);
                  return InkWell(
                    onTap: () {
                      setState(() {
                        if (selected) {
                          _weeklyOffDays = _weeklyOffDays
                              .where((k) => k != d.key)
                              .toList();
                        } else {
                          _weeklyOffDays = [..._weeklyOffDays, d.key];
                        }
                      });
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 7,
                      ),
                      decoration: BoxDecoration(
                        color: selected
                            ? const Color(0xFFFFF1F2)
                            : BrandColors.surfaceBand,
                        border: Border.all(
                          color: selected
                              ? const Color(0xFFFDA4AF)
                              : BrandColors.borderLight,
                        ),
                      ),
                      child: Text(
                        isBn ? d.bn : d.en,
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: selected
                              ? const Color(0xFFBE123C)
                              : BrandColors.textBody,
                        ),
                      ),
                    ),
                  );
                }).toList(),
              ),
              const SizedBox(height: 12),
              InkWell(
                onTap: () =>
                    setState(() => _enableAbsentSms = !_enableAbsentSms),
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: BrandColors.surfaceBand,
                    border: Border.all(color: BrandColors.borderLight),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      SizedBox(
                        width: 22,
                        height: 22,
                        child: Checkbox(
                          value: _enableAbsentSms,
                          activeColor: BrandColors.dashboardGreen,
                          shape: const RoundedRectangleBorder(
                            borderRadius: BorderRadius.zero,
                          ),
                          onChanged: (v) =>
                              setState(() => _enableAbsentSms = v ?? true),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              isBn
                                  ? 'কর্মদিবসে অটো Absent SMS চালু রাখুন'
                                  : 'Enable Automatic Absent SMS on Working Days',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                                color: BrandColors.darkInk,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              isBn
                                  ? 'সাপ্তাহিক বন্ধ, ছুটির দিন এবং LEAVE শিক্ষার্থীর জন্য স্বয়ংক্রিয়ভাবে বন্ধ থাকবে।'
                                  : 'Automatically skipped on Weekly Off days, Holidays, and for Leave students.',
                              style: const TextStyle(
                                fontSize: 11,
                                color: BrandColors.textMuted,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),
              _SquareBtn(
                key: const Key('save_calendar_sms_btn'),
                label: _savingSettings
                    ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                    : (isBn
                          ? 'ক্যালেন্ডার ও SMS সেটিংস সংরক্ষণ করুন'
                          : 'Save Calendar & SMS Rules'),
                primary: true,
                onTap: _savingSettings
                    ? null
                    : () => _handleSaveCalendarSmsSettings(isBn),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Card 2: Official Holidays & Closed Dates
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn
                    ? 'সরকারি ও প্রাতিষ্ঠানিক ছুটির তালিকা'
                    : 'Official Holidays & Closed Dates',
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              const SizedBox(height: 12),
              _FieldLabel(
                isBn ? 'ছুটি / বন্ধের কারণ *' : 'Holiday / Closure Name *',
              ),
              const SizedBox(height: 5),
              TextField(
                key: const Key('holiday_name_field'),
                controller: _holidayNameCtrl,
                decoration: _squareInputDecoration(
                  isBn
                      ? 'যেমন: বিজয় দিবস / ঈদুল ফিতর'
                      : 'e.g., Victory Day / Eid-ul-Fitr',
                ),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _FieldLabel(isBn ? 'শুরুর তারিখ *' : 'Start Date *'),
                        const SizedBox(height: 5),
                        _DateBoxButton(
                          value: _holidayStart,
                          onTap: () async {
                            final picked = await _pickIsoDate(_holidayStart);
                            if (picked != null) {
                              setState(() {
                                _holidayStart = picked;
                                if (picked.compareTo(_holidayEnd) > 0) {
                                  _holidayEnd = picked;
                                }
                              });
                            }
                          },
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _FieldLabel(isBn ? 'শেষ তারিখ *' : 'End Date *'),
                        const SizedBox(height: 5),
                        _DateBoxButton(
                          value: _holidayEnd,
                          onTap: () async {
                            final picked = await _pickIsoDate(_holidayEnd);
                            if (picked != null) {
                              setState(() => _holidayEnd = picked);
                            }
                          },
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              _FieldLabel(isBn ? 'নোট (ঐচ্ছিক)' : 'Note (Optional)'),
              const SizedBox(height: 5),
              TextField(
                controller: _holidayDescCtrl,
                decoration: _squareInputDecoration(
                  isBn ? 'ঐচ্ছিক মন্তব্য' : 'Optional remarks',
                ),
              ),
              const SizedBox(height: 12),
              _SquareBtn(
                key: const Key('add_holiday_btn'),
                label: isBn
                    ? '+ বন্ধের দিন যোগ করুন'
                    : '+ Add Closed Day / Holiday',
                primary: true,
                onTap: _savingSettings ? null : () => _handleAddHoliday(isBn),
              ),
              const SizedBox(height: 14),
              const Divider(),
              const SizedBox(height: 10),
              if (_holidays.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: Center(
                    child: Text(
                      isBn
                          ? 'এখনো কোনো ছুটির দিন যুক্ত করা হয়নি।'
                          : 'No official holidays configured yet.',
                      style: const TextStyle(
                        fontSize: 12,
                        color: BrandColors.textMuted,
                      ),
                    ),
                  ),
                )
              else
                Column(
                  children: _holidays.map((h) {
                    final hid = (h['id'] ?? '').toString();
                    final hName = (h['name'] ?? '').toString();
                    final hStart = (h['startDate'] ?? '')
                        .toString()
                        .split('T')
                        .first;
                    final hEnd = (h['endDate'] ?? hStart)
                        .toString()
                        .split('T')
                        .first;
                    return Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFFF1F2),
                        border: Border.all(color: const Color(0xFFFECDD3)),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  hName,
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w800,
                                    color: BrandColors.darkInk,
                                  ),
                                ),
                                Text(
                                  '$hStart → $hEnd',
                                  style: const TextStyle(
                                    fontSize: 11,
                                    fontFamily: 'monospace',
                                    color: BrandColors.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          InkWell(
                            onTap: _savingSettings
                                ? null
                                : () => _handleDeleteHoliday(hid),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                                vertical: 4,
                              ),
                              child: Text(
                                isBn ? 'মুছুন' : 'Remove',
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFFE11D48),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    );
                  }).toList(),
                ),
            ],
          ),
        ),
      ],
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

class _DateBoxButton extends StatelessWidget {
  const _DateBoxButton({required this.value, required this.onTap});

  final String value;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
        decoration: BoxDecoration(
          color: BrandColors.surfaceWhite,
          border: Border.all(color: BrandColors.borderButton),
        ),
        child: Row(
          children: [
            const Icon(
              Icons.calendar_today_outlined,
              size: 13,
              color: BrandColors.dashboardGreen,
            ),
            const SizedBox(width: 6),
            Expanded(
              child: Text(
                value,
                style: const TextStyle(
                  fontSize: 12,
                  fontFamily: 'monospace',
                  fontWeight: FontWeight.w700,
                  color: BrandColors.darkInk,
                ),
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
  });

  final String label;
  final bool primary;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: primary ? BrandColors.dashboardGreen : BrandColors.surfaceWhite,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.zero,
        side: BorderSide(
          color: primary
              ? BrandColors.dashboardGreen
              : BrandColors.borderButton,
        ),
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
              color: primary ? Colors.white : BrandColors.textBody,
            ),
          ),
        ),
      ),
    );
  }
}

class _CreateEventDialog extends StatefulWidget {
  const _CreateEventDialog({
    required this.isBn,
    required this.api,
    required this.pickIsoDate,
  });

  final bool isBn;
  final ApiClient api;
  final Future<String?> Function(String currentIso) pickIsoDate;

  @override
  State<_CreateEventDialog> createState() => _CreateEventDialogState();
}

class _CreateEventDialogState extends State<_CreateEventDialog> {
  final _titleCtrl = TextEditingController();
  final _locCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  String _eventType = 'ACADEMIC';
  late String _startDate;
  late String _endDate;
  bool _rsvp = false;
  bool _saving = false;
  String? _modalError;

  @override
  void initState() {
    super.initState();
    _startDate = DhakaTime.todayIsoDate();
    _endDate = _startDate;
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _locCtrl.dispose();
    _descCtrl.dispose();
    super.dispose();
  }

  InputDecoration _dec(String? hint) => InputDecoration(
    isDense: true,
    hintText: hint,
    border: const OutlineInputBorder(borderRadius: BorderRadius.zero),
    enabledBorder: const OutlineInputBorder(
      borderRadius: BorderRadius.zero,
      borderSide: BorderSide(color: BrandColors.borderButton),
    ),
    focusedBorder: const OutlineInputBorder(
      borderRadius: BorderRadius.zero,
      borderSide: BorderSide(color: BrandColors.dashboardGreen, width: 1.5),
    ),
  );

  Future<void> _submit() async {
    final isBn = widget.isBn;
    final title = _titleCtrl.text.trim();
    if (title.length < 3) {
      setState(() {
        _modalError = isBn
            ? 'ইভেন্টের শিরোনাম কমপক্ষে ৩ অক্ষরের হতে হবে।'
            : 'Event title must be at least 3 characters.';
      });
      return;
    }
    setState(() {
      _saving = true;
      _modalError = null;
    });
    try {
      final loc = _locCtrl.text.trim();
      final desc = _descCtrl.text.trim();
      await widget.api.postJson(
        '/events',
        data: {
          'title': title,
          'eventType': _eventType,
          'audienceType': 'ALL',
          'startDate': '${_startDate}T00:00:00.000Z',
          'endDate':
              '${_endDate.isNotEmpty ? _endDate : _startDate}T23:59:59.000Z',
          'isAllDay': true,
          'isRsvpRequired': _rsvp,
          if (loc.isNotEmpty) 'location': loc,
          if (desc.isNotEmpty) 'description': desc,
        },
      );
      if (_eventType == 'HOLIDAY') {
        try {
          await widget.api.postJson(
            '/attendance/holidays',
            data: {
              'name': title,
              'startDate': _startDate,
              'endDate': _endDate.isNotEmpty ? _endDate : _startDate,
              if (desc.isNotEmpty) 'description': desc,
            },
          );
        } catch (_) {
          // Best-effort holiday sync matching web
        }
      }
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _saving = false;
          _modalError = e.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = widget.isBn;
    return Dialog(
      backgroundColor: BrandColors.surfaceWhite,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      insetPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 20),
      child: Container(
        key: const Key('create_event_modal'),
        decoration: BoxDecoration(
          color: BrandColors.surfaceWhite,
          border: Border.all(color: BrandColors.borderLight),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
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
                      isBn
                          ? 'নতুন ক্যালেন্ডার ইভেন্ট যোগ করুন'
                          : 'Add New Calendar Event',
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                        color: BrandColors.darkInk,
                      ),
                    ),
                  ),
                  IconButton(
                    visualDensity: VisualDensity.compact,
                    onPressed: () => Navigator.of(context).pop(false),
                    icon: const Icon(Icons.close_rounded, size: 20),
                  ),
                ],
              ),
            ),
            Flexible(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (_modalError != null) ...[
                      Container(
                        key: const Key('create_event_modal_error'),
                        padding: const EdgeInsets.all(10),
                        margin: const EdgeInsets.only(bottom: 12),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFFF1F2),
                          border: Border.all(color: const Color(0xFFFECDD3)),
                        ),
                        child: Text(
                          _modalError!,
                          style: const TextStyle(
                            fontSize: 12,
                            color: Color(0xFF9F1239),
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                    _FieldLabel(isBn ? 'ইভেন্টের শিরোনাম *' : 'Event Title *'),
                    const SizedBox(height: 5),
                    TextField(
                      key: const Key('event_title_field'),
                      controller: _titleCtrl,
                      decoration: _dec(
                        isBn
                            ? 'যেমন: বার্ষিক ক্রীড়া প্রতিযোগিতা ২০২৬'
                            : 'e.g., Annual Sports Day 2026',
                      ),
                    ),
                    const SizedBox(height: 12),
                    _FieldLabel(isBn ? 'ইভেন্টের ধরন *' : 'Event Category *'),
                    const SizedBox(height: 5),
                    DropdownButtonFormField<String>(
                      key: const Key('event_category_dropdown'),
                      initialValue: _eventType,
                      isDense: true,
                      decoration: _dec(null),
                      items: _kEventCategories
                          .map(
                            (c) => DropdownMenuItem(
                              value: c.value,
                              child: Text(isBn ? c.bn : c.en),
                            ),
                          )
                          .toList(),
                      onChanged: (v) {
                        if (v != null) setState(() => _eventType = v);
                      },
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              _FieldLabel(
                                isBn ? 'শুরুর তারিখ *' : 'Start Date *',
                              ),
                              const SizedBox(height: 5),
                              _DateBoxButton(
                                value: _startDate,
                                onTap: () async {
                                  final picked = await widget.pickIsoDate(
                                    _startDate,
                                  );
                                  if (picked != null && mounted) {
                                    setState(() {
                                      _startDate = picked;
                                      if (picked.compareTo(_endDate) > 0) {
                                        _endDate = picked;
                                      }
                                    });
                                  }
                                },
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              _FieldLabel(isBn ? 'শেষ তারিখ *' : 'End Date *'),
                              const SizedBox(height: 5),
                              _DateBoxButton(
                                value: _endDate,
                                onTap: () async {
                                  final picked = await widget.pickIsoDate(
                                    _endDate,
                                  );
                                  if (picked != null && mounted) {
                                    setState(() => _endDate = picked);
                                  }
                                },
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    _FieldLabel(isBn ? 'স্থান (ঐচ্ছিক)' : 'Location (Optional)'),
                    const SizedBox(height: 5),
                    TextField(
                      controller: _locCtrl,
                      decoration: _dec(
                        isBn
                            ? 'যেমন: স্কুল অডিটোরিয়াম'
                            : 'e.g., School Auditorium',
                      ),
                    ),
                    const SizedBox(height: 12),
                    _FieldLabel(
                      isBn ? 'বিবরণ (ঐচ্ছিক)' : 'Description (Optional)',
                    ),
                    const SizedBox(height: 5),
                    TextField(
                      controller: _descCtrl,
                      maxLines: 3,
                      decoration: _dec(null),
                    ),
                    const SizedBox(height: 10),
                    InkWell(
                      onTap: () => setState(() => _rsvp = !_rsvp),
                      child: Row(
                        children: [
                          SizedBox(
                            width: 22,
                            height: 22,
                            child: Checkbox(
                              value: _rsvp,
                              activeColor: BrandColors.dashboardGreen,
                              shape: const RoundedRectangleBorder(
                                borderRadius: BorderRadius.zero,
                              ),
                              onChanged: (v) =>
                                  setState(() => _rsvp = v ?? false),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              isBn
                                  ? 'অংশগ্রহণকারীদের RSVP কনফার্মেশন প্রয়োজন'
                                  : 'Require RSVP confirmation from attendees',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: BrandColors.textBody,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              decoration: const BoxDecoration(
                border: Border(
                  top: BorderSide(color: BrandColors.borderLight),
                ),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  _SquareBtn(
                    label: isBn ? 'বাতিল' : 'Cancel',
                    primary: false,
                    onTap: () => Navigator.of(context).pop(false),
                  ),
                  const SizedBox(width: 8),
                  _SquareBtn(
                    key: const Key('event_save_btn'),
                    label: _saving
                        ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                        : (isBn ? 'ইভেন্ট সংরক্ষণ করুন' : 'Save Event'),
                    primary: true,
                    onTap: _saving ? null : _submit,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
