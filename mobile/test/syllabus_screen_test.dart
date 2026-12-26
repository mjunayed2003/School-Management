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
import 'package:smart_campus_mobile/features/academics/syllabus_screen.dart';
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
  group('SyllabusScreen — Web /dashboard/academics/syllabus Parity & RBAC', () {
    testWidgets(
      'Principal views coverage %, toggles lesson status, adds chapter, and adds lesson plan',
      (tester) async {
        final calls = <String>[];
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async {
          calls.add('${options.method} ${options.path}');
          switch (options.path) {
            case '/lms/courses':
              return _jsonOk([
                {
                  'id': 'c-1',
                  'title': 'Class 9 Physics 2026',
                  'level': {'name': 'Class 9'},
                },
              ]);
            case '/lms/courses/c-1':
              return _jsonOk({
                'id': 'c-1',
                'title': 'Class 9 Physics 2026',
                'level': {'name': 'Class 9'},
                'modules': [
                  {
                    'id': 'm-1',
                    'title': 'Chapter 1: Measurement',
                    'lessons': [
                      {
                        'id': 'l-1',
                        'moduleId': 'm-1',
                        'title': 'SI Units',
                        'summary': 'Learn SI base units',
                        'status': 'PUBLISHED',
                      },
                      {
                        'id': 'l-2',
                        'moduleId': 'm-1',
                        'title': 'Vernier Caliper',
                        'summary': 'Precision measurement',
                        'status': 'DRAFT',
                      },
                    ],
                  },
                ],
              });
            case '/lms/lessons/l-2':
              return _jsonOk({'ok': true});
            case '/lms/courses/c-1/modules':
              return _jsonOk({'id': 'm-2'});
            case '/lms/modules/m-1/lessons':
              return _jsonOk({'id': 'l-3'});
            case '/academic-structure/years':
              return _jsonOk([
                {'id': 'yr-2026', 'name': '2026'},
              ]);
            case '/academic-structure/levels':
              return _jsonOk([
                {'id': 'lvl-9', 'name': 'Class 9'},
              ]);
            case '/academic-structure/sections':
              return _jsonOk([
                {'id': 'sec-a', 'name': 'Section A', 'levelId': 'lvl-9'},
              ]);
            case '/academic-structure/subjects':
              return _jsonOk([
                {'id': 'sub-phy', 'name': 'Physics'},
              ]);
            case '/teachers':
              return _jsonOk([
                {'id': 't-1', 'nameEn': 'Prof. Karim'},
              ]);
            default:
              return _jsonOk([]);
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
          permissions: ['academic.manage'],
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
              home: const Scaffold(body: SyllabusScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('syllabus_header_card')), findsOneWidget);
        expect(find.text('50%'), findsOneWidget);
        expect(find.text('SI Units'), findsOneWidget);
        expect(find.text('Vernier Caliper'), findsOneWidget);

        // Quick toggle lesson l-2 to Completed
        final toggleBtn = find.byKey(const Key('toggle_lesson_l-2'));
        final scrollable = find.byType(Scrollable).first;
        await tester.scrollUntilVisible(toggleBtn, 200, scrollable: scrollable);
        await tester.ensureVisible(toggleBtn);
        await tester.pumpAndSettle();
        await tester.tap(toggleBtn);
        await tester.pumpAndSettle();
        expect(calls, contains('PUT /lms/lessons/l-2'));

        // Add chapter
        final addChapBtn = find.byKey(const Key('add_chapter_btn'));
        await tester.scrollUntilVisible(
          addChapBtn,
          -300,
          scrollable: scrollable,
        );
        await tester.ensureVisible(addChapBtn);
        await tester.pumpAndSettle();
        await tester.tap(addChapBtn);
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byKey(const Key('chapter_title_input')),
          'Chapter 2: Motion',
        );
        await tester.tap(find.byKey(const Key('save_chapter_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('POST /lms/courses/c-1/modules'));

        // Add lesson plan
        await tester.tap(find.byKey(const Key('add_lesson_btn')));
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byKey(const Key('lesson_title_input')),
          'Equations of Motion',
        );
        await tester.tap(find.byKey(const Key('save_lesson_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('POST /lms/modules/m-1/lessons'));
      },
    );

    testWidgets(
      'NEGATIVE RBAC: View-only staff cannot create syllabus, chapters, lessons, or toggle status',
      (tester) async {
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async {
          if (options.path == '/lms/courses') {
            return _jsonOk([
              {'id': 'c-1', 'title': 'Class 9 Physics 2026'},
            ]);
          }
          if (options.path == '/lms/courses/c-1') {
            return _jsonOk({
              'id': 'c-1',
              'title': 'Class 9 Physics 2026',
              'modules': [
                {
                  'id': 'm-1',
                  'title': 'Chapter 1',
                  'lessons': [
                    {
                      'id': 'l-1',
                      'moduleId': 'm-1',
                      'title': 'SI Units',
                      'status': 'DRAFT',
                    },
                  ],
                },
              ],
            });
          }
          return _jsonOk([]);
        });

        final api = ApiClient(dio);
        final storage = MemorySecureTokenStorage();
        final realtime = RealtimeNotifier();

        const viewer = AuthUser(
          id: 'u-lib',
          tenantId: 't-1',
          email: 'lib@demo.edu',
          fullName: 'Librarian Viewer',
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
                (_) => _StubAuthNotifier(viewer, api, storage, realtime),
              ),
            ],
            child: MaterialApp(
              theme: BrandTheme.build(),
              home: const Scaffold(body: SyllabusScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('SI Units'), findsOneWidget);
        expect(find.byKey(const Key('new_syllabus_btn')), findsNothing);
        expect(find.byKey(const Key('add_chapter_btn')), findsNothing);
        expect(find.byKey(const Key('add_lesson_btn')), findsNothing);
        expect(find.byKey(const Key('toggle_lesson_l-1')), findsNothing);
        expect(find.byKey(const Key('edit_lesson_l-1')), findsNothing);
      },
    );
  });
}
