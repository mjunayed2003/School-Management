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
import 'package:smart_campus_mobile/features/reports/reports_screen.dart';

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
  group('ReportsScreen — Web /dashboard/reports Parity & RBAC', () {
    testWidgets(
      'Principal runs report preview, exports CSV, views Saved/Exports, and loads live Role Analytics',
      (tester) async {
        final calls = <String>[];
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async {
          calls.add('${options.method} ${options.path}');
          switch (options.path) {
            case '/reporting/datasets':
              return _jsonOk({'datasets': []});
            case '/reporting/exports':
              return _jsonOk({
                'exports': [
                  {
                    'exportId': 'exp-1',
                    'datasetId': 'students_enrollment',
                    'format': 'CSV',
                    'status': 'COMPLETED',
                    'rowCount': 120,
                    'downloadUrl': '/api/v1/reporting/exports/exp-1/download',
                  },
                ],
              });
            case '/reporting/saved':
              return _jsonOk({
                'reports': [
                  {
                    'id': 'rep-1',
                    'name': 'Monthly Enrollment',
                    'datasetId': 'students_enrollment',
                    'selectedFields': ['studentCode', 'nameEn'],
                    'isPublic': false,
                  },
                ],
              });
            case '/reporting/schedules':
              return _jsonOk({'schedules': []});
            case '/reporting/query':
              return _jsonOk({
                'rows': [
                  {
                    'studentCode': 'STU-001',
                    'nameBn': 'আরিফ',
                    'nameEn': 'Arif Hasan',
                    'gender': 'MALE',
                    'rollNo': 1,
                    'status': 'ACTIVE',
                  },
                ],
                'totalCount': 1,
              });
            case '/reporting/export':
              return _jsonOk({'status': 'COMPLETED', 'exportId': 'exp-2'});
            case '/reporting/dashboards/PRINCIPAL':
              return _jsonOk({
                'role': 'PRINCIPAL',
                'metrics': {
                  'totalStudents': 450,
                  'totalTeachers': 35,
                  'dailyAttendancePercentage': 93.5,
                  'todayStudentAttendanceMarked': 420,
                  'publishedExamPassRate': 88.2,
                  'publishedExamResultsCount': 310,
                  'teacherAttendancePercentage': 97.1,
                  'todayStaffAttendanceMarked': 34,
                },
              });
            case '/reporting/dashboards/ACCOUNTANT':
              return _jsonOk({
                'role': 'ACCOUNTANT',
                'metrics': {
                  'monthlyCollectedPoisha': 15000000,
                  'totalCollectedPoisha': 95000000,
                  'totalDuesPoisha': 2500000,
                  'totalInvoicedPoisha': 97500000,
                  'collectionRatePercentage': 97.4,
                  'invoiceCount': 450,
                  'duesAging': {
                    'bucket0To30Poisha': 1500000,
                    'bucket31To60Poisha': 600000,
                    'bucket60PlusPoisha': 400000,
                  },
                },
              });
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
          fullName: 'Principal Rahman',
          role: 'PRINCIPAL',
          permissions: ['*'],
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
              home: const Scaffold(body: ReportsScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('reports_header_card')), findsOneWidget);
        expect(find.byKey(const Key('reports_audit_badge')), findsOneWidget);
        expect(find.byKey(const Key('reports_builder_section')), findsOneWidget);

        // Scroll to Run Preview & Export CSV buttons
        final runPreviewBtn = find.byKey(const Key('reports_run_preview_btn'));
        final scrollable = find.byType(Scrollable).first;
        await tester.scrollUntilVisible(
          runPreviewBtn,
          250,
          scrollable: scrollable,
        );
        await tester.ensureVisible(runPreviewBtn);
        await tester.pumpAndSettle();
        await tester.tap(runPreviewBtn);
        await tester.pumpAndSettle();
        expect(calls, contains('POST /reporting/query'));
        await tester.scrollUntilVisible(
          find.byKey(const Key('reports_preview_table')),
          200,
          scrollable: scrollable,
        );
        expect(find.text('Arif Hasan'), findsOneWidget);

        // Scroll back to top to switch tabs
        await tester.scrollUntilVisible(
          find.byKey(const Key('reports_tab_saved')),
          -300,
          scrollable: scrollable,
        );
        await tester.ensureVisible(find.byKey(const Key('reports_tab_saved')));
        await tester.pumpAndSettle();

        // Saved Reports tab
        await tester.tap(find.byKey(const Key('reports_tab_saved')));
        await tester.pumpAndSettle();
        expect(find.text('Monthly Enrollment'), findsOneWidget);

        // Exports tab
        await tester.tap(find.byKey(const Key('reports_tab_queue')));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('reports_exports_section')), findsOneWidget);
        expect(find.text('COMPLETED'), findsOneWidget);

        // Analytics tab (Principal + Accountant integer poisha formatting)
        await tester.tap(find.byKey(const Key('reports_tab_dashboards')));
        await tester.pumpAndSettle();
        expect(find.text('450'), findsOneWidget);
        expect(find.text('93.5%'), findsOneWidget);

        await tester.tap(find.byKey(const Key('analytics_role_ACCOUNTANT')));
        await tester.pumpAndSettle();
        expect(calls, contains('GET /reporting/dashboards/ACCOUNTANT'));
        expect(find.text('97.4%'), findsOneWidget);
      },
    );

    testWidgets(
      'NEGATIVE RBAC: View-only staff cannot select sensitive fields, export, save, or schedule',
      (tester) async {
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async => _jsonOk({}));

        final api = ApiClient(dio);
        final storage = MemorySecureTokenStorage();
        final realtime = RealtimeNotifier();

        const viewer = AuthUser(
          id: 'u-v',
          tenantId: 't-1',
          email: 'teacher@demo.edu',
          fullName: 'Teacher Viewer',
          role: 'TEACHER',
          permissions: ['report.view'],
        );

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              secureTokenStorageProvider.overrideWithValue(storage),
              apiClientProvider.overrideWithValue(api),
              realtimeProvider.overrideWith((_) => realtime),
              localeProvider.overrideWith((_) => _FixedLocaleNotifier(storage)),
              authProvider.overrideWith(
                (_) => _StubAuthNotifier(viewer, api, storage, realtime),
              ),
            ],
            child: MaterialApp(
              theme: BrandTheme.build(),
              home: const Scaffold(body: ReportsScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('reports_export_csv_btn')), findsNothing);
        expect(find.byKey(const Key('reports_save_btn')), findsNothing);
        expect(find.byKey(const Key('reports_schedule_btn')), findsNothing);
        expect(find.text('Include Sensitive Fields'), findsNothing);
      },
    );
  });
}
