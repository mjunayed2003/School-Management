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
import 'package:smart_campus_mobile/features/notices/notices_screen.dart';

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
  group('NoticesScreen — Web /dashboard/notices Parity & RBAC', () {
    testWidgets(
      'Principal views notice cards, opens View Full modal, composes notice, and approves pending notice',
      (tester) async {
        final calls = <String>[];
        final notices = <Map<String, dynamic>>[
          {
            'id': 'n-1',
            'title': 'Victory Day Holiday',
            'body': '<p>School will remain closed on 16 December.</p>',
            'targetType': 'ALL',
            'status': 'PUBLISHED',
            'isPinned': true,
            'sendSms': true,
            'publishedAt': '2026-12-15T04:00:00.000Z',
            'author': {'fullName': 'Professor Rahman'},
          },
          {
            'id': 'n-2',
            'title': 'Exam Schedule Draft',
            'body': 'Pending review by Principal.',
            'targetType': 'LEVEL',
            'status': 'PENDING_APPROVAL',
            'isPinned': false,
            'sendSms': false,
            'createdAt': '2026-12-18T06:00:00.000Z',
            'authorName': 'Academic Coordinator',
          },
        ];

        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async {
          calls.add('${options.method} ${options.path}');
          if (options.method == 'GET' && options.path == '/notices') {
            return _jsonOk({'data': List<Map<String, dynamic>>.from(notices)});
          }
          if (options.method == 'GET' &&
              options.path == '/notifications/realtime/feed') {
            return _jsonOk({'items': []});
          }
          if (options.method == 'GET' &&
              options.path == '/academic-structure/levels') {
            return _jsonOk({
              'data': [
                {'id': 'lvl-1', 'name': 'Class 10'},
              ],
            });
          }
          if (options.method == 'POST' && options.path == '/notices') {
            final payload = options.data as Map<String, dynamic>;
            notices.insert(0, {
              'id': 'n-3',
              'title': payload['title'],
              'body': payload['body'],
              'targetType': payload['targetType'],
              'status': 'PUBLISHED',
              'isPinned': payload['isPinned'],
              'sendSms': payload['sendSms'],
              'publishedAt': '2026-12-26T04:00:00.000Z',
              'authorName': 'Professor Rahman',
            });
            return _jsonOk({'id': 'n-3'});
          }
          if (options.method == 'POST' &&
              options.path == '/notices/n-2/approve') {
            notices.firstWhere((n) => n['id'] == 'n-2')['status'] = 'PUBLISHED';
            return _jsonOk({'success': true});
          }
          return _jsonOk({});
        });

        final api = ApiClient(dio);
        final storage = MemorySecureTokenStorage();
        final realtime = RealtimeNotifier();

        const principal = AuthUser(
          id: 'u-1',
          tenantId: 't-1',
          email: 'principal@demo.edu',
          fullName: 'Professor Rahman',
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
              home: const Scaffold(body: NoticesScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Header + tabs + notice card metadata render
        expect(find.byKey(const Key('notices_header_card')), findsOneWidget);
        expect(find.text('All Notices (2)'), findsOneWidget);
        expect(find.byKey(const Key('notices_tab_compose')), findsOneWidget);
        expect(find.text('Victory Day Holiday'), findsOneWidget);
        expect(find.text('Pinned'), findsOneWidget);
        expect(find.text('SMS Enabled'), findsOneWidget);
        expect(find.text('PUBLISHED'), findsOneWidget);
        expect(find.text('PENDING_APPROVAL'), findsOneWidget);

        // Open View Full modal
        await tester.tap(find.text('View Full').first);
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('notice_full_modal')), findsOneWidget);
        await tester.tap(find.text('Close'));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('notice_full_modal')), findsNothing);

        // Approve pending notice
        await tester.ensureVisible(find.text('Approve & Publish'));
        await tester.tap(find.text('Approve & Publish'));
        await tester.pumpAndSettle();
        expect(calls, contains('POST /notices/n-2/approve'));
        expect(find.byKey(const Key('notices_feedback_banner')), findsOneWidget);

        // Switch to Compose tab & test negative validation first
        await tester.tap(find.byKey(const Key('notices_tab_compose')));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('notices_compose_form')), findsOneWidget);

        await tester.enterText(find.byKey(const Key('compose_title_field')), 'Hi');
        await tester.drag(find.byType(ListView), const Offset(0, -350));
        await tester.pumpAndSettle();
        await tester.tap(find.byKey(const Key('compose_submit_btn')));
        await tester.pumpAndSettle();
        await tester.drag(find.byType(ListView), const Offset(0, 350));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('notices_error_banner')), findsOneWidget);
        expect(calls.where((c) => c == 'POST /notices'), isEmpty);

        // Valid notice submission
        await tester.enterText(
          find.byKey(const Key('compose_title_field')),
          'Winter Vacation Notice',
        );
        await tester.enterText(
          find.byKey(const Key('compose_body_field')),
          'Classes resume on January 2.',
        );
        await tester.drag(find.byType(ListView), const Offset(0, -350));
        await tester.pumpAndSettle();
        await tester.tap(find.byKey(const Key('compose_submit_btn')));
        await tester.pumpAndSettle();

        expect(calls, contains('POST /notices'));
        expect(find.text('Winter Vacation Notice'), findsOneWidget);
      },
    );

    testWidgets(
      'NEGATIVE RBAC: Guardian without notice.publish/approve cannot compose, approve, or fetch levels',
      (tester) async {
        final calls = <String>[];
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async {
          calls.add('${options.method} ${options.path}');
          if (options.path == '/notices') {
            return _jsonOk({
              'data': [
                {
                  'id': 'n-p',
                  'title': 'Draft Notice',
                  'body': 'Body text',
                  'targetType': 'ALL',
                  'status': 'PENDING_APPROVAL',
                },
              ],
            });
          }
          return _jsonOk({'items': []});
        });

        final api = ApiClient(dio);
        final storage = MemorySecureTokenStorage();
        final realtime = RealtimeNotifier();

        const guardian = AuthUser(
          id: 'u-g',
          tenantId: 't-1',
          email: 'parent@demo.edu',
          fullName: 'Parent User',
          role: 'GUARDIAN',
          permissions: ['notice.read'],
        );

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              secureTokenStorageProvider.overrideWithValue(storage),
              apiClientProvider.overrideWithValue(api),
              realtimeProvider.overrideWith((_) => realtime),
              localeProvider.overrideWith((_) => _FixedLocaleNotifier(storage)),
              authProvider.overrideWith(
                (_) => _StubAuthNotifier(guardian, api, storage, realtime),
              ),
            ],
            child: MaterialApp(
              theme: BrandTheme.build(),
              home: const Scaffold(body: NoticesScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('notices_tab_compose')), findsNothing);
        expect(find.text('Approve & Publish'), findsNothing);
        expect(calls, isNot(contains('GET /academic-structure/levels')));
      },
    );
  });
}
