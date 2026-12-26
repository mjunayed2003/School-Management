import 'dart:math' as math;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_client.dart';
import '../../core/realtime/socket_service.dart';
import '../../core/utils/dhaka_time.dart';
import '../auth/auth_state.dart';

class DashboardAssignedSection {
  const DashboardAssignedSection({
    required this.id,
    required this.name,
    required this.levelId,
    required this.levelName,
    required this.levelNameBn,
    this.classTeacherName,
  });

  final String id;
  final String name;
  final String levelId;
  final String levelName;
  final String levelNameBn;
  final String? classTeacherName;
}

class DashboardNoticeItem {
  const DashboardNoticeItem({
    required this.id,
    required this.title,
    this.titleBn,
    this.publishedAt,
    this.createdAt,
  });

  final String id;
  final String title;
  final String? titleBn;
  final String? publishedAt;
  final String? createdAt;

  String displayTitle({required bool bangla}) {
    if (bangla && titleBn != null && titleBn!.trim().isNotEmpty) {
      return titleBn!;
    }
    return title;
  }

  String? get effectiveDate => publishedAt ?? createdAt;
}

class DashboardKpis {
  const DashboardKpis({
    this.totalStudents = 0,
    this.totalStaff = 0,
    this.activeAdmissions = 0,
    this.totalExams = 0,
    this.branchesCount = 1,
    this.assignedClassesCount = 0,
    this.assignedSectionsCount = 0,
    this.assignedSections = const [],
    this.activeYearName,
    this.recentNotices = const [],
    this.loaded = false,
  });

  final int totalStudents;
  final int totalStaff;
  final int activeAdmissions;
  final int totalExams;
  final int branchesCount;
  final int assignedClassesCount;
  final int assignedSectionsCount;
  final List<DashboardAssignedSection> assignedSections;
  final String? activeYearName;
  final List<DashboardNoticeItem> recentNotices;
  final bool loaded;
}

class AttendanceGroupOverview {
  const AttendanceGroupOverview({
    this.totalMarked = 0,
    this.eligibleCount = 0,
    this.presentCount = 0,
    this.absentCount = 0,
    this.lateCount = 0,
    this.leaveCount = 0,
    this.halfDayCount = 0,
    this.holidayCount = 0,
    this.attendancePercentage = 0,
    this.presentPercentage = 0,
    this.absentPercentage = 0,
    this.latePercentage = 0,
    this.leavePercentage = 0,
    this.halfDayPercentage = 0,
  });

  final int totalMarked;
  final int eligibleCount;
  final int presentCount;
  final int absentCount;
  final int lateCount;
  final int leaveCount;
  final int halfDayCount;
  final int holidayCount;
  final double attendancePercentage;
  final double presentPercentage;
  final double absentPercentage;
  final double latePercentage;
  final double leavePercentage;
  final double halfDayPercentage;

  static int _asInt(dynamic v) => v is num ? v.toInt() : int.tryParse('$v') ?? 0;
  static double _asDouble(dynamic v) =>
      v is num ? v.toDouble() : double.tryParse('$v') ?? 0;

  factory AttendanceGroupOverview.fromJson(Map<String, dynamic> json) {
    return AttendanceGroupOverview(
      totalMarked: _asInt(json['totalMarked']),
      eligibleCount: _asInt(json['eligibleCount']),
      presentCount: _asInt(json['presentCount']),
      absentCount: _asInt(json['absentCount']),
      lateCount: _asInt(json['lateCount']),
      leaveCount: _asInt(json['leaveCount']),
      halfDayCount: _asInt(json['halfDayCount']),
      holidayCount: _asInt(json['holidayCount']),
      attendancePercentage: _asDouble(json['attendancePercentage']),
      presentPercentage: _asDouble(json['presentPercentage']),
      absentPercentage: _asDouble(json['absentPercentage']),
      latePercentage: _asDouble(json['latePercentage']),
      leavePercentage: _asDouble(json['leavePercentage']),
      halfDayPercentage: _asDouble(json['halfDayPercentage']),
    );
  }
}

