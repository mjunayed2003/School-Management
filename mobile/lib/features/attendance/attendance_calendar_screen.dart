import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/theme/brand_theme.dart';
import '../../core/utils/money_formatter.dart';
import '../auth/auth_state.dart';

enum AttendanceHubTab {
  teacher,
  accountant,
  librarian,
  student,
  operations,
  self,
  setup,
}

enum _StaffViewMode { calendar, dailyList }

class _RosterMember {
  const _RosterMember({
    required this.staffKey,
    required this.userId,
    required this.teacherId,
    required this.name,
    required this.nameBn,
    required this.role,
    required this.designation,
    this.todayStatus,
    this.markMethod,
    this.monthPct,
  });

  final String staffKey;
  final String? userId;
  final String? teacherId;
  final String name;
  final String? nameBn;
  final String role;
  final String designation;
  final String? todayStatus;
  final String? markMethod;
  final double? monthPct;

  _RosterMember copyWithStatus(String? status, {String? markMethod}) {
    return _RosterMember(
      staffKey: staffKey,
      userId: userId,
      teacherId: teacherId,
      name: name,
      nameBn: nameBn,
      role: role,
      designation: designation,
      todayStatus: status,
      markMethod: markMethod ?? this.markMethod,
      monthPct: monthPct,
    );
  }
}

class _StudentOption {
  const _StudentOption({
    required this.id,
    required this.nameEn,
    required this.nameBn,
    required this.code,
    required this.classLabel,
    required this.roll,
  });

  final String id;
  final String nameEn;
  final String? nameBn;
  final String? code;
  final String classLabel;
  final String? roll;
}

class _CalRecord {
  const _CalRecord({
    required this.date,
    required this.status,
    required this.checkInTime,
    required this.checkOutTime,
    required this.remarks,
  });

  final String date;
  final String status;
  final String? checkInTime;
  final String? checkOutTime;
  final String? remarks;
}

class _CalSummary {
  const _CalSummary({
    this.presentDays = 0,
    this.lateDays = 0,
    this.onLeaveDays = 0,
    this.absentDays = 0,
    this.halfDayDays = 0,
    this.holidayDays = 0,
    this.totalMarkedDays = 0,
    this.attendancePercentage = 0,
  });

  final int presentDays;
  final int lateDays;
  final int onLeaveDays;
  final int absentDays;
  final int halfDayDays;
  final int holidayDays;
  final int totalMarkedDays;
  final double attendancePercentage;

  factory _CalSummary.fromMap(Map<String, dynamic>? m) {
    if (m == null) return const _CalSummary();
    int i(String k) =>
        m[k] is num ? (m[k] as num).round() : int.tryParse('${m[k] ?? 0}') ?? 0;
    double d(String k) => m[k] is num
        ? (m[k] as num).toDouble()
        : double.tryParse('${m[k] ?? 0}') ?? 0;
    return _CalSummary(
      presentDays: i('presentDays'),
      lateDays: i('lateDays'),
      onLeaveDays: i('onLeaveDays'),
      absentDays: i('absentDays'),
      halfDayDays: i('halfDayDays'),
      holidayDays: i('holidayDays'),
      totalMarkedDays: i('totalMarkedDays'),
      attendancePercentage: d('attendancePercentage'),
    );
  }
}

class _CalendarPayload {
  const _CalendarPayload({
    required this.titleEn,
    required this.titleBn,
    required this.subtitle,
    required this.weeklyOffDays,
    required this.holidays,
    required this.summary,
    required this.records,
    this.staffUserId,
    this.staffTeacherId,
    this.studentId,
  });

  final String titleEn;
  final String titleBn;
  final String subtitle;
  final List<String> weeklyOffDays;
  final List<Map<String, dynamic>> holidays;
  final _CalSummary summary;
  final List<_CalRecord> records;
  final String? staffUserId;
  final String? staffTeacherId;
  final String? studentId;
}

const List<({String key, String en, String bn})> _allWeekdays = [
  (key: 'SUNDAY', en: 'Sun', bn: 'রবি'),
  (key: 'MONDAY', en: 'Mon', bn: 'সোম'),
  (key: 'TUESDAY', en: 'Tue', bn: 'মঙ্গল'),
  (key: 'WEDNESDAY', en: 'Wed', bn: 'বুধ'),
  (key: 'THURSDAY', en: 'Thu', bn: 'বৃহঃ'),
  (key: 'FRIDAY', en: 'Fri', bn: 'শুক্র'),
  (key: 'SATURDAY', en: 'Sat', bn: 'শনি'),
];

String _dhakaMonthIso() {
  final now = DateTime.now().toUtc().add(const Duration(hours: 6));
  return '${now.year}-${now.month.toString().padLeft(2, '0')}';
}

String _dhakaDateIso() {
  final now = DateTime.now().toUtc().add(const Duration(hours: 6));
  return '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
}

String _shiftMonth(String ym, int delta) {
  final parts = ym.split('-');
  final y = int.tryParse(parts[0]) ?? DateTime.now().year;
  final m = int.tryParse(parts.length > 1 ? parts[1] : '1') ?? 1;
  final dt = DateTime(y, m + delta, 1);
  return '${dt.year}-${dt.month.toString().padLeft(2, '0')}';
}

String _shiftDateIso(String iso, int deltaDays) {
  final parsed = DateTime.tryParse(iso);
  final base = parsed ?? DateTime.now().toUtc().add(const Duration(hours: 6));
  final next = base.add(Duration(days: deltaDays));
  return '${next.year}-${next.month.toString().padLeft(2, '0')}-${next.day.toString().padLeft(2, '0')}';
}

/// Mobile Attendance Calendar Center matching web `/dashboard/attendance-calendar`
/// (`DashboardAttendanceHub`) in strict 4-corner sharp style (`BorderRadius.zero`).
class AttendanceCalendarScreen extends ConsumerStatefulWidget {
  const AttendanceCalendarScreen({super.key, this.initialTab});

  final AttendanceHubTab? initialTab;

  @override
  ConsumerState<AttendanceCalendarScreen> createState() =>
      _AttendanceCalendarScreenState();
}

