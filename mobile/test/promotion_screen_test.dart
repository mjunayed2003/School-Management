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
import 'package:smart_campus_mobile/features/promotion/promotion_screen.dart';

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
  group('PromotionScreen — Web /dashboard/promotion Parity & RBAC', () {
    testWidgets(
      'Principal saves class rule, generates preview, overrides decision, commits batch, and rolls back in history',
      (tester) async {
        final calls = <String>[];
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async {
          calls.add('${options.method} ${options.path}');
          switch (options.path) {
            case '/academic-structure/years':
              return _jsonOk([
                {'id': 'yr-2026', 'name': '2026'},
                {'id': 'yr-2027', 'name': '2027'},
              ]);
            case '/academic-structure/levels':
              return _jsonOk([
                {'id': 'lvl-6', 'name': 'Class 6'},
                {'id': 'lvl-7', 'name': 'Class 7'},
              ]);
            case '/academic-structure/sections':
              return _jsonOk([
                {'id': 'sec-a', 'name': 'Section A', 'levelId': 'lvl-6'},
              ]);
            case '/promotion/rules/lvl-6':
              return _jsonOk({
                'fromLevelId': 'lvl-6',
                'toLevelId': 'lvl-7',
                'minAttendancePercentage': 75,
                'requirePassingResult': true,
                'unpaidDuesAction': 'ALLOW_WITH_WARNING',
                'sectionAssignmentRule': 'KEEP_SECTION',
              });
            case '/promotion/rules':
              return _jsonOk({'ok': true});
            case '/promotion/preview':
              return _jsonOk({
                'batchId': 'batch-1',
                'batchNumber': 'PRM-2026-01',
                'proposals': [
                  {
                    'studentId': 'st-1',
                    'nameEn': 'Farhan Kabir',
                    'nameBn': 'ফারহান কবির',
                    'studentCode': 'ST-101',
                    'currentRoll': '1',
                    'finalAction': 'PROMOTE',
                    'attendancePercentage': 92.5,
                    'examGpa': 485,
                    'dueAmountPoisha': 50000,
                  },
                ],
              });
            case '/promotion/batches/batch-1/override':
              return _jsonOk({'ok': true});
            case '/promotion/batches/commit':
              return _jsonOk({'ok': true});
            case '/promotion/batches/rollback':
              return _jsonOk({'ok': true});
            case '/promotion/batches':
              return _jsonOk([
                {
                  'id': 'batch-1',
                  'batchNumber': 'PRM-2026-01',
                  'status': 'COMMITTED',
                  'totalStudents': 1,
                  'promotedCount': 1,
                  'repeatedCount': 0,
                  'fromAcademicYear': {'id': 'yr-2026', 'name': '2026'},
                  'toAcademicYear': {'id': 'yr-2027', 'name': '2027'},
                  'fromLevel': {'id': 'lvl-6', 'name': 'Class 6'},
                },
              ]);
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
          permissions: ['promotion.run'],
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
              home: const Scaffold(body: PromotionScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('promotion_header_card')), findsOneWidget);

        // Save class rule
        await tester.tap(find.byKey(const Key('toggle_rule_config_btn')));
        await tester.pumpAndSettle();
        final saveRuleBtn = find.byKey(const Key('save_promo_rule_btn'));
        final scrollable = find.byType(Scrollable).first;
        await tester.scrollUntilVisible(
          saveRuleBtn,
          200,
          scrollable: scrollable,
        );
        await tester.ensureVisible(saveRuleBtn);
        await tester.pumpAndSettle();
        await tester.tap(saveRuleBtn);
        await tester.pumpAndSettle();
        expect(calls, contains('POST /promotion/rules'));

        // Generate Preview
        final previewBtn = find.byKey(const Key('generate_preview_btn'));
        await tester.scrollUntilVisible(
          previewBtn,
          200,
          scrollable: scrollable,
        );
        await tester.ensureVisible(previewBtn);
        await tester.pumpAndSettle();
        await tester.tap(previewBtn);
        await tester.pumpAndSettle();
        expect(calls, contains('POST /promotion/preview'));

        // Override candidate
        final overrideBtn = find.byKey(const Key('override_btn_st-1'));
        await tester.scrollUntilVisible(
          overrideBtn,
          200,
          scrollable: scrollable,
        );
        await tester.ensureVisible(overrideBtn);
        await tester.pumpAndSettle();
        await tester.tap(overrideBtn);
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byKey(const Key('override_reason_input')),
          'Special principal approval',
        );
        await tester.tap(find.byKey(const Key('save_override_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('PATCH /promotion/batches/batch-1/override'));

        // Commit batch
        final commitBtn = find.byKey(const Key('commit_batch_btn'));
        await tester.scrollUntilVisible(
          commitBtn,
          -200,
          scrollable: scrollable,
        );
        await tester.ensureVisible(commitBtn);
        await tester.pumpAndSettle();
        await tester.tap(commitBtn);
        await tester.pumpAndSettle();
        await tester.tap(find.byKey(const Key('confirm_commit_batch_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('POST /promotion/batches/commit'));

        // Switch to History tab and rollback committed batch
        final historyTab = find.byKey(const Key('promo_tab_history'));
        await tester.scrollUntilVisible(
          historyTab,
          -300,
          scrollable: scrollable,
        );
        await tester.ensureVisible(historyTab);
        await tester.pumpAndSettle();
        await tester.tap(historyTab);
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('promo_history_section')), findsOneWidget);

        await tester.tap(find.byKey(const Key('rollback_batch_batch-1')));
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byKey(const Key('rollback_reason_input')),
          'Need to correct section assignment',
        );
        await tester.tap(find.byKey(const Key('confirm_rollback_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('POST /promotion/batches/rollback'));
      },
    );

    testWidgets(
      'NEGATIVE RBAC: Teacher without promotion.run permission is denied access',
      (tester) async {
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async => _jsonOk([]));

        final api = ApiClient(dio);
        final storage = MemorySecureTokenStorage();
        final realtime = RealtimeNotifier();

        const teacher = AuthUser(
          id: 'u-t',
          tenantId: 't-1',
          email: 'teacher@demo.edu',
          fullName: 'Teacher User',
          role: 'TEACHER',
          permissions: ['attendance.mark'],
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
              home: const Scaffold(body: PromotionScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(
          find.byKey(const Key('promotion_permission_denied')),
          findsOneWidget,
        );
        expect(find.byKey(const Key('generate_preview_btn')), findsNothing);
      },
    );
  });
}