class InstitutionAttendanceOverview {
  const InstitutionAttendanceOverview({
    required this.scope,
    required this.date,
    required this.month,
    this.teachers = const AttendanceGroupOverview(),
    this.students = const AttendanceGroupOverview(),
  });

  final String scope;
  final String date;
  final String month;
  final AttendanceGroupOverview teachers;
  final AttendanceGroupOverview students;

  factory InstitutionAttendanceOverview.fromJson(
    Map<String, dynamic> json, {
    required String fallbackScope,
    required String fallbackDate,
    required String fallbackMonth,
  }) {
    Map<String, dynamic> asMap(dynamic v) {
      if (v is Map<String, dynamic>) return v;
      if (v is Map) return v.map((k, val) => MapEntry(k.toString(), val));
      return const {};
    }

    return InstitutionAttendanceOverview(
      scope: (json['scope'] ?? fallbackScope).toString(),
      date: (json['date'] ?? fallbackDate).toString(),
      month: (json['month'] ?? fallbackMonth).toString(),
      teachers: AttendanceGroupOverview.fromJson(asMap(json['teachers'])),
      students: AttendanceGroupOverview.fromJson(asMap(json['students'])),
    );
  }
}

class MyStaffAttendanceSummary {
  const MyStaffAttendanceSummary({
    this.presentDays = 0,
    this.lateDays = 0,
    this.onLeaveDays = 0,
    this.absentDays = 0,
    this.halfDayDays = 0,
    this.totalMarkedDays = 0,
    this.attendancePercentage = 0,
    this.shiftStart,
    this.shiftEnd,
    this.weeklyOffDays = const ['FRIDAY', 'SATURDAY'],
  });

  final int presentDays;
  final int lateDays;
  final int onLeaveDays;
  final int absentDays;
  final int halfDayDays;
  final int totalMarkedDays;
  final double attendancePercentage;
  final String? shiftStart;
  final String? shiftEnd;
  final List<String> weeklyOffDays;

  factory MyStaffAttendanceSummary.fromJson(Map<String, dynamic> json) {
    final summary = json['summary'] is Map
        ? (json['summary'] as Map).map((k, v) => MapEntry(k.toString(), v))
        : const <String, dynamic>{};
    final shift = json['shift'] is Map
        ? (json['shift'] as Map).map((k, v) => MapEntry(k.toString(), v))
        : const <String, dynamic>{};
    final rawOff = json['weeklyOffDays'];
    final offDays = rawOff is List
        ? rawOff.map((e) => e.toString()).toList()
        : const ['FRIDAY', 'SATURDAY'];

    int asInt(dynamic v) => v is num ? v.toInt() : int.tryParse('$v') ?? 0;
    double asDouble(dynamic v) =>
        v is num ? v.toDouble() : double.tryParse('$v') ?? 0;

    return MyStaffAttendanceSummary(
      presentDays: asInt(summary['presentDays']),
      lateDays: asInt(summary['lateDays']),
      onLeaveDays: asInt(summary['onLeaveDays']),
      absentDays: asInt(summary['absentDays']),
      halfDayDays: asInt(summary['halfDayDays']),
      totalMarkedDays: asInt(summary['totalMarkedDays']),
      attendancePercentage: asDouble(summary['attendancePercentage']),
      shiftStart: shift['startTime']?.toString(),
      shiftEnd: shift['endTime']?.toString(),
      weeklyOffDays: offDays,
    );
  }
}

class DashboardViewState {
  const DashboardViewState({
    this.kpis = const DashboardKpis(),
    this.attendanceScope = 'month',
    required this.attendanceDate,
    required this.attendanceMonth,
    this.attendanceOverview,
    this.myStaffAttendance,
    this.isRefreshing = false,
    this.isLoadingAttendance = false,
    this.loadedScopeKey,
  });

  final DashboardKpis kpis;
  final String attendanceScope; // 'today' | 'month'
  final String attendanceDate; // YYYY-MM-DD (Asia/Dhaka)
  final String attendanceMonth; // YYYY-MM (Asia/Dhaka)
  final InstitutionAttendanceOverview? attendanceOverview;
  final MyStaffAttendanceSummary? myStaffAttendance;
  final bool isRefreshing;
  final bool isLoadingAttendance;
  final String? loadedScopeKey;

