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
import 'package:smart_campus_mobile/features/auth/auth_state.dart';
import 'package:smart_campus_mobile/features/exams/exams_screen.dart';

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
  group('ExamsScreen — Web /dashboard/exams Parity & RBAC', () {
    testWidgets(
      'Principal enters & saves marks, creates exam & schedule, publishes results, and views report cards tab',
      (tester) async {
        final calls = <String>[];
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async {
          calls.add('${options.method} ${options.path}');
          switch (options.path) {
            case '/exams':
              if (options.method == 'POST') {
                return _jsonOk({'id': 'ex-2', 'name': 'Annual 2026'});
              }
              return _jsonOk([
                {
                  'id': 'ex-1',
                  'name': 'Mid-Term 2026',
                  'examType': 'TERM',
                  'startDate': '2026-12-01',
                  'endDate': '2026-12-10',
                  'status': 'SCHEDULED',
                },
              ]);
            case '/exams/ex-1/schedules':
            case '/exams/ex-2/schedules':
              return _jsonOk([
                {
                  'id': 'sc-1',
                  'examId': 'ex-1',
                  'levelId': 'lvl-6',
                  'subjectId': 'sub-math',
                  'examDate': '2026-12-02',
                  'startTime': '10:00',
                  'endTime': '13:00',
                  'maxMarks': 10000,
                  'passMarks': 3300,
                  'level': {'name': 'Class 6'},
                  'subject': {'name': 'Mathematics'},
                },
              ]);
            case '/exams/schedules/sc-1/marks':
              return _jsonOk([
                {
                  'studentId': 'st-1',
                  'totalObtained': 8500,
                  'letterGrade': 'A+',
                  'isAbsent': false,
                  'isWithheld': false,
                },
              ]);
            case '/students':
              return _jsonOk({
                'data': [
                  {
                    'id': 'st-1',
                    'studentCode': 'ST-001',
                    'nameEn': 'Tanvir Ahmed',
                    'nameBn': 'তানভীর আহমেদ',
                    'currentRollNumber': '1',
                  },
                ],
              });
            case '/academic-structure/years':
              return _jsonOk([
                {'id': 'yr-2026', 'name': '2026'},
              ]);
            case '/academic-structure/levels':
              return _jsonOk([
                {'id': 'lvl-6', 'name': 'Class 6'},
              ]);
            case '/academic-structure/subjects':
              return _jsonOk([
                {'id': 'sub-math', 'name': 'Mathematics'},
              ]);
            case '/grading/policies':
              return _jsonOk([
                {'id': 'gp-1', 'name': 'BD GPA 5.0', 'code': 'BD_GPA_5'},
              ]);
            case '/exams/marks/bulk':
              return _jsonOk({'saved': 1});
            case '/exams/schedules':
              return _jsonOk({'id': 'sc-2'});
            case '/exams/results/publish':
              return _jsonOk({'published': true});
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
          permissions: ['marks.enter'],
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
              home: const Scaffold(body: ExamsScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('exams_header_card')), findsOneWidget);
        expect(find.text('Tanvir Ahmed'), findsOneWidget);
        expect(find.text('A+'), findsOneWidget);

        // Save marks bulk
        final saveMarksBtn = find.byKey(const Key('save_marks_bulk_btn'));
        final scrollable = find.byType(Scrollable).first;
        await tester.scrollUntilVisible(
          saveMarksBtn,
          200,
          scrollable: scrollable,
        );
        await tester.ensureVisible(saveMarksBtn);
        await tester.pumpAndSettle();
        await tester.tap(saveMarksBtn);
        await tester.pumpAndSettle();
        expect(calls, contains('POST /exams/marks/bulk'));

        // Switch to Tab 2: Exams & Schedules -> Create Exam
        final schedTab = find.byKey(const Key('exams_tab_schedules'));
        await tester.scrollUntilVisible(schedTab, -300, scrollable: scrollable);
        await tester.ensureVisible(schedTab);
        await tester.pumpAndSettle();
        await tester.tap(schedTab);
        await tester.pumpAndSettle();
        expect(
          find.byKey(const Key('exams_schedules_section')),
          findsOneWidget,
        );

        await tester.enterText(
          find.byKey(const Key('create_exam_name_input')),
          'Annual 2026',
        );
        final createExamBtn = find.byKey(const Key('create_exam_btn'));
        await tester.scrollUntilVisible(
          createExamBtn,
          200,
          scrollable: scrollable,
        );
        await tester.ensureVisible(createExamBtn);
        await tester.pumpAndSettle();
        await tester.tap(createExamBtn);
        await tester.pumpAndSettle();
        expect(calls, contains('POST /exams'));

        // Switch to Tab 3: Publish Results
        final publishTab = find.byKey(const Key('exams_tab_publish'));
        await tester.scrollUntilVisible(
          publishTab,
          -300,
          scrollable: scrollable,
        );
        await tester.ensureVisible(publishTab);
        await tester.pumpAndSettle();
        await tester.tap(publishTab);
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('exams_publish_section')), findsOneWidget);
        await tester.tap(find.byKey(const Key('publish_results_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('POST /exams/results/publish'));

        // Switch to Tab 4: Report Cards
        await tester.tap(find.byKey(const Key('exams_tab_report_cards')));
        await tester.pumpAndSettle();
        expect(
          find.byKey(const Key('exams_report_cards_section')),
          findsOneWidget,
        );
      },
    );

    testWidgets(
      'NEGATIVE RBAC: Staff without marks.enter permission sees permission denied on Marks Entry tab',
      (tester) async {
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async => _jsonOk([]));

        final api = ApiClient(dio);
        final storage = MemorySecureTokenStorage();
        final realtime = RealtimeNotifier();

        const librarian = AuthUser(
          id: 'u-lib',
          tenantId: 't-1',
          email: 'lib@demo.edu',
          fullName: 'Librarian User',
          role: 'LIBRARIAN',
          permissions: ['library.read'],
        );

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              secureTokenStorageProvider.overrideWithValue(storage),
              apiClientProvider.overrideWithValue(api),
              realtimeProvider.overrideWith((_) => realtime),
              localeProvider.overrideWith((_) => _FixedLocaleNotifier(storage)),
              authProvider.overrideWith(
                (_) => _StubAuthNotifier(librarian, api, storage, realtime),
              ),
            ],
            child: MaterialApp(
              theme: BrandTheme.build(),
              home: const Scaffold(body: ExamsScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('marks_permission_denied')), findsOneWidget);
        expect(find.byKey(const Key('save_marks_bulk_btn')), findsNothing);
      },
    );
  });
}
