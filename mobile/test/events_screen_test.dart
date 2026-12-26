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
import 'package:smart_campus_mobile/features/events/events_screen.dart';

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
  group('EventsScreen — Web /dashboard/events Parity & RBAC', () {
    testWidgets(
      'Principal switches Month/List/Holidays views, creates event, deletes event, and saves SMS rules',
      (tester) async {
        final calls = <String>[];
        final events = <Map<String, dynamic>>[
          {
            'id': 'ev-1',
            'title': 'Annual Sports Day',
            'eventType': 'SPORTS',
            'audienceType': 'ALL',
            'startDate': '2026-12-26T00:00:00.000Z',
            'endDate': '2026-12-26T23:59:59.000Z',
            'location': 'Main Field',
            'description': 'All classes participate.',
          },
        ];
        final holidays = <Map<String, dynamic>>[
          {
            'id': 'hol-1',
            'name': 'Victory Day',
            'startDate': '2026-12-16',
            'endDate': '2026-12-16',
          },
        ];

        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async {
          calls.add('${options.method} ${options.path}');
          if (options.method == 'GET' && options.path == '/events') {
            return _jsonOk({'data': List<Map<String, dynamic>>.from(events)});
          }
          if (options.method == 'GET' &&
              options.path == '/attendance/holidays') {
            return _jsonOk({'data': List<Map<String, dynamic>>.from(holidays)});
          }
          if (options.method == 'GET' &&
              options.path == '/attendance/settings') {
            return _jsonOk({
              'weeklyOffDays': ['FRIDAY', 'SATURDAY'],
              'enableAbsentSms': true,
            });
          }
          if (options.method == 'POST' && options.path == '/events') {
            final payload = options.data as Map<String, dynamic>;
            events.add({
              'id': 'ev-2',
              'title': payload['title'],
              'eventType': payload['eventType'],
              'startDate': payload['startDate'],
              'endDate': payload['endDate'],
            });
            return _jsonOk({'id': 'ev-2'});
          }
          if (options.method == 'DELETE' && options.path == '/events/ev-1') {
            events.removeWhere((e) => e['id'] == 'ev-1');
            return _jsonOk({'success': true});
          }
          if (options.method == 'PATCH' &&
              options.path == '/attendance/settings') {
            return _jsonOk({'success': true});
          }
          if (options.method == 'POST' &&
              options.path == '/attendance/holidays') {
            final payload = options.data as Map<String, dynamic>;
            holidays.add({
              'id': 'hol-2',
              'name': payload['name'],
              'startDate': payload['startDate'],
              'endDate': payload['endDate'],
            });
            return _jsonOk({'id': 'hol-2'});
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
              home: const Scaffold(body: EventsScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        // 1. Month Grid renders initially
        expect(find.byKey(const Key('events_header_card')), findsOneWidget);
        expect(find.byKey(const Key('events_month_grid')), findsOneWidget);
        expect(find.byKey(const Key('events_add_btn')), findsOneWidget);

        // 2. Switch to List View & verify event card + delete
        await tester.tap(find.byKey(const Key('events_tab_list')));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('events_list_view')), findsOneWidget);
        expect(find.text('Annual Sports Day'), findsOneWidget);
        expect(find.text('Main Field'), findsOneWidget);

        await tester.tap(find.text('Delete'));
        await tester.pumpAndSettle();
        expect(calls, contains('DELETE /events/ev-1'));

        // 3. Open + Add New Event modal, test negative validation, then save valid event
        await tester.tap(find.byKey(const Key('events_add_btn')));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('create_event_modal')), findsOneWidget);

        await tester.enterText(find.byKey(const Key('event_title_field')), 'No');
        await tester.tap(find.byKey(const Key('event_save_btn')));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('create_event_modal_error')), findsOneWidget);
        expect(calls.where((c) => c == 'POST /events'), isEmpty);

        await tester.enterText(
          find.byKey(const Key('event_title_field')),
          'Parent Teacher Conference',
        );
        await tester.tap(find.byKey(const Key('event_save_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('POST /events'));
        expect(find.text('Parent Teacher Conference'), findsOneWidget);

        // 4. Switch to Closed Days & SMS tab and save settings
        await tester.tap(find.byKey(const Key('events_tab_holidays')));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('events_holidays_view')), findsOneWidget);

        await tester.drag(find.byType(ListView), const Offset(0, -180));
        await tester.pumpAndSettle();
        await tester.tap(find.byKey(const Key('save_calendar_sms_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('PATCH /attendance/settings'));
      },
    );

    testWidgets(
      'NEGATIVE RBAC: Teacher without event.manage cannot see Add or Delete event controls',
      (tester) async {
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async {
          if (options.path == '/events') {
            return _jsonOk({
              'data': [
                {
                  'id': 'ev-1',
                  'title': 'Science Fair',
                  'eventType': 'ACADEMIC',
                  'startDate': '2026-12-28T00:00:00.000Z',
                  'endDate': '2026-12-28T23:59:59.000Z',
                },
              ],
            });
          }
          return _jsonOk({'data': []});
        });

        final api = ApiClient(dio);
        final storage = MemorySecureTokenStorage();
        final realtime = RealtimeNotifier();

        const teacher = AuthUser(
          id: 'u-t',
          tenantId: 't-1',
          email: 'teacher@demo.edu',
          fullName: 'Teacher One',
          role: 'TEACHER',
          permissions: ['event.read'],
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
              home: const Scaffold(body: EventsScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('events_add_btn')), findsNothing);
        await tester.tap(find.byKey(const Key('events_tab_list')));
        await tester.pumpAndSettle();
        expect(find.text('Science Fair'), findsOneWidget);
        expect(find.text('Delete'), findsNothing);
      },
    );
  });
}