class _AttendanceCalendarScreenState
    extends ConsumerState<AttendanceCalendarScreen> {
  late AttendanceHubTab _activeTab;
  String _month = _dhakaMonthIso();

  String? _errorMsg;
  String? _successMsg;

  // Staff tabs state
  final TextEditingController _staffSearchCtrl = TextEditingController();
  String _staffSearch = '';
  _StaffViewMode _staffViewMode = _StaffViewMode.calendar;
  String _listDate = _dhakaDateIso();
  List<_RosterMember> _roster = const [];
  String _selectedStaffKey = '';
  _CalendarPayload? _staffCalendar;
  bool _loadingRoster = false;
  bool _loadingCalendar = false;
  final Set<String> _savingStaffKeys = {};
  bool _bulkMarkingStaff = false;

  // Student tab state
  final TextEditingController _studentSearchCtrl = TextEditingController();
  String _studentSearch = '';
  List<_StudentOption> _students = const [];
  String _selectedStudentId = '';
  _CalendarPayload? _studentCalendar;
  bool _loadingStudentCal = false;

  // Self tab state
  _CalendarPayload? _selfCalendar;
  bool _loadingSelfCal = false;

  // Operations overview state
  Map<String, dynamic>? _opsOverview;
  bool _loadingOps = false;

  // Setup tab state
  List<String> _studentOffDays = ['FRIDAY'];
  List<Map<String, dynamic>> _sectionShifts = const [];
  List<Map<String, dynamic>> _staffSchedules = const [];
  List<Map<String, dynamic>> _holidays = const [];
  bool _loadingSetup = false;
  bool _savingSetup = false;

  bool _isPrincipal(AuthUser? user) {
    if (user == null) return false;
    final r = user.normalizedRole;
    return r == 'PRINCIPAL' ||
        r == 'HEADMASTER' ||
        r == 'ADMIN' ||
        r == 'SUPER_ADMIN' ||
        r == 'OWNER';
  }

  bool _isTeacher(AuthUser? user) {
    if (user == null) return false;
    final r = user.normalizedRole;
    return r == 'TEACHER' || r == 'CLASS_TEACHER';
  }

  bool get _isStaffTab =>
      _activeTab == AttendanceHubTab.teacher ||
      _activeTab == AttendanceHubTab.accountant ||
      _activeTab == AttendanceHubTab.librarian;

  String get _staffRoleParam {
    switch (_activeTab) {
      case AttendanceHubTab.accountant:
        return 'ACCOUNTANT';
      case AttendanceHubTab.librarian:
        return 'LIBRARIAN';
      default:
        return 'TEACHER';
    }
  }

  @override
  void initState() {
    super.initState();
    final user = ref.read(authProvider).user;
    final principal = _isPrincipal(user);
    final teacher = _isTeacher(user);
    _activeTab =
        widget.initialTab ??
        (principal
            ? AttendanceHubTab.teacher
            : teacher
            ? AttendanceHubTab.student
            : AttendanceHubTab.self);
    if (!principal &&
        (_activeTab == AttendanceHubTab.teacher ||
            _activeTab == AttendanceHubTab.accountant ||
            _activeTab == AttendanceHubTab.librarian ||
            _activeTab == AttendanceHubTab.setup)) {
      _activeTab = teacher
          ? AttendanceHubTab.student
          : AttendanceHubTab.self;
    }
    Future.microtask(() => _loadForActiveTab(forceRefresh: false));
  }

  @override
  void dispose() {
    _staffSearchCtrl.dispose();
    _studentSearchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadForActiveTab({required bool forceRefresh}) async {
    if (_isStaffTab) {
      await _loadRosterAndCalendar(forceRefresh: forceRefresh);
    } else if (_activeTab == AttendanceHubTab.student) {
      await _loadStudentsAndCalendar(forceRefresh: forceRefresh);
    } else if (_activeTab == AttendanceHubTab.self) {
      await _loadSelfCalendar(forceRefresh: forceRefresh);
    } else if (_activeTab == AttendanceHubTab.operations) {
      await _loadOperations(forceRefresh: forceRefresh);
    } else if (_activeTab == AttendanceHubTab.setup) {
      await _loadSetup(forceRefresh: forceRefresh);
    }
  }

  List<_CalRecord> _parseRecords(dynamic raw) {
    if (raw is! List) return const [];
    return raw.whereType<Map<String, dynamic>>().map((r) {
      final rawDate = (r['date'] ?? '').toString();
      return _CalRecord(
        date: rawDate.contains('T') ? rawDate.split('T').first : rawDate,
        status: (r['status'] ?? '').toString().toUpperCase(),
        checkInTime: r['checkInTime']?.toString(),
        checkOutTime: r['checkOutTime']?.toString(),
        remarks: r['remarks']?.toString(),
      );
    }).toList();
  }

  List<String> _parseStringList(dynamic raw) {
    if (raw is! List) return const [];
    return raw.map((e) => e.toString().toUpperCase()).toList();
  }

  List<Map<String, dynamic>> _parseMapList(dynamic raw) {
    if (raw is List) return raw.whereType<Map<String, dynamic>>().toList();
    if (raw is Map<String, dynamic>) {
      if (raw['data'] is List) {
        return (raw['data'] as List).whereType<Map<String, dynamic>>().toList();
      }
    }
    return const [];
  }

  Future<void> _loadRosterAndCalendar({required bool forceRefresh}) async {
    final api = ref.read(apiClientProvider);
    if (mounted) {
      setState(() {
        _loadingRoster = true;
        _errorMsg = null;
      });
    }
    try {
      final res = await api.getJson(
        '/attendance/staff/roster',
        queryParameters: {'date': _listDate, 'role': _staffRoleParam},
        forceRefresh: forceRefresh,
      );
      final rawList = res['staff'] is List ? res['staff'] as List : const [];
      final list = rawList
          .whereType<Map<String, dynamic>>()
          .map((m) {
            final rec = m['record'] is Map
                ? (m['record'] as Map).map((k, v) => MapEntry(k.toString(), v))
                : null;
            final summary = m['monthSummary'] is Map
                ? (m['monthSummary'] as Map).map(
                    (k, v) => MapEntry(k.toString(), v),
                  )
                : null;
            final rawPct = summary?['attendancePercentage'];
            final pct = rawPct is num
                ? rawPct.toDouble()
                : double.tryParse('${rawPct ?? ''}');
            return _RosterMember(
              staffKey: (m['staffKey'] ?? m['userId'] ?? m['teacherId'] ?? '')
                  .toString(),
              userId: m['userId']?.toString(),
              teacherId: m['teacherId']?.toString(),
              name: (m['name'] ?? '').toString(),
              nameBn: m['nameBn']?.toString(),
              role: (m['role'] ?? _staffRoleParam).toString(),
              designation: (m['designation'] ?? '').toString(),
              todayStatus: rec?['status']?.toString().toUpperCase(),
              markMethod: rec?['markMethod']?.toString().toUpperCase(),
              monthPct: pct,
            );
          })
          .where((m) => m.staffKey.isNotEmpty)
          .toList();

      if (!mounted) return;
      final nextKey = list.any((m) => m.staffKey == _selectedStaffKey)
          ? _selectedStaffKey
          : (list.isNotEmpty ? list.first.staffKey : '');
      setState(() {
        _roster = list;
        _selectedStaffKey = nextKey;
        if (nextKey.isEmpty) _staffCalendar = null;
      });
      if (_staffViewMode == _StaffViewMode.calendar && nextKey.isNotEmpty) {
        await _loadStaffCalendar(forceRefresh: forceRefresh);
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _roster = const [];
          _selectedStaffKey = '';
          _staffCalendar = null;
        });
      }
    } finally {
      if (mounted) setState(() => _loadingRoster = false);
    }
  }

  Future<void> _quickMarkStaff(
    _RosterMember member,
    String status,
    bool isBn,
  ) async {
    if ((member.userId == null || member.userId!.isEmpty) &&
        (member.teacherId == null || member.teacherId!.isEmpty)) {
      return;
    }
    final prevStatus = member.todayStatus;
    final prevMethod = member.markMethod;

    setState(() {
      _errorMsg = null;
      _successMsg = null;
      _savingStaffKeys.add(member.staffKey);
      _roster = _roster
          .map(
            (m) => m.staffKey == member.staffKey
                ? m.copyWithStatus(status, markMethod: 'MANUAL')
                : m,
          )
          .toList();
    });

    try {
      await ref.read(apiClientProvider).postJson(
        '/attendance/staff',
        data: {
          if (member.userId != null && member.userId!.isNotEmpty)
            'userId': member.userId,
          if (member.teacherId != null && member.teacherId!.isNotEmpty)
            'teacherId': member.teacherId,
          'date': _listDate,
          'status': status,
        },
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _roster = _roster
            .map(
              (m) => m.staffKey == member.staffKey
                  ? m.copyWithStatus(prevStatus, markMethod: prevMethod)
                  : m,
            )
            .toList();
        _errorMsg = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _roster = _roster
            .map(
              (m) => m.staffKey == member.staffKey
                  ? m.copyWithStatus(prevStatus, markMethod: prevMethod)
                  : m,
            )
            .toList();
        _errorMsg = isBn
            ? 'উপস্থিতি আপডেট করা যায়নি।'
            : 'Failed to update attendance.';
      });
    } finally {
      if (mounted) {
        setState(() => _savingStaffKeys.remove(member.staffKey));
      }
    }
  }

  Future<void> _markAllStaffPresent(
    List<_RosterMember> targets,
    bool isBn,
  ) async {
    final eligible = targets
        .where(
          (m) =>
              (m.userId != null && m.userId!.isNotEmpty) ||
              (m.teacherId != null && m.teacherId!.isNotEmpty),
        )
        .take(200)
        .toList();
    if (eligible.isEmpty) return;

    final snapshot = List<_RosterMember>.from(_roster);
    final eligibleKeys = eligible.map((e) => e.staffKey).toSet();

    setState(() {
      _bulkMarkingStaff = true;
      _errorMsg = null;
      _successMsg = null;
      _roster = _roster
          .map(
            (m) => eligibleKeys.contains(m.staffKey)
                ? m.copyWithStatus('PRESENT', markMethod: 'MANUAL')
                : m,
          )
          .toList();
    });

    try {
      await ref.read(apiClientProvider).postJson(
        '/attendance/staff/bulk',
        data: {
          'date': _listDate,
          'records': eligible
              .map(
                (m) => {
                  if (m.userId != null && m.userId!.isNotEmpty)
                    'userId': m.userId,
                  if (m.teacherId != null && m.teacherId!.isNotEmpty)
                    'teacherId': m.teacherId,
                  'status': 'PRESENT',
                },
              )
              .toList(),
        },
      );
      if (mounted) {
        setState(() {
          _successMsg = isBn
              ? '$_listDate তারিখে ${MoneyFormatter.localizeDigits('${eligible.length}', bangla: true)} জনকে উপস্থিত সংরক্ষণ করা হয়েছে।'
              : 'Marked ${eligible.length} staff member(s) Present for $_listDate.';
        });
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _roster = snapshot;
          _errorMsg = e.message;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _roster = snapshot;
          _errorMsg = isBn
              ? 'সবাইকে উপস্থিত দেওয়া যায়নি।'
              : 'Failed to mark all present.';
        });
      }
    } finally {
      if (mounted) setState(() => _bulkMarkingStaff = false);
    }
  }

  Future<void> _pickListDate() async {
    final current = DateTime.tryParse(_listDate) ?? DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: current,
      firstDate: DateTime(2020, 1, 1),
      lastDate: DateTime(2035, 12, 31),
    );
    if (picked == null || !mounted) return;
    final iso =
        '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
    setState(() => _listDate = iso);
    await _loadRosterAndCalendar(forceRefresh: true);
  }

  Future<void> _loadStaffCalendar({required bool forceRefresh}) async {
    final member = _roster
        .where((m) => m.staffKey == _selectedStaffKey)
        .firstOrNull;
    if (member == null) return;
    final api = ref.read(apiClientProvider);
    if (mounted) {
      setState(() {
        _loadingCalendar = true;
        _errorMsg = null;
      });
    }
    try {
      final qp = <String, dynamic>{'month': _month};
      if (member.userId != null && member.userId!.isNotEmpty) {
        qp['userId'] = member.userId;
      } else if (member.teacherId != null && member.teacherId!.isNotEmpty) {
        qp['teacherId'] = member.teacherId;
      }
      final res = await api.getJson(
        '/attendance/staff/calendar',
        queryParameters: qp,
        forceRefresh: forceRefresh,
      );
      final staff = res['staff'] is Map<String, dynamic>
          ? res['staff'] as Map<String, dynamic>
          : <String, dynamic>{};
      final name = (staff['name'] ?? member.name).toString();
      final nameBn = (staff['nameBn'] ?? member.nameBn ?? name).toString();
      final desig = (staff['designation'] ?? member.designation).toString();
      final role = (staff['role'] ?? member.role).toString();
      final offDays = _parseStringList(res['weeklyOffDays']);
      final payload = _CalendarPayload(
        titleEn: '$name — Attendance Calendar',
        titleBn: '$nameBn — উপস্থিতি ক্যালেন্ডার',
        subtitle: '$desig ($role)',
        weeklyOffDays: offDays,
        holidays: _parseMapList(res['holidays']),
        summary: _CalSummary.fromMap(
          res['summary'] is Map<String, dynamic>
              ? res['summary'] as Map<String, dynamic>
              : null,
        ),
        records: _parseRecords(res['records']),
        staffUserId: staff['userId']?.toString() ?? member.userId,
        staffTeacherId: staff['teacherId']?.toString() ?? member.teacherId,
      );
      if (mounted) setState(() => _staffCalendar = payload);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _loadingCalendar = false);
    }
  }

  Future<void> _loadStudentsAndCalendar({required bool forceRefresh}) async {
    final api = ref.read(apiClientProvider);
    if (_students.isEmpty || forceRefresh) {
      try {
        final res = await api.getJson(
          '/students',
          queryParameters: const {'limit': 100},
          forceRefresh: forceRefresh,
        );
        final list = _parseMapList(res).map((st) {
          final lvl = st['currentLevel'] is Map<String, dynamic>
              ? (st['currentLevel'] as Map<String, dynamic>)['name']?.toString()
              : st['levelName']?.toString();
          final sec = st['currentSection'] is Map<String, dynamic>
              ? (st['currentSection'] as Map<String, dynamic>)['name']
                    ?.toString()
              : st['sectionName']?.toString();
          final cls = [
            if (lvl != null && lvl.isNotEmpty) lvl,
            if (sec != null && sec.isNotEmpty) sec,
          ].join(' - ');
          return _StudentOption(
            id: (st['id'] ?? '').toString(),
            nameEn: (st['nameEn'] ?? st['name'] ?? '').toString(),
            nameBn: st['nameBn']?.toString(),
            code: st['studentCode']?.toString(),
            classLabel: cls,
            roll: st['currentRollNumber']?.toString(),
          );
        }).where((s) => s.id.isNotEmpty).toList();

        if (mounted) {
          setState(() {
            _students = list;
            if (_selectedStudentId.isEmpty && list.isNotEmpty) {
              _selectedStudentId = list.first.id;
            }
          });
        }
      } catch (_) {
        // Ignore if student list restricted
      }
    }
    if (_selectedStudentId.isNotEmpty) {
      await _loadStudentCalendar(forceRefresh: forceRefresh);
    }
  }

  Future<void> _loadStudentCalendar({required bool forceRefresh}) async {
    if (_selectedStudentId.isEmpty) return;
    final api = ref.read(apiClientProvider);
    if (mounted) {
      setState(() {
        _loadingStudentCal = true;
        _errorMsg = null;
      });
    }
    try {
      final res = await api.getJson(
        '/attendance/students/calendar',
        queryParameters: {'studentId': _selectedStudentId, 'month': _month},
        forceRefresh: forceRefresh,
      );
      final st = res['student'] is Map<String, dynamic>
          ? res['student'] as Map<String, dynamic>
          : <String, dynamic>{};
      final name = (st['name'] ?? 'Student').toString();
      final nameBn = (st['nameBn'] ?? name).toString();
      final roll = st['rollNumber']?.toString();
      final payload = _CalendarPayload(
        titleEn: '$name — Student Calendar',
        titleBn: '$nameBn — শিক্ষার্থী ক্যালেন্ডার',
        subtitle: roll != null && roll.isNotEmpty ? 'Roll #$roll' : '',
        weeklyOffDays: _parseStringList(res['weeklyOffDays']),
        holidays: _parseMapList(res['holidays']),
        summary: _CalSummary.fromMap(
          res['summary'] is Map<String, dynamic>
              ? res['summary'] as Map<String, dynamic>
              : null,
        ),
        records: _parseRecords(res['records']),
        studentId: st['id']?.toString() ?? _selectedStudentId,
      );
      if (mounted) setState(() => _studentCalendar = payload);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _loadingStudentCal = false);
    }
  }

  Future<void> _loadSelfCalendar({required bool forceRefresh}) async {
    final api = ref.read(apiClientProvider);
    if (mounted) {
      setState(() {
        _loadingSelfCal = true;
        _errorMsg = null;
      });
    }
    try {
      final res = await api.getJson(
        '/attendance/staff/me',
        queryParameters: {'month': _month},
        forceRefresh: forceRefresh,
      );
      final staff = res['staff'] is Map<String, dynamic>
          ? res['staff'] as Map<String, dynamic>
          : <String, dynamic>{};
      final name = (staff['name'] ?? 'My Attendance').toString();
      final desig = (staff['designation'] ?? '').toString();
      final role = (staff['role'] ?? '').toString();
      final payload = _CalendarPayload(
        titleEn: 'My Attendance Calendar',
        titleBn: 'আমার উপস্থিতি ক্যালেন্ডার',
        subtitle: '$name · $desig ($role)',
        weeklyOffDays: _parseStringList(res['weeklyOffDays']).isNotEmpty
            ? _parseStringList(res['weeklyOffDays'])
            : const ['FRIDAY', 'SATURDAY'],
        holidays: _parseMapList(res['holidays']),
        summary: _CalSummary.fromMap(
          res['summary'] is Map<String, dynamic>
              ? res['summary'] as Map<String, dynamic>
              : null,
        ),
        records: _parseRecords(res['records']),
      );
      if (mounted) setState(() => _selfCalendar = payload);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _loadingSelfCal = false);
    }
  }

  Future<void> _loadOperations({required bool forceRefresh}) async {
    final api = ref.read(apiClientProvider);
    if (mounted) setState(() => _loadingOps = true);
    try {
      final res = await api.getJson(
        '/attendance/reports/overview',
        queryParameters: const {'scope': 'today'},
        forceRefresh: forceRefresh,
      );
      if (mounted) setState(() => _opsOverview = res);
    } catch (_) {
      // Ignore if overview restricted
    } finally {
      if (mounted) setState(() => _loadingOps = false);
    }
  }

  Future<void> _loadSetup({required bool forceRefresh}) async {
    final api = ref.read(apiClientProvider);
    final year = DateTime.now().year;
    if (mounted) {
      setState(() {
        _loadingSetup = true;
        _errorMsg = null;
      });
    }
    try {
      final results = await Future.wait<Map<String, dynamic>>([
        api
            .getJson('/attendance/settings', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson(
              '/attendance/sections/schedules',
              forceRefresh: forceRefresh,
            )
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson('/attendance/staff/schedules', forceRefresh: forceRefresh)
            .catchError((_) => <String, dynamic>{}),
        api
            .getJson(
              '/attendance/holidays',
              queryParameters: {'year': year},
              forceRefresh: forceRefresh,
            )
            .catchError((_) => <String, dynamic>{}),
      ]);
      if (!mounted) return;
      final off = _parseStringList(results[0]['weeklyOffDays']);
      setState(() {
        _studentOffDays = off.isNotEmpty ? off : ['FRIDAY'];
        _sectionShifts = results[1]['sections'] is List
            ? (results[1]['sections'] as List)
                  .whereType<Map<String, dynamic>>()
                  .toList()
            : const [];
        _staffSchedules = results[2]['schedules'] is List
            ? (results[2]['schedules'] as List)
                  .whereType<Map<String, dynamic>>()
                  .toList()
            : const [];
        _holidays = _parseMapList(results[3]);
      });
    } finally {
      if (mounted) setState(() => _loadingSetup = false);
    }
  }

  Future<void> _saveStudentOffDays(bool isBn) async {
    setState(() {
      _savingSetup = true;
      _errorMsg = null;
      _successMsg = null;
    });
    try {
      await ref.read(apiClientProvider).patchJson(
        '/attendance/settings',
        data: {'weeklyOffDays': _studentOffDays},
      );
      if (!mounted) return;
      setState(() {
        _successMsg = isBn
            ? 'সকল শ্রেণি ও সেকশনের শিক্ষার্থীদের সাপ্তাহিক ছুটি সংরক্ষিত হয়েছে।'
            : 'Student weekly off days saved for all classes & sections.';
      });
      await _loadSetup(forceRefresh: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    } finally {
      if (mounted) setState(() => _savingSetup = false);
    }
  }

  Future<void> _deleteHoliday(String id) async {
    try {
      await ref
          .read(apiClientProvider)
          .deleteJson('/attendance/holidays/${Uri.encodeComponent(id)}');
      if (mounted) {
        setState(() {
          _holidays = _holidays.where((h) => '${h['id']}' != id).toList();
        });
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _errorMsg = e.message);
    }
  }

  Future<void> _openMarkDayModal({
    required bool isStaff,
    required _CalendarPayload cal,
    required String dateIso,
    required bool isBn,
  }) async {
    final existing = cal.records.where((r) => r.date == dateIso).firstOrNull;
    final saved = await showDialog<bool>(
      context: context,
      builder: (_) => _MarkDayDialog(
        isStaff: isStaff,
        dateIso: dateIso,
        initialStatus: existing?.status ?? 'PRESENT',
        initialRemarks: existing?.remarks ?? '',
        staffUserId: cal.staffUserId,
        staffTeacherId: cal.staffTeacherId,
        studentId: cal.studentId,
        isBn: isBn,
        api: ref.read(apiClientProvider),
      ),
    );
    if (saved == true && mounted) {
      setState(() {
        _successMsg = isBn
            ? '$dateIso তারিখের উপস্থিতি সংরক্ষিত হয়েছে।'
            : 'Saved attendance for $dateIso.';
      });
      if (isStaff) {
        await _loadStaffCalendar(forceRefresh: true);
      } else {
        await _loadStudentCalendar(forceRefresh: true);
      }
    }
  }

  Future<void> _openGrantLeaveModal({
    required bool isStaff,
    required _CalendarPayload cal,
    required bool isBn,
  }) async {
    final saved = await showDialog<bool>(
      context: context,
      builder: (_) => _GrantLeaveDialog(
        isStaff: isStaff,
        staffUserId: cal.staffUserId,
        staffTeacherId: cal.staffTeacherId,
        studentId: cal.studentId,
        isBn: isBn,
        api: ref.read(apiClientProvider),
      ),
    );
    if (saved == true && mounted) {
      setState(() {
        _successMsg = isBn
            ? 'ছুটি সফলভাবে যুক্ত হয়েছে।'
            : 'Leave / offday granted successfully.';
      });
      if (isStaff) {
        await _loadStaffCalendar(forceRefresh: true);
      } else {
        await _loadStudentCalendar(forceRefresh: true);
      }
    }
  }

  Future<void> _openSwapDayModal({
    required _CalendarPayload cal,
    required bool isBn,
  }) async {
    final saved = await showDialog<bool>(
      context: context,
      builder: (_) => _SwapDayDialog(
        staffUserId: cal.staffUserId,
        staffTeacherId: cal.staffTeacherId,
        isBn: isBn,
        api: ref.read(apiClientProvider),
      ),
    );
    if (saved == true && mounted) {
      setState(() {
        _successMsg = isBn
            ? 'তারিখ সফলভাবে সোয়াপ হয়েছে।'
            : 'Days swapped successfully.';
      });
      await _loadStaffCalendar(forceRefresh: true);
    }
  }

  Future<void> _openAddHolidayModal(bool isBn) async {
    final saved = await showDialog<bool>(
      context: context,
      builder: (_) =>
          _AddHolidayDialog(isBn: isBn, api: ref.read(apiClientProvider)),
    );
    if (saved == true && mounted) {
      setState(() {
        _successMsg = isBn
            ? 'ছুটির দিন যুক্ত হয়েছে।'
            : 'Holiday added successfully.';
      });
      await _loadSetup(forceRefresh: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = ref.watch(appStringsProvider).isBn;
    final user = ref.watch(authProvider).user;
    final principal = _isPrincipal(user);
    final teacher = _isTeacher(user);

    final tabs = <({AttendanceHubTab id, String en, String bn})>[
      if (principal) ...const [
        (id: AttendanceHubTab.teacher, en: 'Teachers', bn: 'শিক্ষক'),
        (id: AttendanceHubTab.accountant, en: 'Accountants', bn: 'হিসাবরক্ষক'),
        (id: AttendanceHubTab.librarian, en: 'Librarians', bn: 'গ্রন্থাগারিক'),
      ],
      if (principal || teacher) ...const [
        (id: AttendanceHubTab.student, en: 'Students', bn: 'শিক্ষার্থী'),
        (
          id: AttendanceHubTab.operations,
          en: 'Roll Call, ID & QR',
          bn: 'রোল কল, আইডি ও QR',
        ),
      ],
      const (id: AttendanceHubTab.self, en: 'My Calendar', bn: 'আমার ক্যালেন্ডার'),
      if (principal)
        const (
          id: AttendanceHubTab.setup,
          en: 'Shifts, Offdays & Holidays',
          bn: 'শিফট, ছুটি ও হলিডে',
        ),
    ];

    return Container(
      color: BrandColors.dashboardCanvas,
      child: RefreshIndicator(
        color: BrandColors.dashboardGreen,
        onRefresh: () => _loadForActiveTab(forceRefresh: true),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: ClampingScrollPhysics(),
          ),
          padding: const EdgeInsets.all(14),
          children: [
            // 1. Sub-navigation bar matching web attendance-calendar/page.tsx
            Container(
              key: const Key('att_cal_subnav'),
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: BrandColors.surfaceWhite,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Wrap(
                spacing: 6,
                runSpacing: 6,
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      _SquareBtn(
                        label: isBn
                            ? 'উপস্থিতি সেন্টার (সকল)'
                            : 'Attendance Center (All)',
                        primary: _activeTab != AttendanceHubTab.self,
                        onTap: () {
                          final target = principal
                              ? AttendanceHubTab.teacher
                              : teacher
                              ? AttendanceHubTab.student
                              : AttendanceHubTab.self;
                          setState(() => _activeTab = target);
                          _loadForActiveTab(forceRefresh: false);
                        },
                      ),
                      _SquareBtn(
                        label: isBn ? 'আমার উপস্থিতি' : 'My Attendance',
                        primary: _activeTab == AttendanceHubTab.self,
                        onTap: () {
                          setState(() => _activeTab = AttendanceHubTab.self);
                          _loadForActiveTab(forceRefresh: false);
                        },
                      ),
                    ],
                  ),
                  InkWell(
                    onTap: () => context.go('/home'),
                    child: Text(
                      isBn ? '← ড্যাশবোর্ডে ফিরুন' : '← Back to Dashboard',
                      style: const TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: BrandColors.dashboardGreen,
                      ),
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 12),

            // 2. Hub Header + Role Tabs (4-corner)
            Container(
              key: const Key('att_cal_hub_header'),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: BrandColors.surfaceWhite,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    isBn
                        ? 'উপস্থিতি ক্যালেন্ডার সেন্টার (শিক্ষক, হিসাবরক্ষক, গ্রন্থাগারিক ও শিক্ষার্থী)'
                        : 'Attendance Calendar Center (Teachers, Accountants, Librarians & Students)',
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: BrandColors.darkInk,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    isBn
                        ? 'যেকোনো শিক্ষক, হিসাবরক্ষক, গ্রন্থাগারিক বা শিক্ষার্থীর ক্যালেন্ডার দেখুন, ম্যানুয়াল উপস্থিতি দিন, ছুটি দিন বা অফডে সোয়াপ করুন।'
                        : 'View any Teacher, Accountant, Librarian, or Student calendar, mark manual attendance, grant leave, or swap offdays.',
                    style: const TextStyle(
                      fontSize: 11.5,
                      color: BrandColors.textMuted,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: tabs.map((t) {
                      return _SquareBtn(
                        key: Key('hub_tab_${t.id.name}'),
                        label: isBn ? t.bn : t.en,
                        primary: _activeTab == t.id,
                        onTap: () {
                          setState(() {
                            _activeTab = t.id;
                            _errorMsg = null;
                            _successMsg = null;
                          });
                          _loadForActiveTab(forceRefresh: false);
                        },
                      );
                    }).toList(),
                  ),
                ],
              ),
            ),

            if (_errorMsg != null) ...[
              const SizedBox(height: 10),
              _AlertBox(
                message: _errorMsg!,
                isError: true,
                onDismiss: () => setState(() => _errorMsg = null),
              ),
            ],
            if (_successMsg != null) ...[
              const SizedBox(height: 10),
              _AlertBox(
                message: _successMsg!,
                isError: false,
                onDismiss: () => setState(() => _successMsg = null),
              ),
            ],

            const SizedBox(height: 12),

            // 3. Active Tab Body
            if (_isStaffTab)
              _buildStaffTab(isBn)
            else if (_activeTab == AttendanceHubTab.student)
              _buildStudentTab(isBn)
            else if (_activeTab == AttendanceHubTab.operations)
              _buildOperationsTab(isBn)
            else if (_activeTab == AttendanceHubTab.self)
              _buildSelfTab(isBn)
            else if (_activeTab == AttendanceHubTab.setup && principal)
              _buildSetupTab(isBn),
          ],
        ),
      ),
    );
  }

  Widget _buildStaffTab(bool isBn) {
    final q = _staffSearch.trim().toLowerCase();
    final filtered = _roster.where((m) {
      if (q.isEmpty) return true;
      return '${m.name} ${m.nameBn ?? ''} ${m.designation} ${m.role}'
          .toLowerCase()
          .contains(q);
    }).toList();
    final activeVal = filtered.any((m) => m.staffKey == _selectedStaffKey)
        ? _selectedStaffKey
        : (filtered.isNotEmpty ? filtered.first.staffKey : '');

    return Column(
      key: const Key('att_cal_staff_section'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Calendar vs Daily List (Device-Offline Quick Mark) Toggle
              Row(
                children: [
                  Expanded(
                    child: InkWell(
                      key: const Key('staff_view_calendar_btn'),
                      onTap: () {
                        if (_staffViewMode == _StaffViewMode.calendar) return;
                        setState(() => _staffViewMode = _StaffViewMode.calendar);
                        if (_selectedStaffKey.isNotEmpty) {
                          _loadStaffCalendar(forceRefresh: true);
                        }
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(vertical: 9),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: _staffViewMode == _StaffViewMode.calendar
                              ? BrandColors.dashboardGreen
                              : BrandColors.surfaceWhite,
                          border: Border.all(
                            color: _staffViewMode == _StaffViewMode.calendar
                                ? BrandColors.dashboardGreen
                                : BrandColors.borderLight,
                          ),
                        ),
                        child: Text(
                          isBn ? 'ক্যালেন্ডার ভিউ' : 'Calendar View',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: _staffViewMode == _StaffViewMode.calendar
                                ? Colors.white
                                : BrandColors.darkInk,
                          ),
                        ),
                      ),
                    ),
                  ),
                  Expanded(
                    child: InkWell(
                      key: const Key('staff_view_list_btn'),
                      onTap: () {
                        if (_staffViewMode == _StaffViewMode.dailyList) return;
                        setState(
                          () => _staffViewMode = _StaffViewMode.dailyList,
                        );
                        _loadRosterAndCalendar(forceRefresh: true);
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(vertical: 9),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: _staffViewMode == _StaffViewMode.dailyList
                              ? BrandColors.dashboardGreen
                              : BrandColors.surfaceWhite,
                          border: Border.all(
                            color: _staffViewMode == _StaffViewMode.dailyList
                                ? BrandColors.dashboardGreen
                                : BrandColors.borderLight,
                          ),
                        ),
                        child: Text(
                          isBn
                              ? 'দৈনিক তালিকা (দ্রুত হাজিরা)'
                              : 'Daily List (Quick Mark)',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: _staffViewMode == _StaffViewMode.dailyList
                                ? Colors.white
                                : BrandColors.darkInk,
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _staffSearchCtrl,
                decoration: InputDecoration(
                  isDense: true,
                  hintText: isBn
                      ? 'নাম, আইডি বা পদবি দিয়ে খুঁজুন...'
                      : 'Search by name, ID or designation...',
                  prefixIcon: const Icon(Icons.search, size: 18),
                  border: const OutlineInputBorder(
                    borderRadius: BorderRadius.zero,
                  ),
                ),
                onChanged: (v) => setState(() => _staffSearch = v),
              ),
              const SizedBox(height: 8),
              if (_staffViewMode == _StaffViewMode.calendar)
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: activeVal.isNotEmpty ? activeVal : null,
                        isDense: true,
                        isExpanded: true,
                        decoration: InputDecoration(
                          isDense: true,
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 10,
                          ),
                          border: const OutlineInputBorder(
                            borderRadius: BorderRadius.zero,
                          ),
                          hintText: _loadingRoster
                              ? (isBn ? 'লোড হচ্ছে...' : 'Loading...')
                              : (isBn ? 'কোনো সদস্য নেই' : 'No accounts found'),
                        ),
                        items: filtered
                            .map(
                              (m) => DropdownMenuItem(
                                value: m.staffKey,
                                child: Text(
                                  '${m.name} — ${m.designation}',
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            )
                            .toList(),
                        onChanged: (v) {
                          if (v != null) {
                            setState(() => _selectedStaffKey = v);
                            _loadStaffCalendar(forceRefresh: false);
                          }
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    _SquareBtn(
                      label: isBn ? 'রিফ্রেশ' : 'Refresh',
                      onTap: _selectedStaffKey.isNotEmpty
                          ? () => _loadStaffCalendar(forceRefresh: true)
                          : null,
                    ),
                  ],
                )
              else
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isBn
                          ? 'ডিভাইস সমস্যা হলে Present, Absent, Late বা Leave চাপলেই সাথে সাথে আপডেট হবে।'
                          : 'Device offline? Tap Present, Absent, Late, or Leave to update instantly.',
                      style: const TextStyle(
                        fontSize: 11,
                        color: BrandColors.textMuted,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        _SquareBtn(
                          label: '‹',
                          onTap: () {
                            setState(
                              () => _listDate = _shiftDateIso(_listDate, -1),
                            );
                            _loadRosterAndCalendar(forceRefresh: true);
                          },
                        ),
                        const SizedBox(width: 6),
                        Expanded(
                          child: InkWell(
                            key: const Key('staff_list_date_btn'),
                            onTap: _pickListDate,
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 9,
                              ),
                              decoration: BoxDecoration(
                                color: BrandColors.dashboardCanvas,
                                border: Border.all(
                                  color: BrandColors.borderLight,
                                ),
                              ),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  const Icon(
                                    Icons.calendar_today,
                                    size: 13,
                                    color: BrandColors.dashboardGreen,
                                  ),
                                  const SizedBox(width: 6),
                                  Text(
                                    MoneyFormatter.localizeDigits(
                                      _listDate,
                                      bangla: isBn,
                                    ),
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: BrandColors.darkInk,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        _SquareBtn(
                          label: '›',
                          onTap: () {
                            setState(
                              () => _listDate = _shiftDateIso(_listDate, 1),
                            );
                            _loadRosterAndCalendar(forceRefresh: true);
                          },
                        ),
                        const SizedBox(width: 6),
                        _SquareBtn(
                          label: isBn ? 'রিফ্রেশ' : 'Refresh',
                          onTap: _loadingRoster
                              ? null
                              : () =>
                                    _loadRosterAndCalendar(forceRefresh: true),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    SizedBox(
                      width: double.infinity,
                      child: _SquareBtn(
                        key: const Key('staff_mark_all_present_btn'),
                        label: _bulkMarkingStaff
                            ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                            : (isBn
                                  ? 'সবাইকে উপস্থিত দিন (Mark All Present)'
                                  : 'Mark All Present'),
                        primary: true,
                        onTap:
                            _loadingRoster ||
                                _bulkMarkingStaff ||
                                filtered.isEmpty
                            ? null
                            : () => _markAllStaffPresent(filtered, isBn),
                      ),
                    ),
                  ],
                ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (_staffViewMode == _StaffViewMode.dailyList)
          _buildStaffDailyListBody(filtered, isBn)
        else
          _PeopleDeskCalendarCard(
            payload: _staffCalendar,
            month: _month,
            isBn: isBn,
            isLoading: _loadingRoster || _loadingCalendar,
            editable: _staffCalendar != null,
            allowSwap: _staffCalendar != null,
            onChangeMonth: (next) {
              setState(() => _month = next);
              _loadStaffCalendar(forceRefresh: false);
            },
            onTapDay: _staffCalendar != null
                ? (dateIso) => _openMarkDayModal(
                    isStaff: true,
                    cal: _staffCalendar!,
                    dateIso: dateIso,
                    isBn: isBn,
                  )
                : null,
            onGrantLeave: _staffCalendar != null
                ? () => _openGrantLeaveModal(
                    isStaff: true,
                    cal: _staffCalendar!,
                    isBn: isBn,
                  )
                : null,
            onSwapDay: _staffCalendar != null
                ? () => _openSwapDayModal(cal: _staffCalendar!, isBn: isBn)
                : null,
          ),
      ],
    );
  }

  Widget _buildStaffDailyListBody(List<_RosterMember> members, bool isBn) {
    int present = 0;
    int absent = 0;
    int late = 0;
    int onLeave = 0;
    int unmarked = 0;

    for (final m in members) {
      switch (m.todayStatus) {
        case 'PRESENT':
          present++;
          break;
        case 'ABSENT':
          absent++;
          break;
        case 'LATE':
          late++;
          break;
        case 'ON_LEAVE':
          onLeave++;
          break;
        case 'HALF_DAY':
        case 'HOLIDAY':
          break;
        default:
          unmarked++;
          break;
      }
    }

    String loc(int n) => MoneyFormatter.localizeDigits('$n', bangla: isBn);

    const quickStatuses = [
      (
        status: 'PRESENT',
        en: 'Present',
        bn: 'উপস্থিত',
        color: BrandColors.dashboardGreen,
      ),
      (
        status: 'ABSENT',
        en: 'Absent',
        bn: 'অনুপস্থিত',
        color: Color(0xFFDC2626),
      ),
      (status: 'LATE', en: 'Late', bn: 'দেরি', color: Color(0xFFD97706)),
      (status: 'ON_LEAVE', en: 'Leave', bn: 'ছুটি', color: Color(0xFF0284C7)),
      (
        status: 'HALF_DAY',
        en: 'Half Day',
        bn: 'অর্ধদিবস',
        color: Color(0xFF7C3AED),
      ),
    ];

    return Column(
      key: const Key('staff_daily_list_section'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Live Summary Bar
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              _SummaryChip(
                label: '${isBn ? 'উপস্থিত' : 'Present'}: ${loc(present)}',
                color: BrandColors.dashboardGreen,
              ),
              _SummaryChip(
                label: '${isBn ? 'অনুপস্থিত' : 'Absent'}: ${loc(absent)}',
                color: const Color(0xFFDC2626),
              ),
              _SummaryChip(
                label: '${isBn ? 'দেরি' : 'Late'}: ${loc(late)}',
                color: const Color(0xFFD97706),
              ),
              _SummaryChip(
                label: '${isBn ? 'ছুটি' : 'Leave'}: ${loc(onLeave)}',
                color: const Color(0xFF0284C7),
              ),
              _SummaryChip(
                label: '${isBn ? 'বাকি' : 'Unmarked'}: ${loc(unmarked)}',
                color: BrandColors.textMuted,
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        if (_loadingRoster)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(24),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: BrandColors.surfaceWhite,
              border: Border.all(color: BrandColors.borderLight),
            ),
            child: const CircularProgressIndicator(
              color: BrandColors.dashboardGreen,
            ),
          )
        else if (members.isEmpty)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(20),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: BrandColors.surfaceWhite,
              border: Border.all(color: BrandColors.borderLight),
            ),
            child: Text(
              isBn
                  ? 'মিলে যাওয়া কোনো অ্যাকাউন্ট পাওয়া যায়নি।'
                  : 'No matching staff accounts found.',
              style: const TextStyle(
                fontSize: 13,
                color: BrandColors.textMuted,
              ),
            ),
          )
        else
          ...members.map((member) {
            final isSaving = _savingStaffKeys.contains(member.staffKey);
            final displayName =
                isBn && member.nameBn != null && member.nameBn!.trim().isNotEmpty
                ? member.nameBn!
                : member.name;
            return Container(
              key: Key('staff_list_card_${member.staffKey}'),
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: BrandColors.surfaceWhite,
                border: Border.all(color: BrandColors.borderLight),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              displayName,
                              style: const TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w700,
                                color: BrandColors.darkInk,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              member.monthPct != null
                                  ? '${member.designation} · ${isBn ? 'মাসিক' : 'Month'}: ${MoneyFormatter.localizeDigits('${member.monthPct!.round()}%', bangla: isBn)}'
                                  : member.designation,
                              style: const TextStyle(
                                fontSize: 11.5,
                                color: BrandColors.textMuted,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (isSaving)
                        const SizedBox(
                          width: 14,
                          height: 14,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: BrandColors.dashboardGreen,
                          ),
                        )
                      else
                        InkWell(
                          onTap: () {
                            setState(() {
                              _selectedStaffKey = member.staffKey;
                              _month = _listDate.substring(0, 7);
                              _staffViewMode = _StaffViewMode.calendar;
                            });
                            _loadStaffCalendar(forceRefresh: true);
                          },
                          child: Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 2,
                            ),
                            child: Text(
                              isBn ? 'ক্যালেন্ডার ›' : 'Calendar ›',
                              style: const TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: BrandColors.dashboardGreen,
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: quickStatuses.map((opt) {
                      final active = member.todayStatus == opt.status;
                      return InkWell(
                        key: Key('staff_mark_${member.staffKey}_${opt.status}'),
                        onTap: (isSaving || _bulkMarkingStaff)
                            ? null
                            : () => _quickMarkStaff(member, opt.status, isBn),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 7,
                          ),
                          decoration: BoxDecoration(
                            color: active
                                ? opt.color
                                : BrandColors.surfaceWhite,
                            border: Border.all(
                              color: active
                                  ? opt.color
                                  : BrandColors.borderLight,
                            ),
                          ),
                          child: Text(
                            isBn ? opt.bn : opt.en,
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: active
                                  ? Colors.white
                                  : BrandColors.darkInk,
                            ),
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                ],
              ),
            );
          }),
      ],
    );
  }

  Widget _buildStudentTab(bool isBn) {
    final q = _studentSearch.trim().toLowerCase();
    final filtered = _students.where((s) {
      if (q.isEmpty) return true;
      return '${s.nameEn} ${s.nameBn ?? ''} ${s.code ?? ''} ${s.classLabel} ${s.roll ?? ''}'
          .toLowerCase()
          .contains(q);
    }).toList();
    final activeVal = filtered.any((s) => s.id == _selectedStudentId)
        ? _selectedStudentId
        : (filtered.isNotEmpty ? filtered.first.id : '');

    return Column(
      key: const Key('att_cal_student_section'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            children: [
              TextField(
                controller: _studentSearchCtrl,
                decoration: InputDecoration(
                  isDense: true,
                  hintText: isBn
                      ? 'শিক্ষার্থীর নাম, আইডি, রোল বা শ্রেণি...'
                      : 'Search student by name, ID, roll, or class...',
                  prefixIcon: const Icon(Icons.search, size: 18),
                  border: const OutlineInputBorder(
                    borderRadius: BorderRadius.zero,
                  ),
                ),
                onChanged: (v) => setState(() => _studentSearch = v),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: activeVal.isNotEmpty ? activeVal : null,
                      isDense: true,
                      isExpanded: true,
                      decoration: InputDecoration(
                        isDense: true,
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 10,
                        ),
                        border: const OutlineInputBorder(
                          borderRadius: BorderRadius.zero,
                        ),
                        hintText: isBn
                            ? 'কোনো শিক্ষার্থী পাওয়া যায়নি'
                            : 'No matching students',
                      ),
                      items: filtered
                          .map(
                            (s) => DropdownMenuItem(
                              value: s.id,
                              child: Text(
                                '${s.nameEn}${s.classLabel.isNotEmpty ? ' · ${s.classLabel}' : ''}${s.roll != null ? ' · #${s.roll}' : ''}',
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          )
                          .toList(),
                      onChanged: (v) {
                        if (v != null) {
                          setState(() => _selectedStudentId = v);
                          _loadStudentCalendar(forceRefresh: false);
                        }
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  _SquareBtn(
                    label: isBn ? 'রিফ্রেশ' : 'Refresh',
                    onTap: _selectedStudentId.isNotEmpty
                        ? () => _loadStudentCalendar(forceRefresh: true)
                        : null,
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _PeopleDeskCalendarCard(
          payload: _studentCalendar,
          month: _month,
          isBn: isBn,
          isLoading: _loadingStudentCal,
          editable: _studentCalendar != null,
          allowSwap: false,
          onChangeMonth: (next) {
            setState(() => _month = next);
            _loadStudentCalendar(forceRefresh: false);
          },
          onTapDay: _studentCalendar != null
              ? (dateIso) => _openMarkDayModal(
                  isStaff: false,
                  cal: _studentCalendar!,
                  dateIso: dateIso,
                  isBn: isBn,
                )
              : null,
          onGrantLeave: _studentCalendar != null
              ? () => _openGrantLeaveModal(
                  isStaff: false,
                  cal: _studentCalendar!,
                  isBn: isBn,
                )
              : null,
          onSwapDay: null,
        ),
      ],
    );
  }

  Widget _buildOperationsTab(bool isBn) {
    final students = _opsOverview?['students'] is Map<String, dynamic>
        ? _opsOverview!['students'] as Map<String, dynamic>
        : const <String, dynamic>{};
    final staff = _opsOverview?['staff'] is Map<String, dynamic>
        ? _opsOverview!['staff'] as Map<String, dynamic>
        : const <String, dynamic>{};

    return Container(
      key: const Key('att_cal_operations_section'),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            isBn
                ? 'দৈনিক রোল কল, আইডি কার্ড ও QR স্ক্যান'
                : 'Daily Roll Call, ID Card & QR Operations',
            style: const TextStyle(
              fontSize: 14,
              fontWeight: FontWeight.w800,
              color: BrandColors.darkInk,
            ),
          ),
          const SizedBox(height: 10),
          if (_loadingOps)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 16),
              child: Center(
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: BrandColors.dashboardGreen,
                ),
              ),
            )
          else
            Row(
              children: [
                Expanded(
                  child: _StatTile(
                    label: isBn ? 'আজকের শিক্ষার্থী উপস্থিতি' : "Today's Students",
                    value: '${students['attendancePercentage'] ?? 0}%',
                    accent: BrandColors.dashboardGreen,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _StatTile(
                    label: isBn ? 'আজকের স্টাফ উপস্থিতি' : "Today's Staff",
                    value: '${staff['attendancePercentage'] ?? 0}%',
                    accent: const Color(0xFF075985),
                  ),
                ),
              ],
            ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _SquareBtn(
                label: isBn ? 'দৈনিক রোল কল খুলুন' : 'Open Daily Roll Call',
                primary: true,
                onTap: () => context.go('/attendance'),
              ),
              _SquareBtn(
                label: isBn ? 'QR / আইডি স্ক্যানার' : 'Open QR / ID Scanner',
                borderColor: BrandColors.dashboardGreen,
                textColor: BrandColors.dashboardGreen,
                onTap: () => context.go('/qr-scan'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildSelfTab(bool isBn) {
    return Column(
      key: const Key('att_cal_self_section'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _PeopleDeskCalendarCard(
          payload: _selfCalendar,
          month: _month,
          isBn: isBn,
          isLoading: _loadingSelfCal,
          editable: false,
          allowSwap: false,
          onChangeMonth: (next) {
            setState(() => _month = next);
            _loadSelfCalendar(forceRefresh: false);
          },
          onTapDay: null,
          onGrantLeave: null,
          onSwapDay: null,
        ),
      ],
    );
  }

  Widget _buildSetupTab(bool isBn) {
    if (_loadingSetup && _sectionShifts.isEmpty && _holidays.isEmpty) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 28),
        child: Center(
          child: CircularProgressIndicator(
            strokeWidth: 2,
            color: BrandColors.dashboardGreen,
          ),
        ),
      );
    }

    return Column(
      key: const Key('att_cal_setup_section'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // 1. Common Student Weekly Off Days
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn
                    ? '১. শিক্ষার্থীদের সাপ্তাহিক ছুটি (সকল শ্রেণি)'
                    : '1. Student Weekly Off Days (All Classes)',
                style: const TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: _allWeekdays.map((d) {
                  final active = _studentOffDays.contains(d.key);
                  return InkWell(
                    key: Key('offday_${d.key}'),
                    onTap: () {
                      setState(() {
                        if (active) {
                          _studentOffDays = _studentOffDays
                              .where((x) => x != d.key)
                              .toList();
                        } else {
                          _studentOffDays = [..._studentOffDays, d.key];
                        }
                      });
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 7,
                      ),
                      decoration: BoxDecoration(
                        color: active
                            ? BrandColors.dashboardGreenTint
                            : BrandColors.surfaceWhite,
                        border: Border.all(
                          color: active
                              ? BrandColors.dashboardGreen
                              : BrandColors.borderButton,
                        ),
                      ),
                      child: Text(
                        isBn ? d.bn : d.en,
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: active
                              ? BrandColors.dashboardGreen
                              : BrandColors.darkInk,
                        ),
                      ),
                    ),
                  );
                }).toList(),
              ),
              const SizedBox(height: 10),
              _SquareBtn(
                key: const Key('save_student_offdays_btn'),
                label: _savingSetup
                    ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                    : (isBn ? 'সাপ্তাহিক ছুটি সংরক্ষণ' : 'Save Weekly Off Days'),
                primary: true,
                onTap: _savingSetup ? null : () => _saveStudentOffDays(isBn),
              ),
            ],
          ),
        ),

        const SizedBox(height: 12),

        // 2. Class & Section Shifts
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn
                    ? '২. শ্রেণি ও সেকশন শিফট সময় (${_sectionShifts.length})'
                    : '2. Class & Section Shifts (${_sectionShifts.length})',
                style: const TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              const SizedBox(height: 8),
              if (_sectionShifts.isEmpty)
                Text(
                  isBn ? 'কোনো সেকশন পাওয়া যায়নি।' : 'No section shifts found.',
                  style: const TextStyle(
                    fontSize: 12,
                    color: BrandColors.textMuted,
                  ),
                )
              else
                ..._sectionShifts.take(12).map((s) {
                  return Container(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    decoration: const BoxDecoration(
                      border: Border(
                        bottom: BorderSide(color: BrandColors.borderLight),
                      ),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${s['levelName'] ?? ''} — ${s['sectionName'] ?? ''}',
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              Text(
                                '${s['shiftName'] ?? ''} · ${s['startTime'] ?? ''}–${s['endTime'] ?? ''}',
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
                  );
                }),
            ],
          ),
        ),

        const SizedBox(height: 12),

        // 3. Staff Shift Schedules
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: BrandColors.surfaceWhite,
            border: Border.all(color: BrandColors.borderLight),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isBn
                    ? '৩. স্টাফ শিফট ও ছুটি (${_staffSchedules.length})'
                    : '3. Staff Shifts & Offdays (${_staffSchedules.length})',
                style: const TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w800,
                  color: BrandColors.darkInk,
                ),
              ),
              const SizedBox(height: 8),
              if (_staffSchedules.isEmpty)
                Text(
                  isBn ? 'কোনো স্টাফ শিডিউল নেই।' : 'No staff schedules found.',
                  style: const TextStyle(
                    fontSize: 12,
                    color: BrandColors.textMuted,
                  ),
                )
              else
                ..._staffSchedules.take(12).map((st) {
                  return Container(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    decoration: const BoxDecoration(
                      border: Border(
                        bottom: BorderSide(color: BrandColors.borderLight),
                      ),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${st['name'] ?? ''} (${st['role'] ?? ''})',
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              Text(
                                '${st['shiftName'] ?? ''} · ${st['startTime'] ?? ''}–${st['endTime'] ?? ''}',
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
                  );
                }),
            ],
          ),
        ),

        const SizedBox(height: 12),

        // 4. Institutional Holidays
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
                    isBn
                        ? '৪. প্রাতিষ্ঠানিক ছুটি (${_holidays.length})'
                        : '4. Institutional Holidays (${_holidays.length})',
                    style: const TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w800,
                      color: BrandColors.darkInk,
                    ),
                  ),
                  _SquareBtn(
                    key: const Key('add_holiday_btn'),
                    label: isBn ? '+ ছুটি যোগ' : '+ Add Holiday',
                    primary: true,
                    onTap: () => _openAddHolidayModal(isBn),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              if (_holidays.isEmpty)
                Text(
                  isBn ? 'কোনো ছুটির দিন যুক্ত নেই।' : 'No holidays configured.',
                  style: const TextStyle(
                    fontSize: 12,
                    color: BrandColors.textMuted,
                  ),
                )
              else
                ..._holidays.map((h) {
                  final id = '${h['id'] ?? ''}';
                  final start = '${h['startDate'] ?? ''}'.split('T').first;
                  final end = '${h['endDate'] ?? ''}'.split('T').first;
                  return Container(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    decoration: const BoxDecoration(
                      border: Border(
                        bottom: BorderSide(color: BrandColors.borderLight),
                      ),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${h['name'] ?? ''}',
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              Text(
                                start == end ? start : '$start → $end',
                                style: const TextStyle(
                                  fontFamily: 'monospace',
                                  fontSize: 11,
                                  color: BrandColors.textMuted,
                                ),
                              ),
                            ],
                          ),
                        ),
                        _SquareBtn(
                          label: isBn ? 'মুছুন' : 'Delete',
                          borderColor: const Color(0xFFFECDD3),
                          textColor: const Color(0xFFBE123C),
                          onTap: () => _deleteHoliday(id),
                        ),
                      ],
                    ),
                  );
                }),
            ],
          ),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// 4-Corner PeopleDesk Monthly Attendance Calendar Widget