  DashboardViewState copyWith({
    DashboardKpis? kpis,
    String? attendanceScope,
    String? attendanceDate,
    String? attendanceMonth,
    InstitutionAttendanceOverview? attendanceOverview,
    MyStaffAttendanceSummary? myStaffAttendance,
    bool? isRefreshing,
    bool? isLoadingAttendance,
    String? loadedScopeKey,
  }) {
    return DashboardViewState(
      kpis: kpis ?? this.kpis,
      attendanceScope: attendanceScope ?? this.attendanceScope,
      attendanceDate: attendanceDate ?? this.attendanceDate,
      attendanceMonth: attendanceMonth ?? this.attendanceMonth,
      attendanceOverview: attendanceOverview ?? this.attendanceOverview,
      myStaffAttendance: myStaffAttendance ?? this.myStaffAttendance,
      isRefreshing: isRefreshing ?? this.isRefreshing,
      isLoadingAttendance: isLoadingAttendance ?? this.isLoadingAttendance,
      loadedScopeKey: loadedScopeKey ?? this.loadedScopeKey,
    );
  }
}

/// Riverpod-managed Dashboard state mirroring `DashboardClientShell` +
/// `DashboardAttendanceSummary`. Keeps loaded metrics in memory across tab
/// switches so navigating back to `/home` fires ZERO duplicate API calls until
/// new data arrives (mutation/realtime) or the user explicitly taps Refresh.
class DashboardNotifier extends StateNotifier<DashboardViewState> {
  DashboardNotifier(this._ref)
    : super(
        DashboardViewState(
          attendanceDate: DhakaTime.todayIsoDate(),
          attendanceMonth: DhakaTime.todayIsoDate().substring(0, 7),
        ),
      );

  final Ref _ref;
  bool _inFlightMetrics = false;

  Future<void> ensureLoaded({bool forceRefresh = false}) async {
    final auth = _ref.read(authProvider);
    final user = auth.user;
    if (!auth.isAuthenticated || user == null) return;

    final scopeKey = user.cacheScopeKey;
    if (!forceRefresh &&
        state.kpis.loaded &&
        state.loadedScopeKey == scopeKey) {
      return;
    }

    final loadedViaOverview = await _loadAggregatedOverview(
      user,
      scopeKey,
      forceRefresh: forceRefresh,
    );
    if (loadedViaOverview) {
      // Non-principal/non-teacher staff (e.g., Accountant/Librarian) still need personal shift summary.
      final needsPersonalAttendance =
          user.isTeacherOrStaff &&
          !user.isPrincipalOrAdmin &&
          !user.isTeacherOnly;
      if (needsPersonalAttendance) {
        await _loadAttendanceOverview(user, forceRefresh: forceRefresh);
      }
      return;
    }

    // Backwards-compatible fallback when talking to an older backend without /reporting/dashboard-overview
    await Future.wait([
      _loadMetrics(user, scopeKey, forceRefresh: forceRefresh),
      if (user.isTeacherOrStaff)
        _loadAttendanceOverview(user, forceRefresh: forceRefresh),
    ]);
  }

  Future<void> setAttendanceScope(String scope) async {
    if (scope != 'today' && scope != 'month') return;
    if (state.attendanceScope == scope) return;
    state = state.copyWith(attendanceScope: scope);
    final user = _ref.read(authProvider).user;
    if (user != null && user.isTeacherOrStaff) {
      await _loadAttendanceOverview(user, forceRefresh: false);
    }
  }

  Future<void> setAttendanceDate(String isoDate) async {
    if (state.attendanceDate == isoDate) return;
    state = state.copyWith(attendanceDate: isoDate, attendanceScope: 'today');
    final user = _ref.read(authProvider).user;
    if (user != null && user.isTeacherOrStaff) {
      await _loadAttendanceOverview(user, forceRefresh: false);
    }
  }

  Future<void> setAttendanceMonth(String isoMonth) async {
    if (state.attendanceMonth == isoMonth) return;
    state = state.copyWith(attendanceMonth: isoMonth, attendanceScope: 'month');
    final user = _ref.read(authProvider).user;
    if (user != null && user.isTeacherOrStaff) {
      await _loadAttendanceOverview(user, forceRefresh: false);
    }
  }

