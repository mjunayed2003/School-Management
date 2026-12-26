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
import 'package:smart_campus_mobile/features/admissions/admissions_screen.dart';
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
  group('AdmissionsScreen — Web /dashboard/admissions Parity & RBAC', () {
    testWidgets(
      'Principal views applications, enters test marks, enrolls applicant, views cycles, and generates/freezes merit list',
      (tester) async {
        final calls = <String>[];
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async {
          calls.add('${options.method} ${options.path}');
          switch (options.path) {
            case '/admissions/applications':
              return _jsonOk([
                {
                  'id': 'app-1',
                  'trackingCode': 'ADM-2026-001',
                  'nameEn': 'Rafiqul Islam',
                  'nameBn': 'রফিকুল ইসলাম',
                  'cycle': {
                    'level': {'id': 'lvl-6', 'name': 'Class 6', 'nameBn': '৬ষ্ঠ শ্রেণি'},
                  },
                  'guardianNameEn': 'Kamrul Islam',
                  'guardianPhone': '01700000001',
                  'guardianRelationship': 'FATHER',
                  'gender': 'MALE',
                  'testMarks': 88,
                  'status': 'UNDER_REVIEW',
                  'createdAt': '2026-12-20T09:00:00.000Z',
                  'documents': [],
                },
              ]);
            case '/admissions/cycles':
              return _jsonOk([
                {
                  'id': 'cyc-1',
                  'name': 'Admission 2026',
                  'status': 'OPEN',
                  'openDate': '2026-12-01T00:00:00.000Z',
                  'closeDate': '2026-12-31T00:00:00.000Z',
                  'applicationFee': 500,
                  'seatCount': 60,
                  'levelId': 'lvl-6',
                  'level': {'id': 'lvl-6', 'name': 'Class 6'},
                  'academicYearId': 'yr-2026',
                  'academicYear': {'id': 'yr-2026', 'name': '2026'},
                },
              ]);
            case '/academic-structure/sections':
              return _jsonOk([
                {'id': 'sec-a', 'name': 'Section A', 'levelId': 'lvl-6'},
              ]);
            case '/academic-structure/levels':
              return _jsonOk([
                {'id': 'lvl-6', 'name': 'Class 6'},
              ]);
            case '/academic-structure/years':
              return _jsonOk([
                {'id': 'yr-2026', 'name': '2026'},
              ]);
            case '/admissions/merit-lists':
              return _jsonOk([
                {
                  'id': 'ml-1',
                  'cycleId': 'cyc-1',
                  'listTitle': 'Admission 2026 — Merit List',
                  'isFrozen': false,
                  'rankings': [
                    {
                      'applicationId': 'app-1',
                      'trackingCode': 'ADM-2026-001',
                      'applicantNameEn': 'Rafiqul Islam',
                      'calculatedScore': 88,
                      'rank': 1,
                      'selectionStatus': 'SELECTED',
                    },
                  ],
                },
              ]);
            case '/admissions/applications/app-1/test-marks':
              return _jsonOk({'ok': true});
            case '/admissions/applications/app-1/enroll':
              return _jsonOk({'ok': true});
            case '/admissions/merit-lists/generate':
              return _jsonOk({'id': 'ml-2'});
            case '/admissions/merit-lists/ml-1/freeze':
              return _jsonOk({'ok': true});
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
          permissions: [
            'admission.read',
            'admission.manage',
            'admission.review',
            'admission.enroll',
          ],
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
              home: const Scaffold(body: AdmissionsScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('admissions_header_card')), findsOneWidget);
        expect(find.text('ADM-2026-001'), findsOneWidget);
        expect(find.text('Rafiqul Islam'), findsOneWidget);

        // Enter test marks
        final marksBtn = find.byKey(const Key('app_marks_app-1'));
        final scrollable = find.byType(Scrollable).first;
        await tester.scrollUntilVisible(marksBtn, 200, scrollable: scrollable);
        await tester.ensureVisible(marksBtn);
        await tester.pumpAndSettle();
        await tester.tap(marksBtn);
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byKey(const Key('test_marks_input')),
          '92.5',
        );
        await tester.tap(find.byKey(const Key('save_marks_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('POST /admissions/applications/app-1/test-marks'));

        // Enroll applicant
        final enrollBtn = find.byKey(const Key('app_enroll_app-1'));
        await tester.ensureVisible(enrollBtn);
        await tester.pumpAndSettle();
        await tester.tap(enrollBtn);
        await tester.pumpAndSettle();
        await tester.tap(find.byKey(const Key('confirm_enroll_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('POST /admissions/applications/app-1/enroll'));

        // Switch to Cycles tab
        final cyclesTab = find.byKey(const Key('admissions_tab_cycles'));
        await tester.scrollUntilVisible(
          cyclesTab,
          -300,
          scrollable: scrollable,
        );
        await tester.ensureVisible(cyclesTab);
        await tester.pumpAndSettle();
        await tester.tap(cyclesTab);
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('admissions_cycles_section')), findsOneWidget);
        expect(find.text('Admission 2026'), findsOneWidget);

        // Switch to Merit Lists tab, generate & freeze
        await tester.tap(find.byKey(const Key('admissions_tab_merit')));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('admissions_merit_section')), findsOneWidget);

        await tester.tap(find.byKey(const Key('generate_merit_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('POST /admissions/merit-lists/generate'));

        final freezeBtn = find.byKey(const Key('freeze_merit_ml-1'));
        await tester.scrollUntilVisible(freezeBtn, 200, scrollable: scrollable);
        await tester.ensureVisible(freezeBtn);
        await tester.pumpAndSettle();
        await tester.tap(freezeBtn);
        await tester.pumpAndSettle();
        await tester.tap(find.byKey(const Key('confirm_freeze_merit_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('POST /admissions/merit-lists/ml-1/freeze'));
      },
    );

    testWidgets(
      'NEGATIVE RBAC: Read-only teacher cannot edit, review, enter marks, enroll, reject, or manage cycles/merit lists',
      (tester) async {
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async {
          if (options.path == '/admissions/applications') {
            return _jsonOk([
              {
                'id': 'app-2',
                'trackingCode': 'ADM-2026-002',
                'nameEn': 'Sadia Akter',
                'guardianNameEn': 'Mizanur Rahman',
                'guardianPhone': '01700000002',
                'status': 'UNDER_REVIEW',
                'testMarks': 75,
                'documents': [],
              },
            ]);
          }
          return _jsonOk([]);
        });

        final api = ApiClient(dio);
        final storage = MemorySecureTokenStorage();
        final realtime = RealtimeNotifier();

        const viewer = AuthUser(
          id: 'u-t',
          tenantId: 't-1',
          email: 'teacher@demo.edu',
          fullName: 'Teacher ReadOnly',
          role: 'TEACHER',
          permissions: ['admission.read'],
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
              home: const Scaffold(body: AdmissionsScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Can view applicant card & View button
        expect(find.text('ADM-2026-002'), findsOneWidget);
        expect(find.byKey(const Key('app_view_app-2')), findsOneWidget);

        // Cannot see any mutation/workflow action buttons
        expect(find.byKey(const Key('app_edit_app-2')), findsNothing);
        expect(find.byKey(const Key('app_review_app-2')), findsNothing);
        expect(find.byKey(const Key('app_marks_app-2')), findsNothing);
        expect(find.byKey(const Key('app_enroll_app-2')), findsNothing);
        expect(find.byKey(const Key('app_reject_app-2')), findsNothing);

        // Cycles & Merit tabs show permission-denied fallback
        await tester.tap(find.byKey(const Key('admissions_tab_cycles')));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('cycles_permission_denied')), findsOneWidget);

        await tester.tap(find.byKey(const Key('admissions_tab_merit')));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('merit_permission_denied')), findsOneWidget);
      },
    );
  });
}
