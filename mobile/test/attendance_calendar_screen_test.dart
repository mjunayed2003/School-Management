import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:smart_campus_mobile/core/l10n/app_strings.dart';
import 'package:smart_campus_mobile/core/network/api_client.dart';
import 'package:smart_campus_mobile/core/realtime/socket_service.dart';
import 'package:smart_campus_mobile/core/storage/secure_token_storage.dart';
import 'package:smart_campus_mobile/core/theme/brand_theme.dart';
import 'package:smart_campus_mobile/features/attendance/attendance_calendar_screen.dart';
import 'package:smart_campus_mobile/features/auth/auth_state.dart';

class _StubAdapter implements HttpClientAdapter {
  _StubAdapter(this.handler);

  final Future<ResponseBody> Function(RequestOptions options) handler;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) => handler(options);

  @override
  void close({bool force = false}) {}
}

ResponseBody _jsonOk(Object body) {
  return ResponseBody.fromString(
    jsonEncode(body),
    200,
    headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    },
  );
}

class _StubAuthNotifier extends AuthNotifier {
  _StubAuthNotifier(
    AuthUser user,
    ApiClient api,
    SecureTokenStorage storage,
    RealtimeNotifier realtime,
  ) : super(api, storage, realtime, const Stream<void>.empty()) {
    state = AuthState(status: AuthStatus.authenticated, user: user);
    api.setCacheScope(user.cacheScopeKey);
  }

  @override
  Future<void> restoreSession() async {}
}

class _FixedLocaleNotifier extends LocaleNotifier {
  _FixedLocaleNotifier(super.storage) {
    state = AppLanguage.en;
  }
}