  void reset() {
    state = DashboardViewState(
      attendanceDate: DhakaTime.todayIsoDate(),
      attendanceMonth: DhakaTime.todayIsoDate().substring(0, 7),
    );
  }

  int _extractCount(Map<String, dynamic> res) {
    final total = res['total'] ?? res['count'];
    if (total is num) return total.toInt();
    final meta = res['meta'];
    if (meta is Map && meta['total'] is num) {
      return (meta['total'] as num).toInt();
    }
    for (final k in const [
      'data',
      'items',
      'students',
      'teachers',
      'staff',
      'cycles',
      'exams',
      'branches',
      'sections',
      'notices',
    ]) {
      final v = res[k];
      if (v is List) return v.length;
    }
    return 0;
  }

  List<Map<String, dynamic>> _extractList(Map<String, dynamic> res) {
    for (final k in const [
      'data',
      'items',
      'sections',
      'notices',
      'years',
      'branches',
      'cycles',
      'exams',
    ]) {
      final v = res[k];
      if (v is List) {
        return v
            .whereType<Map>()
            .map((m) => m.map((key, val) => MapEntry(key.toString(), val)))
            .toList();
      }
    }
    return const [];
  }

  Future<bool> _loadAggregatedOverview(
    AuthUser user,
    String scopeKey, {
    required bool forceRefresh,
  }) async {
    if (_inFlightMetrics) return true;
    _inFlightMetrics = true;
    final needsOverviewAttendance =
        user.isPrincipalOrAdmin || user.isTeacherOnly;
    if (mounted) {
      state = state.copyWith(
        isRefreshing: true,
        isLoadingAttendance: needsOverviewAttendance
            ? true
            : state.isLoadingAttendance,
      );
    }

    final api = _ref.read(apiClientProvider);
    final isStaff = user.isTeacherOrStaff;
    final scope = state.attendanceScope;
    final query = scope == 'today'
        ? {'scope': 'today', 'date': state.attendanceDate}
        : {'scope': 'month', 'month': state.attendanceMonth};

    try {
      final res = await api.getJson(
        '/reporting/dashboard-overview',
        queryParameters: query,
        forceRefresh: forceRefresh,
      );

      // Must contain the aggregated overview schema; otherwise fall back cleanly.
      final kpisRaw = res['kpis'];
      if (kpisRaw is! Map) {
        return false;
      }

      int asInt(dynamic v, [int fallback = 0]) =>
          v is num ? v.toInt() : int.tryParse('$v') ?? fallback;

      // Hydrate live notification feed
      final feedMap = res['notificationsFeed'];
      if (feedMap is Map && feedMap['items'] is List) {
        _ref
            .read(realtimeProvider.notifier)
            .hydrateFeed(
              (feedMap['items'] as List)
                  .whereType<Map>()
                  .map(
                    (m) => LiveNotification.fromJson(
                      m.map((k, v) => MapEntry(k.toString(), v)),
                    ),
                  )
                  .toList(),
            );
      }

      // Hydrate recent notices
      final noticesRaw = res['recentNotices'] is List
          ? (res['recentNotices'] as List)
                .whereType<Map>()
                .map((m) => m.map((k, v) => MapEntry(k.toString(), v)))
                .toList()
          : const <Map<String, dynamic>>[];

      final recentNotices = noticesRaw.take(5).map((n) {
        return DashboardNoticeItem(
          id: (n['id'] ?? '').toString(),
          title: (n['title'] ?? n['titleBn'] ?? 'Notice').toString(),
          titleBn: n['titleBn']?.toString(),
          publishedAt: n['publishedAt']?.toString(),
          createdAt: n['createdAt']?.toString(),
        );
      }).toList();

      if (!isStaff) {
        if (mounted) {
          state = state.copyWith(
            kpis: DashboardKpis(
              recentNotices: recentNotices,
              loaded: true,
            ),
            loadedScopeKey: scopeKey,
          );
        }
        return true;
      }

      // Hydrate branches if auth state doesn't have them yet
      final branchesRaw = res['branches'] is List
          ? (res['branches'] as List)
                .whereType<Map>()
                .map((m) => m.map((k, v) => MapEntry(k.toString(), v)))
                .toList()
          : const <Map<String, dynamic>>[];

      if (branchesRaw.isNotEmpty && user.branches.isEmpty) {
        final parsed = branchesRaw
            .map(BranchSummary.fromJson)
            .where((b) => b.id.isNotEmpty)
            .toList();
        if (parsed.isNotEmpty) {
          _ref.read(authProvider.notifier).updateBranches(parsed);
        }
      }

      // Hydrate sections
      final rawSections = res['sections'] is List
          ? (res['sections'] as List)
                .whereType<Map>()
                .map((m) => m.map((k, v) => MapEntry(k.toString(), v)))
                .toList()
          : const <Map<String, dynamic>>[];

      final assignedSections = rawSections.map((s) {
        final level = s['level'] is Map
            ? (s['level'] as Map).map((k, v) => MapEntry(k.toString(), v))
            : const <String, dynamic>{};
        final ct = s['classTeacher'] is Map
            ? (s['classTeacher'] as Map).map(
                (k, v) => MapEntry(k.toString(), v),
              )
            : const <String, dynamic>{};
        final levelName =
            (level['name'] ?? level['nameBn'] ?? s['levelName'] ?? s['gradeName'] ?? 'Class')
                .toString();
        final levelNameBn =
            (level['nameBn'] ?? level['name'] ?? s['levelNameBn'] ?? levelName)
                .toString();
        final ctName =
            (ct['nameBn'] ?? ct['nameEn'] ?? ct['fullName'])?.toString();

        return DashboardAssignedSection(
          id: (s['id'] ?? '').toString(),
          name: (s['name'] ?? s['title'] ?? 'Section').toString(),
          levelId: (s['levelId'] ?? level['id'] ?? s['id'] ?? '').toString(),
          levelName: levelName,
          levelNameBn: levelNameBn,
          classTeacherName: ctName,
        );
      }).toList();

      final uniqueLevelIds = assignedSections
          .map((s) => s.levelId)
          .where((id) => id.isNotEmpty)
          .toSet();

      InstitutionAttendanceOverview? parsedAttendance;
      final attRaw = res['attendanceOverview'];
      if (attRaw is Map) {
        parsedAttendance = InstitutionAttendanceOverview.fromJson(
          attRaw.map((k, v) => MapEntry(k.toString(), v)),
          fallbackScope: scope,
          fallbackDate: state.attendanceDate,
          fallbackMonth: state.attendanceMonth,
        );
      }

      final branchesCount = branchesRaw.isNotEmpty
          ? branchesRaw.length
          : math.max(
              asInt(kpisRaw['branchesCount'], 1),
              user.branches.isNotEmpty ? user.branches.length : 1,
            );

      if (mounted) {
        state = state.copyWith(
          kpis: DashboardKpis(
            totalStudents: asInt(kpisRaw['totalStudents']),
            totalStaff: asInt(kpisRaw['totalStaff']),
            activeAdmissions: asInt(kpisRaw['activeAdmissions']),
            totalExams: asInt(kpisRaw['totalExams']),
            branchesCount: branchesCount,
            assignedClassesCount: uniqueLevelIds.length,
            assignedSectionsCount: assignedSections.length,
            assignedSections: assignedSections,
            activeYearName: kpisRaw['activeYearName']?.toString(),
            recentNotices: recentNotices,
            loaded: true,
          ),
          attendanceOverview: parsedAttendance ?? state.attendanceOverview,
          loadedScopeKey: scopeKey,
        );
      }
      return true;
    } catch (_) {
      return false;
    } finally {
      _inFlightMetrics = false;
      if (mounted) {
        state = state.copyWith(
          isRefreshing: false,
          isLoadingAttendance: needsOverviewAttendance
              ? false
              : state.isLoadingAttendance,
        );
      }
    }
  }