// ---------------------------------------------------------------------------

class _PeopleDeskCalendarCard extends StatelessWidget {
  const _PeopleDeskCalendarCard({
    required this.payload,
    required this.month,
    required this.isBn,
    required this.isLoading,
    required this.editable,
    required this.allowSwap,
    required this.onChangeMonth,
    required this.onTapDay,
    required this.onGrantLeave,
    required this.onSwapDay,
  });

  final _CalendarPayload? payload;
  final String month;
  final bool isBn;
  final bool isLoading;
  final bool editable;
  final bool allowSwap;
  final ValueChanged<String> onChangeMonth;
  final ValueChanged<String>? onTapDay;
  final VoidCallback? onGrantLeave;
  final VoidCallback? onSwapDay;

  String _d(num n) {
    final s = n is int || n == n.roundToDouble()
        ? '${n.round()}'
        : n.toStringAsFixed(1);
    return isBn ? MoneyFormatter.toBanglaDigits(s) : s;
  }

  @override
  Widget build(BuildContext context) {
    final parts = month.split('-');
    final year = int.tryParse(parts[0]) ?? DateTime.now().year;
    final mon = int.tryParse(parts.length > 1 ? parts[1] : '1') ?? 1;
    final firstDay = DateTime(year, mon, 1);
    final daysInMonth = DateTime(year, mon + 1, 0).day;
    final startOffset = firstDay.weekday % 7; // Sun=0..Sat=6

    final recordByDate = <String, _CalRecord>{
      for (final r in payload?.records ?? const <_CalRecord>[]) r.date: r,
    };
    final offSet = (payload?.weeklyOffDays ?? const <String>[]).toSet();
    final sum = payload?.summary ?? const _CalSummary();

    return Container(
      key: const Key('peopledesk_calendar_card'),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: BrandColors.surfaceWhite,
        border: Border.all(color: BrandColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Title & Month Nav
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      payload != null
                          ? (isBn ? payload!.titleBn : payload!.titleEn)
                          : (isBn ? 'উপস্থিতি ক্যালেন্ডার' : 'Attendance Calendar'),
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                        color: BrandColors.darkInk,
                      ),
                    ),
                    if (payload != null && payload!.subtitle.isNotEmpty)
                      Text(
                        payload!.subtitle,
                        style: const TextStyle(
                          fontSize: 11,
                          color: BrandColors.textMuted,
                        ),
                      ),
                  ],
                ),
              ),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _SquareBtn(
                    key: const Key('cal_prev_month'),
                    label: '‹',
                    onTap: () => onChangeMonth(_shiftMonth(month, -1)),
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    child: Text(
                      isBn ? MoneyFormatter.toBanglaDigits(month) : month,
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontSize: 12,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  _SquareBtn(
                    key: const Key('cal_next_month'),
                    label: '›',
                    onTap: () => onChangeMonth(_shiftMonth(month, 1)),
                  ),
                ],
              ),
            ],
          ),

          if (editable) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                if (onGrantLeave != null)
                  _SquareBtn(
                    key: const Key('cal_grant_leave_btn'),
                    label: isBn ? '+ ছুটি প্রদান' : '+ Grant Leave',
                    primary: true,
                    onTap: onGrantLeave,
                  ),
                if (allowSwap && onSwapDay != null)
                  _SquareBtn(
                    key: const Key('cal_swap_day_btn'),
                    label: isBn ? 'অফডে সোয়াপ' : 'Swap Offday',
                    borderColor: BrandColors.dashboardGreen,
                    textColor: BrandColors.dashboardGreen,
                    onTap: onSwapDay,
                  ),
              ],
            ),
          ],

          const SizedBox(height: 12),

          // Summary KPI strip (4-corner)
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              _MiniKpi(
                label: isBn ? 'হার' : 'Rate',
                value: '${_d(sum.attendancePercentage)}%',
                color: BrandColors.dashboardGreen,
              ),
              _MiniKpi(
                label: isBn ? 'উপস্থিত' : 'Present',
                value: _d(sum.presentDays),
                color: BrandColors.dashboardGreen,
              ),
              _MiniKpi(
                label: isBn ? 'বিলম্ব' : 'Late',
                value: _d(sum.lateDays),
                color: const Color(0xFFD97706),
              ),
              _MiniKpi(
                label: isBn ? 'ছুটি' : 'Leave',
                value: _d(sum.onLeaveDays),
                color: const Color(0xFF4F46E5),
              ),
              _MiniKpi(
                label: isBn ? 'অনুপস্থিত' : 'Absent',
                value: _d(sum.absentDays),
                color: const Color(0xFFBE123C),
              ),
              _MiniKpi(
                label: isBn ? 'অর্ধদিবস' : 'Half',
                value: _d(sum.halfDayDays),
                color: const Color(0xFF0284C7),
              ),
            ],
          ),

          const SizedBox(height: 12),

          if (isLoading)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 28),
              child: Center(
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: BrandColors.dashboardGreen,
                ),
              ),
            )
          else ...[
            // Weekday headers
            Row(
              children: _allWeekdays
                  .map(
                    (w) => Expanded(
                      child: Container(
                        padding: const EdgeInsets.symmetric(vertical: 6),
                        decoration: BoxDecoration(
                          color: BrandColors.surfaceBand,
                          border: Border.all(color: BrandColors.borderLight),
                        ),
                        child: Text(
                          isBn ? w.bn : w.en,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w800,
                            color: BrandColors.textMuted,
                          ),
                        ),
                      ),
                    ),
                  )
                  .toList(),
            ),
            // Calendar Day Grid (4-corner)
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 7,
                childAspectRatio: 1.05,
              ),
              itemCount: startOffset + daysInMonth,
              itemBuilder: (ctx, idx) {
                if (idx < startOffset) {
                  return Container(
                    decoration: BoxDecoration(
                      color: const Color(0xFFFAFAFA),
                      border: Border.all(color: BrandColors.borderLight),
                    ),
                  );
                }
                final day = idx - startOffset + 1;
                final dateIso =
                    '$year-${mon.toString().padLeft(2, '0')}-${day.toString().padLeft(2, '0')}';
                final rec = recordByDate[dateIso];
                final weekdayKey = _allWeekdays[idx % 7].key;
                final isOff = offSet.contains(weekdayKey);

                Color cellBg = BrandColors.surfaceWhite;
                Color codeColor = BrandColors.textSubtle;
                String code = isOff ? 'OFF' : '';

                switch (rec?.status) {
                  case 'PRESENT':
                    cellBg = BrandColors.dashboardGreenTint;
                    codeColor = BrandColors.dashboardGreen;
                    code = 'P';
                  case 'LATE':
                    cellBg = const Color(0xFFFFFBEB);
                    codeColor = const Color(0xFFB45309);
                    code = 'L';
                  case 'ABSENT':
                    cellBg = const Color(0xFFFFF1F2);
                    codeColor = const Color(0xFFBE123C);
                    code = 'A';
                  case 'LEAVE':
                  case 'ON_LEAVE':
                    cellBg = const Color(0xFFEEF2FF);
                    codeColor = const Color(0xFF4338CA);
                    code = 'LV';
                  case 'HALF_DAY':
                    cellBg = const Color(0xFFF0F9FF);
                    codeColor = const Color(0xFF0369A1);
                    code = 'H';
                  case 'HOLIDAY':
                    cellBg = BrandColors.surfaceBand;
                    codeColor = BrandColors.textMuted;
                    code = 'HOL';
                }

                return InkWell(
                  key: Key('cal_day_$dateIso'),
                  onTap: editable && onTapDay != null
                      ? () => onTapDay!(dateIso)
                      : null,
                  child: Container(
                    padding: const EdgeInsets.all(3),
                    decoration: BoxDecoration(
                      color: cellBg,
                      border: Border.all(color: BrandColors.borderLight),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          _d(day),
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: BrandColors.darkInk,
                          ),
                        ),
                        if (code.isNotEmpty)
                          Text(
                            code,
                            style: TextStyle(
                              fontSize: 9,
                              fontWeight: FontWeight.w800,
                              color: codeColor,
                            ),
                          ),
                      ],
                    ),
                  ),
                );
              },
            ),
            if (editable) ...[
              const SizedBox(height: 8),
              Text(
                isBn
                    ? 'যেকোনো তারিখে ট্যাপ করে ম্যানুয়াল উপস্থিতি আপডেট করুন।'
                    : 'Tap any date to mark or edit manual attendance.',
                style: const TextStyle(
                  fontSize: 11,
                  color: BrandColors.textSubtle,
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Modals (self-contained StatefulWidgets disposing controllers cleanly)
// ---------------------------------------------------------------------------

class _MarkDayDialog extends StatefulWidget {
  const _MarkDayDialog({
    required this.isStaff,
    required this.dateIso,
    required this.initialStatus,
    required this.initialRemarks,
    required this.staffUserId,
    required this.staffTeacherId,
    required this.studentId,
    required this.isBn,
    required this.api,
  });

  final bool isStaff;
  final String dateIso;
  final String initialStatus;
  final String initialRemarks;
  final String? staffUserId;
  final String? staffTeacherId;
  final String? studentId;
  final bool isBn;
  final ApiClient api;

  @override
  State<_MarkDayDialog> createState() => _MarkDayDialogState();
}

class _MarkDayDialogState extends State<_MarkDayDialog> {
  late String _status;
  late final TextEditingController _remarksCtrl;
  bool _saving = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    const valid = {
      'PRESENT',
      'LATE',
      'ABSENT',
      'LEAVE',
      'HALF_DAY',
      'HOLIDAY',
    };
    final normalized = widget.initialStatus == 'ON_LEAVE'
        ? 'LEAVE'
        : widget.initialStatus;
    _status = valid.contains(normalized) ? normalized : 'PRESENT';
    _remarksCtrl = TextEditingController(text: widget.initialRemarks);
  }

  @override
  void dispose() {
    _remarksCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      if (widget.isStaff) {
        await widget.api.postJson(
          '/attendance/staff',
          data: {
            if (widget.staffUserId != null) 'userId': widget.staffUserId,
            if (widget.staffTeacherId != null)
              'teacherId': widget.staffTeacherId,
            'date': widget.dateIso,
            'status': _status == 'LEAVE' ? 'ON_LEAVE' : _status,
            if (_remarksCtrl.text.trim().isNotEmpty)
              'remarks': _remarksCtrl.text.trim(),
          },
        );
      } else {
        await widget.api.postJson(
          '/attendance/students/day',
          data: {
            'studentId': widget.studentId,
            'date': widget.dateIso,
            'status': _status,
            if (_remarksCtrl.text.trim().isNotEmpty)
              'remarks': _remarksCtrl.text.trim(),
          },
        );
      }
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = widget.isBn;
    return Dialog(
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              isBn
                  ? 'ম্যানুয়াল উপস্থিতি (${widget.dateIso})'
                  : 'Manual Attendance (${widget.dateIso})',
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
            ),
            if (_err != null) ...[
              const SizedBox(height: 8),
              Text(
                _err!,
                style: const TextStyle(fontSize: 12, color: Color(0xFFBE123C)),
              ),
            ],
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: _status,
              isDense: true,
              isExpanded: true,
              decoration: InputDecoration(
                labelText: isBn ? 'স্ট্যাটাস' : 'Status',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
              items: [
                DropdownMenuItem(value: 'PRESENT', child: Text(isBn ? 'উপস্থিত' : 'Present')),
                DropdownMenuItem(value: 'LATE', child: Text(isBn ? 'বিলম্ব' : 'Late')),
                DropdownMenuItem(value: 'ABSENT', child: Text(isBn ? 'অনুপস্থিত' : 'Absent')),
                DropdownMenuItem(value: 'LEAVE', child: Text(isBn ? 'ছুটি' : 'On Leave')),
                DropdownMenuItem(value: 'HALF_DAY', child: Text(isBn ? 'অর্ধদিবস' : 'Half Day')),
                DropdownMenuItem(value: 'HOLIDAY', child: Text(isBn ? 'হলিডে' : 'Holiday')),
              ],
              onChanged: (v) {
                if (v != null) setState(() => _status = v);
              },
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _remarksCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'মন্তব্য (ঐচ্ছিক)' : 'Remarks (Optional)',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 14),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                _SquareBtn(
                  label: isBn ? 'বাতিল' : 'Cancel',
                  onTap: _saving ? null : () => Navigator.of(context).pop(false),
                ),
                const SizedBox(width: 8),
                _SquareBtn(
                  key: const Key('save_day_att_btn'),
                  label: _saving
                      ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                      : (isBn ? 'সংরক্ষণ করুন' : 'Save'),
                  primary: true,
                  onTap: _saving ? null : _submit,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _GrantLeaveDialog extends StatefulWidget {
  const _GrantLeaveDialog({
    required this.isStaff,
    required this.staffUserId,
    required this.staffTeacherId,
    required this.studentId,
    required this.isBn,
    required this.api,
  });

  final bool isStaff;
  final String? staffUserId;
  final String? staffTeacherId;
  final String? studentId;
  final bool isBn;
  final ApiClient api;

  @override
  State<_GrantLeaveDialog> createState() => _GrantLeaveDialogState();
}

class _GrantLeaveDialogState extends State<_GrantLeaveDialog> {
  late final TextEditingController _startCtrl;
  late final TextEditingController _endCtrl;
  final TextEditingController _reasonCtrl = TextEditingController();
  String _status = 'ON_LEAVE';
  bool _saving = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    final today = _dhakaDateIso();
    _startCtrl = TextEditingController(text: today);
    _endCtrl = TextEditingController(text: today);
  }

  @override
  void dispose() {
    _startCtrl.dispose();
    _endCtrl.dispose();
    _reasonCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      if (widget.isStaff) {
        await widget.api.postJson(
          '/attendance/staff/leave-grant',
          data: {
            if (widget.staffUserId != null) 'userId': widget.staffUserId,
            if (widget.staffTeacherId != null)
              'teacherId': widget.staffTeacherId,
            'startDate': _startCtrl.text.trim(),
            'endDate': _endCtrl.text.trim(),
            'status': _status,
            if (_reasonCtrl.text.trim().isNotEmpty)
              'reason': _reasonCtrl.text.trim(),
          },
        );
      } else {
        await widget.api.postJson(
          '/attendance/students/leave-grant',
          data: {
            'studentId': widget.studentId,
            'startDate': _startCtrl.text.trim(),
            'endDate': _endCtrl.text.trim(),
            'status': _status == 'HOLIDAY' ? 'HOLIDAY' : 'LEAVE',
            if (_reasonCtrl.text.trim().isNotEmpty)
              'reason': _reasonCtrl.text.trim(),
          },
        );
      }
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = widget.isBn;
    return Dialog(
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              isBn ? 'ছুটি / অফডে প্রদান' : 'Grant Leave / Offday',
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
            ),
            if (_err != null) ...[
              const SizedBox(height: 8),
              Text(
                _err!,
                style: const TextStyle(fontSize: 12, color: Color(0xFFBE123C)),
              ),
            ],
            const SizedBox(height: 10),
            TextField(
              controller: _startCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'শুরুর তারিখ (YYYY-MM-DD)' : 'Start Date',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _endCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'শেষ তারিখ (YYYY-MM-DD)' : 'End Date',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              initialValue: _status,
              isDense: true,
              isExpanded: true,
              decoration: InputDecoration(
                labelText: isBn ? 'ধরন' : 'Type',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
              items: [
                DropdownMenuItem(value: 'ON_LEAVE', child: Text(isBn ? 'ছুটি' : 'Leave')),
                DropdownMenuItem(value: 'HOLIDAY', child: Text(isBn ? 'অফডে/হলিডে' : 'Holiday / Offday')),
              ],
              onChanged: (v) {
                if (v != null) setState(() => _status = v);
              },
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _reasonCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'কারণ (ঐচ্ছিক)' : 'Reason (Optional)',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 14),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                _SquareBtn(
                  label: isBn ? 'বাতিল' : 'Cancel',
                  onTap: _saving ? null : () => Navigator.of(context).pop(false),
                ),
                const SizedBox(width: 8),
                _SquareBtn(
                  key: const Key('confirm_grant_leave_btn'),
                  label: _saving
                      ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                      : (isBn ? 'ছুটি প্রদান' : 'Grant Leave'),
                  primary: true,
                  onTap: _saving ? null : _submit,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _SwapDayDialog extends StatefulWidget {
  const _SwapDayDialog({
    required this.staffUserId,
    required this.staffTeacherId,
    required this.isBn,
    required this.api,
  });

  final String? staffUserId;
  final String? staffTeacherId;
  final bool isBn;
  final ApiClient api;

  @override
  State<_SwapDayDialog> createState() => _SwapDayDialogState();
}

class _SwapDayDialogState extends State<_SwapDayDialog> {
  late final TextEditingController _sourceCtrl;
  late final TextEditingController _targetCtrl;
  final TextEditingController _reasonCtrl = TextEditingController();
  bool _saving = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    final today = _dhakaDateIso();
    _sourceCtrl = TextEditingController(text: today);
    _targetCtrl = TextEditingController(text: today);
  }

  @override
  void dispose() {
    _sourceCtrl.dispose();
    _targetCtrl.dispose();
    _reasonCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await widget.api.postJson(
        '/attendance/staff/swap-day',
        data: {
          if (widget.staffUserId != null) 'userId': widget.staffUserId,
          if (widget.staffTeacherId != null) 'teacherId': widget.staffTeacherId,
          'sourceDate': _sourceCtrl.text.trim(),
          'targetDate': _targetCtrl.text.trim(),
          'sourceNewStatus': 'PRESENT',
          'targetNewStatus': 'HOLIDAY',
          if (_reasonCtrl.text.trim().isNotEmpty)
            'reason': _reasonCtrl.text.trim(),
        },
      );
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = widget.isBn;
    return Dialog(
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              isBn ? 'অফডে সোয়াপ করুন' : 'Swap Working Day & Offday',
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
            ),
            if (_err != null) ...[
              const SizedBox(height: 8),
              Text(
                _err!,
                style: const TextStyle(fontSize: 12, color: Color(0xFFBE123C)),
              ),
            ],
            const SizedBox(height: 10),
            TextField(
              controller: _sourceCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'সোর্স তারিখ (উপস্থিত)' : 'Source Date (Present)',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _targetCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'টার্গেট তারিখ (অফডে)' : 'Target Date (Offday)',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _reasonCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'কারণ (ঐচ্ছিক)' : 'Reason (Optional)',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 14),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                _SquareBtn(
                  label: isBn ? 'বাতিল' : 'Cancel',
                  onTap: _saving ? null : () => Navigator.of(context).pop(false),
                ),
                const SizedBox(width: 8),
                _SquareBtn(
                  label: _saving
                      ? (isBn ? 'সোয়াপ হচ্ছে...' : 'Swapping...')
                      : (isBn ? 'সোয়াপ করুন' : 'Swap Days'),
                  primary: true,
                  onTap: _saving ? null : _submit,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _AddHolidayDialog extends StatefulWidget {
  const _AddHolidayDialog({required this.isBn, required this.api});

  final bool isBn;
  final ApiClient api;

  @override
  State<_AddHolidayDialog> createState() => _AddHolidayDialogState();
}

class _AddHolidayDialogState extends State<_AddHolidayDialog> {
  final TextEditingController _nameCtrl = TextEditingController();
  late final TextEditingController _startCtrl;
  late final TextEditingController _endCtrl;
  bool _saving = false;
  String? _err;

  @override
  void initState() {
    super.initState();
    final today = _dhakaDateIso();
    _startCtrl = TextEditingController(text: today);
    _endCtrl = TextEditingController(text: today);
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _startCtrl.dispose();
    _endCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_nameCtrl.text.trim().isEmpty) return;
    setState(() {
      _saving = true;
      _err = null;
    });
    try {
      await widget.api.postJson(
        '/attendance/holidays',
        data: {
          'name': _nameCtrl.text.trim(),
          'startDate': _startCtrl.text.trim(),
          'endDate': _endCtrl.text.trim(),
          'isRecurring': false,
        },
      );
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _err = e.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isBn = widget.isBn;
    return Dialog(
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              isBn ? 'নতুন ছুটির দিন যোগ করুন' : 'Add Institutional Holiday',
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
            ),
            if (_err != null) ...[
              const SizedBox(height: 8),
              Text(
                _err!,
                style: const TextStyle(fontSize: 12, color: Color(0xFFBE123C)),
              ),
            ],
            const SizedBox(height: 10),
            TextField(
              controller: _nameCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'ছুটির নাম *' : 'Holiday Name *',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _startCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'শুরুর তারিখ' : 'Start Date (YYYY-MM-DD)',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _endCtrl,
              decoration: InputDecoration(
                isDense: true,
                labelText: isBn ? 'শেষ তারিখ' : 'End Date (YYYY-MM-DD)',
                border: const OutlineInputBorder(
                  borderRadius: BorderRadius.zero,
                ),
              ),
            ),
            const SizedBox(height: 14),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                _SquareBtn(
                  label: isBn ? 'বাতিল' : 'Cancel',
                  onTap: _saving ? null : () => Navigator.of(context).pop(false),
                ),
                const SizedBox(width: 8),
                _SquareBtn(
                  label: _saving
                      ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...')
                      : (isBn ? 'যুক্ত করুন' : 'Add Holiday'),
                  primary: true,
                  onTap: _saving ? null : _submit,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 4-Corner Shared Helpers
// ---------------------------------------------------------------------------

class _SquareBtn extends StatelessWidget {
  const _SquareBtn({
    super.key,
    required this.label,
    required this.onTap,
    this.primary = false,
    this.borderColor,
    this.textColor,
  });

  final String label;
  final VoidCallback? onTap;
  final bool primary;
  final Color? borderColor;
  final Color? textColor;

  @override
  Widget build(BuildContext context) {
    final disabled = onTap == null;
    final bg = primary
        ? (disabled ? const Color(0xFF94A3B8) : BrandColors.dashboardGreen)
        : BrandColors.surfaceWhite;
    final fg = primary
        ? Colors.white
        : (disabled
              ? BrandColors.textSubtle
              : (textColor ?? BrandColors.darkInk));
    final bd = primary
        ? bg
        : (disabled
              ? BrandColors.borderLight
              : (borderColor ?? BrandColors.borderButton));

    return InkWell(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
        decoration: BoxDecoration(
          color: bg,
          border: Border.all(color: bd),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w700,
            color: fg,
          ),
        ),
      ),
    );
  }
}

class _MiniKpi extends StatelessWidget {
  const _MiniKpi({
    required this.label,
    required this.value,
    required this.color,
  });

  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
      decoration: BoxDecoration(
        color: BrandColors.surfaceBand,
        border: Border(
          left: BorderSide(color: color, width: 3),
          top: const BorderSide(color: BrandColors.borderLight),
          right: const BorderSide(color: BrandColors.borderLight),
          bottom: const BorderSide(color: BrandColors.borderLight),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(
              fontSize: 9.5,
              fontWeight: FontWeight.w700,
              color: BrandColors.textMuted,
            ),
          ),
          Text(
            value,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w800,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}

class _StatTile extends StatelessWidget {
  const _StatTile({
    required this.label,
    required this.value,
    required this.accent,
  });

  final String label;
  final String value;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: BrandColors.surfaceBand,
        border: Border(
          left: BorderSide(color: accent, width: 3),
          top: const BorderSide(color: BrandColors.borderLight),
          right: const BorderSide(color: BrandColors.borderLight),
          bottom: const BorderSide(color: BrandColors.borderLight),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(fontSize: 11, color: BrandColors.textMuted),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w800,
              color: accent,
            ),
          ),
        ],
      ),
    );
  }
}

class _SummaryChip extends StatelessWidget {
  const _SummaryChip({required this.label, required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.08),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: color,
        ),
      ),
    );
  }
}

class _AlertBox extends StatelessWidget {
  const _AlertBox({
    required this.message,
    required this.isError,
    required this.onDismiss,
  });

  final String message;
  final bool isError;
  final VoidCallback onDismiss;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
      decoration: BoxDecoration(
        color: isError
            ? const Color(0xFFFFF1F2)
            : BrandColors.dashboardGreenTint,
        border: Border.all(
          color: isError ? const Color(0xFFFECDD3) : const Color(0xFFA7F3D0),
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              message,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: isError
                    ? const Color(0xFFBE123C)
                    : BrandColors.dashboardGreen,
              ),
            ),
          ),
          IconButton(
            visualDensity: VisualDensity.compact,
            onPressed: onDismiss,
            icon: const Icon(Icons.close, size: 16),
          ),
        ],
      ),
    );
  }
}