void main() {
  group('AttendanceCalendarScreen — Web /dashboard/attendance-calendar Parity & RBAC', () {
    testWidgets(
      'Principal views Teachers calendar, grants leave, switches to Students, My Calendar, and saves Setup offdays',
      (tester) async {
        final calls = <String>[];
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async {
          calls.add('${options.method} ${options.path}');
          switch (options.path) {
            case '/attendance/staff/roster':
              return _jsonOk({
                'staff': [
                  {
                    'staffKey': 't-1',
                    'userId': 'u-t1',
                    'teacherId': 't-1',
                    'name': 'Md. Karim',
                    'nameBn': 'মো. করিম',
                    'role': 'TEACHER',
                    'designation': 'Senior Teacher',
                  },
                ],
              });
            case '/attendance/staff/calendar':
              return _jsonOk({
                'staff': {
                  'userId': 'u-t1',
                  'teacherId': 't-1',
                  'name': 'Md. Karim',
                  'role': 'TEACHER',
                  'designation': 'Senior Teacher',
                },
                'weeklyOffDays': ['FRIDAY', 'SATURDAY'],
                'holidays': [],
                'summary': {
                  'presentDays': 18,
                  'lateDays': 1,
                  'onLeaveDays': 1,
                  'absentDays': 0,
                  'halfDayDays': 0,
                  'holidayDays': 2,
                  'totalMarkedDays': 20,
                  'attendancePercentage': 95,
                },
                'records': [
                  {'date': '2026-12-10', 'status': 'PRESENT'},
                ],
              });
            case '/attendance/staff/leave-grant':
              return _jsonOk({'daysGranted': 1});
            case '/students':
              return _jsonOk({
                'data': [
                  {
                    'id': 'st-1',
                    'nameEn': 'Nusrat Jahan',
                    'currentRollNumber': '5',
                  },
                ],
              });
            case '/attendance/students/calendar':
              return _jsonOk({
                'student': {
                  'id': 'st-1',
                  'name': 'Nusrat Jahan',
                  'nameBn': 'নুসরাত জাহান',
                  'rollNumber': '5',
                },
                'weeklyOffDays': ['FRIDAY'],
                'holidays': [],
                'summary': {
                  'presentDays': 20,
                  'attendancePercentage': 100,
                },
                'records': [],
              });
            case '/attendance/staff/me':
              return _jsonOk({
                'staff': {
                  'name': 'Principal User',
                  'designation': 'Principal',
                  'role': 'PRINCIPAL',
                },
                'weeklyOffDays': ['FRIDAY'],
                'holidays': [],
                'summary': {
                  'presentDays': 22,
                  'attendancePercentage': 98,
                },
                'records': [],
              });
            case '/attendance/settings':
              return _jsonOk({'weeklyOffDays': ['FRIDAY']});
            case '/attendance/sections/schedules':
              return _jsonOk({'sections': []});
            case '/attendance/staff/schedules':
              return _jsonOk({'schedules': []});
            case '/attendance/holidays':
              return _jsonOk([]);
            default:
              return _jsonOk({});
          }
        });

        final api = ApiClient(dio);
        final storage = MemorySecureTokenStorage();
        final realtime = RealtimeNotifier();

        const principal = AuthUser(
          id: 'u-p',
          tenantId: 't-1',
          email: 'principal@demo.edu',
          fullName: 'Principal User',
          role: 'PRINCIPAL',
        );

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              secureTokenStorageProvider.overrideWithValue(storage),
              apiClientProvider.overrideWithValue(api),
              realtimeProvider.overrideWith((_) => realtime),
              localeProvider.overrideWith((_) => _FixedLocaleNotifier(storage)),
              authProvider.overrideWith(
                (_) => _StubAuthNotifier(principal, api, storage, realtime),
              ),
            ],
            child: MaterialApp(
              theme: BrandTheme.build(),
              home: const Scaffold(body: AttendanceCalendarScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('att_cal_subnav')), findsOneWidget);
        expect(find.byKey(const Key('att_cal_hub_header')), findsOneWidget);
        expect(find.text('95%'), findsOneWidget);

        // Grant leave via modal
        final grantBtn = find.byKey(const Key('cal_grant_leave_btn'));
        final scrollable = find.byType(Scrollable).first;
        await tester.scrollUntilVisible(grantBtn, 200, scrollable: scrollable);
        await tester.ensureVisible(grantBtn);
        await tester.pumpAndSettle();
        await tester.tap(grantBtn);
        await tester.pumpAndSettle();
        await tester.tap(find.byKey(const Key('confirm_grant_leave_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('POST /attendance/staff/leave-grant'));

        // Switch to Students tab
        final studentTab = find.byKey(const Key('hub_tab_student'));
        await tester.scrollUntilVisible(
          studentTab,
          -300,
          scrollable: scrollable,
        );
        await tester.ensureVisible(studentTab);
        await tester.pumpAndSettle();
        await tester.tap(studentTab);
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('att_cal_student_section')), findsOneWidget);
        expect(calls, contains('GET /attendance/students/calendar'));

        // Switch to My Calendar tab
        await tester.tap(find.byKey(const Key('hub_tab_self')));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('att_cal_self_section')), findsOneWidget);
        expect(calls, contains('GET /attendance/staff/me'));

        // Switch to Setup tab & save student offdays
        await tester.tap(find.byKey(const Key('hub_tab_setup')));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('att_cal_setup_section')), findsOneWidget);
        final saveOffBtn = find.byKey(const Key('save_student_offdays_btn'));
        await tester.scrollUntilVisible(saveOffBtn, 200, scrollable: scrollable);
        await tester.ensureVisible(saveOffBtn);
        await tester.pumpAndSettle();
        await tester.tap(saveOffBtn);
        await tester.pumpAndSettle();
        expect(calls, contains('PATCH /attendance/settings'));
      },
    );

    testWidgets(
      'NEGATIVE RBAC: Teacher cannot see admin staff tabs or Shifts/Holidays Setup tab',
      (tester) async {
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async => _jsonOk({}));

        final api = ApiClient(dio);
        final storage = MemorySecureTokenStorage();
        final realtime = RealtimeNotifier();

        const teacher = AuthUser(
          id: 'u-t',
          tenantId: 't-1',
          email: 'teacher@demo.edu',
          fullName: 'Teacher User',
          role: 'TEACHER',
        );

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              secureTokenStorageProvider.overrideWithValue(storage),
              apiClientProvider.overrideWithValue(api),
              realtimeProvider.overrideWith((_) => realtime),
              localeProvider.overrideWith((_) => _FixedLocaleNotifier(storage)),
              authProvider.overrideWith(
                (_) => _StubAuthNotifier(teacher, api, storage, realtime),
              ),
            ],
            child: MaterialApp(
              theme: BrandTheme.build(),
              home: const Scaffold(body: AttendanceCalendarScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Teacher sees Student, Operations, and Self tabs
        expect(find.byKey(const Key('hub_tab_student')), findsOneWidget);
        expect(find.byKey(const Key('hub_tab_operations')), findsOneWidget);
        expect(find.byKey(const Key('hub_tab_self')), findsOneWidget);

        // Teacher MUST NOT see Principal-only tabs
        expect(find.byKey(const Key('hub_tab_teacher')), findsNothing);
        expect(find.byKey(const Key('hub_tab_accountant')), findsNothing);
        expect(find.byKey(const Key('hub_tab_librarian')), findsNothing);
        expect(find.byKey(const Key('hub_tab_setup')), findsNothing);
        expect(find.byKey(const Key('staff_view_list_btn')), findsNothing);
      },
    );

    testWidgets(
      'Principal switches to Daily List, updates Present/Late/Absent on tap, and uses Mark All Present',
      (tester) async {
        final posted = <Map<String, dynamic>>[];
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async {
          if (options.method == 'POST') {
            posted.add({
              'path': options.path,
              'data': options.data,
            });
            return _jsonOk({'ok': true});
          }
          if (options.path == '/attendance/staff/roster') {
            return _jsonOk({
              'staff': [
                {
                  'staffKey': 't-1',
                  'userId': '11111111-1111-4111-8111-111111111111',
                  'teacherId': '22222222-2222-4222-8222-222222222222',
                  'name': 'Md. Karim',
                  'nameBn': 'মো. করিম',
                  'role': 'TEACHER',
                  'designation': 'Senior Teacher',
                  'record': {'status': 'PRESENT', 'markMethod': 'BIOMETRIC'},
                  'monthSummary': {'attendancePercentage': 95},
                },
                {
                  'staffKey': 't-2',
                  'userId': '33333333-3333-4333-8333-333333333333',
                  'teacherId': '44444444-4444-4444-8444-444444444444',
                  'name': 'Mrs. Salma',
                  'nameBn': 'মিসেস সালমা',
                  'role': 'TEACHER',
                  'designation': 'Assistant Teacher',
                  'record': null,
                  'monthSummary': {'attendancePercentage': 90},
                },
              ],
            });
          }
          if (options.path == '/attendance/staff/calendar') {
            return _jsonOk({
              'staff': {
                'userId': '11111111-1111-4111-8111-111111111111',
                'teacherId': '22222222-2222-4222-8222-222222222222',
                'name': 'Md. Karim',
                'role': 'TEACHER',
                'designation': 'Senior Teacher',
              },
              'weeklyOffDays': ['FRIDAY'],
              'holidays': [],
              'summary': {'presentDays': 18, 'attendancePercentage': 95},
              'records': [],
            });
          }
          return _jsonOk({});
        });

        final api = ApiClient(dio);
        final storage = MemorySecureTokenStorage();
        final realtime = RealtimeNotifier();

        const principal = AuthUser(
          id: 'u-p',
          tenantId: 't-1',
          email: 'principal@demo.edu',
          fullName: 'Principal User',
          role: 'PRINCIPAL',
        );

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              secureTokenStorageProvider.overrideWithValue(storage),
              apiClientProvider.overrideWithValue(api),
              realtimeProvider.overrideWith((_) => realtime),
              localeProvider.overrideWith((_) => _FixedLocaleNotifier(storage)),
              authProvider.overrideWith(
                (_) => _StubAuthNotifier(principal, api, storage, realtime),
              ),
            ],
            child: MaterialApp(
              theme: BrandTheme.build(),
              home: const Scaffold(body: AttendanceCalendarScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Switch from Calendar View to Daily List (Quick Mark)
        await tester.tap(find.byKey(const Key('staff_view_list_btn')));
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('staff_daily_list_section')), findsOneWidget);
        expect(find.byKey(const Key('staff_list_card_t-1')), findsOneWidget);
        expect(find.byKey(const Key('staff_list_card_t-2')), findsOneWidget);
        expect(find.text('Present: 1'), findsOneWidget);
        expect(find.text('Unmarked: 1'), findsOneWidget);

        // Tap Late on Mrs. Salma (t-2) -> instant update + POST /attendance/staff
        final lateBtn = find.byKey(const Key('staff_mark_t-2_LATE'));
        await tester.ensureVisible(lateBtn);
        await tester.pumpAndSettle();
        await tester.tap(lateBtn);
        await tester.pumpAndSettle();

        expect(find.text('Late: 1'), findsOneWidget);
        expect(find.text('Unmarked: 0'), findsOneWidget);
        expect(
          posted.any(
            (p) =>
                p['path'] == '/attendance/staff' &&
                (p['data'] as Map)['status'] == 'LATE' &&
                (p['data'] as Map)['teacherId'] ==
                    '44444444-4444-4444-8444-444444444444',
          ),
          isTrue,
        );

        // Tap Mark All Present -> POST /attendance/staff/bulk
        final markAllBtn = find.byKey(const Key('staff_mark_all_present_btn'));
        await tester.ensureVisible(markAllBtn);
        await tester.pumpAndSettle();
        await tester.tap(markAllBtn);
        await tester.pumpAndSettle();

        expect(find.text('Present: 2'), findsOneWidget);
        expect(
          posted.any((p) => p['path'] == '/attendance/staff/bulk'),
          isTrue,
        );
      },
    );
  });
}