  Future<void> _loadMetrics(
    AuthUser user,
    String scopeKey, {
    required bool forceRefresh,
  }) async {
    if (_inFlightMetrics) return;
    _inFlightMetrics = true;
    if (mounted) {
      state = state.copyWith(isRefreshing: true);
    }

    final api = _ref.read(apiClientProvider);
    final isStaff = user.isTeacherOrStaff;
    final isTeacherOnly = user.isTeacherOnly;

    Future<Map<String, dynamic>> safeGet(
      String path, {
      Map<String, dynamic>? query,
    }) async {
      try {
        return await api.getJson(
          path,
          queryParameters: query,
          forceRefresh: forceRefresh,
        );
      } catch (_) {
        return const {};
      }
    }

    try {
      // Mirrors `dashboard-client-shell.tsx`: skip admin-only endpoints for teachers (zero 403s)
      final futures = <Future<Map<String, dynamic>>>[
        safeGet('/notifications/realtime/feed'),
        safeGet('/notices'),
        if (isStaff) safeGet('/students', query: {'limit': 1}),
        if (isStaff && !isTeacherOnly)
          safeGet('/teachers', query: {'limit': 1})
        else
          Future.value(const {}),
        if (isStaff && !isTeacherOnly)
          safeGet('/hr/staff')
        else
          Future.value(const {}),
        if (isStaff && !isTeacherOnly)
          safeGet('/admissions/cycles')
        else
          Future.value(const {}),
        if (isStaff) safeGet('/exams') else Future.value(const {}),
        if (isStaff)
          safeGet('/academic-structure/years')
        else
          Future.value(const {}),
        if (isStaff && !isTeacherOnly)
          safeGet('/branches')
        else
          Future.value(const {}),
        if (isStaff)
          safeGet('/academic-structure/sections')
        else
          Future.value(const {}),
      ];

      final results = await Future.wait<Map<String, dynamic>>(futures);

      // Hydrate live notification feed
      final rawFeed = results[0]['items'];
      if (rawFeed is List) {
        _ref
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

      final noticesRaw = _extractList(results[1]);
      final recentNotices = noticesRaw.take(5).map((n) {
        return DashboardNoticeItem(
          id: (n['id'] ?? '').toString(),
          title: (n['title'] ?? n['titleBn'] ?? 'Notice').toString(),
          titleBn: n['titleBn']?.toString(),
          publishedAt: n['publishedAt']?.toString(),
          createdAt: n['createdAt']?.toString(),
        );
      }).toList();

      if (!isStaff) {
        if (mounted) {
          state = state.copyWith(
            kpis: DashboardKpis(
              recentNotices: recentNotices,
              loaded: true,
            ),
            loadedScopeKey: scopeKey,
          );
        }
        return;
      }

      final totalStudents = _extractCount(results[2]);
      final teachersCount = _extractCount(results[3]);
      final hrCount = _extractCount(results[4]);
      final totalStaff = math.max(teachersCount, hrCount);

      final cyclesList = _extractList(results[5]);
      final openCycles = cyclesList.where((c) {
        final st = (c['status'] ?? '').toString().toUpperCase();
        return st == 'OPEN' || st == 'ACTIVE';
      }).length;
      final activeAdmissions = openCycles > 0 ? openCycles : cyclesList.length;

      final examsList = _extractList(results[6]);
      final yearsList = _extractList(results[7]);
      String? activeYearName;
      for (final y in yearsList) {
        final st = (y['status'] ?? '').toString().toUpperCase();
        if (y['isCurrent'] == true || y['isActive'] == true || st == 'ACTIVE') {
          activeYearName = (y['name'] ?? y['label'] ?? y['year'])?.toString();
          break;
        }
      }
      activeYearName ??= yearsList.isNotEmpty
          ? (yearsList.first['name'] ?? yearsList.first['year'])?.toString()
          : null;

      final branchesRaw = _extractList(results[8]);
      if (branchesRaw.isNotEmpty && user.branches.isEmpty) {
        final parsed = branchesRaw
            .map(BranchSummary.fromJson)
            .where((b) => b.id.isNotEmpty)
            .toList();
        if (parsed.isNotEmpty) {
          _ref.read(authProvider.notifier).updateBranches(parsed);
        }
      }
      final branchesCount = branchesRaw.isNotEmpty
          ? branchesRaw.length
          : (user.branches.isNotEmpty ? user.branches.length : 1);

      final rawSections = _extractList(results[9]);
      final assignedSections = rawSections.map((s) {
        final level = s['level'] is Map
            ? (s['level'] as Map).map((k, v) => MapEntry(k.toString(), v))
            : const <String, dynamic>{};
        final ct = s['classTeacher'] is Map
            ? (s['classTeacher'] as Map).map(
                (k, v) => MapEntry(k.toString(), v),
              )
            : const <String, dynamic>{};
        final levelName =
            (level['name'] ?? level['nameBn'] ?? s['levelName'] ?? s['gradeName'] ?? 'Class')
                .toString();
        final levelNameBn =
            (level['nameBn'] ?? level['name'] ?? s['levelNameBn'] ?? levelName)
                .toString();
        final ctName =
            (ct['nameBn'] ?? ct['nameEn'] ?? ct['fullName'])?.toString();

        return DashboardAssignedSection(
          id: (s['id'] ?? '').toString(),
          name: (s['name'] ?? s['title'] ?? 'Section').toString(),
          levelId: (s['levelId'] ?? level['id'] ?? s['id'] ?? '').toString(),
          levelName: levelName,
          levelNameBn: levelNameBn,
          classTeacherName: ctName,
        );
      }).toList();

      final uniqueLevelIds = assignedSections
          .map((s) => s.levelId)
          .where((id) => id.isNotEmpty)
          .toSet();

      if (mounted) {
        state = state.copyWith(
          kpis: DashboardKpis(
            totalStudents: totalStudents,
            totalStaff: totalStaff,
            activeAdmissions: activeAdmissions,
            totalExams: examsList.length,
            branchesCount: branchesCount,
            assignedClassesCount: uniqueLevelIds.length,
            assignedSectionsCount: assignedSections.length,
            assignedSections: assignedSections,
            activeYearName: activeYearName,
            recentNotices: recentNotices,
            loaded: true,
          ),
          loadedScopeKey: scopeKey,
        );
      }
    } finally {
      _inFlightMetrics = false;
      if (mounted) {
        state = state.copyWith(isRefreshing: false);
      }
    }
  }

  Future<void> _loadAttendanceOverview(
    AuthUser user, {
    required bool forceRefresh,
  }) async {
    if (mounted) {
      state = state.copyWith(isLoadingAttendance: true);
    }

    final api = _ref.read(apiClientProvider);
    final isPrincipalOrTeacher = user.isPrincipalOrAdmin || user.isTeacherOnly;

    try {
      if (isPrincipalOrTeacher) {
        final scope = state.attendanceScope;
        final query = scope == 'today'
            ? {'scope': 'today', 'date': state.attendanceDate}
            : {'scope': 'month', 'month': state.attendanceMonth};
        final res = await api.getJson(
          '/attendance/reports/overview',
          queryParameters: query,
          forceRefresh: forceRefresh,
        );
        if (mounted) {
          state = state.copyWith(
            attendanceOverview: InstitutionAttendanceOverview.fromJson(
              res,
              fallbackScope: scope,
              fallbackDate: state.attendanceDate,
              fallbackMonth: state.attendanceMonth,
            ),
          );
        }
      } else {
        final res = await api.getJson(
          '/attendance/staff/me',
          queryParameters: {'month': state.attendanceMonth},
          forceRefresh: forceRefresh,
        );
        if (mounted) {
          state = state.copyWith(
            myStaffAttendance: MyStaffAttendanceSummary.fromJson(res),
          );
        }
      }
    } catch (_) {
      // Keep graceful zero fallback on network/permission error
    } finally {
      if (mounted) {
        state = state.copyWith(isLoadingAttendance: false);
      }
    }
  }
}

final dashboardProvider =
    StateNotifierProvider<DashboardNotifier, DashboardViewState>((ref) {
      final notifier = DashboardNotifier(ref);
      // Automatically clear in-memory dashboard snapshot on logout or user/branch change
      ref.listen<AuthState>(authProvider, (prev, next) {
        if (!next.isAuthenticated ||
            prev?.user?.cacheScopeKey != next.user?.cacheScopeKey) {
          notifier.reset();
        }
      });
      return notifier;
    });
