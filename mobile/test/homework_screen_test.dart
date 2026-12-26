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
import 'package:smart_campus_mobile/features/academics/homework_screen.dart';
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
  group('HomeworkScreen — Web /dashboard/academics/homework Parity & RBAC', () {
    testWidgets(
      'Principal views homework list, posts & publishes homework, grades submission, and releases grades',
      (tester) async {
        final calls = <String>[];
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async {
          calls.add('${options.method} ${options.path}');
          switch (options.path) {
            case '/lms/assignments':
              return _jsonOk([
                {
                  'id': 'hw-1',
                  'courseId': 'c-1',
                  'title': 'Chapter 2 Problem Set',
                  'description': 'Solve problems 1 to 10.',
                  'totalPoints': 20,
                  'dueDate': '2026-12-30T11:00:00.000Z',
                  'status': 'PUBLISHED',
                  'gradesReleased': false,
                  'submissionsCount': 1,
                  'courseTitle': 'Class 9 Physics',
                  'className': 'Class 9',
                  'sectionName': 'Section A',
                  'subjectName': 'Physics',
                  'teacherName': 'Prof. Karim',
                },
              ]);
            case '/lms/courses':
              return _jsonOk([
                {'id': 'c-1', 'title': 'Class 9 Physics'},
              ]);
            case '/teachers':
              return _jsonOk([
                {'id': 't-1', 'nameEn': 'Prof. Karim', 'designation': 'Senior'},
              ]);
            case '/lms/courses/c-1/assignments':
              return _jsonOk({'id': 'hw-2'});
            case '/lms/assignments/hw-2/publish':
              return _jsonOk({'ok': true});
            case '/lms/assignments/hw-1':
              return _jsonOk({
                'gradesReleased': false,
                'submissions': [
                  {
                    'id': 'sub-1',
                    'studentId': 'st-1',
                    'submissionText': 'Attached solutions PDF',
                    'submittedAt': '2026-12-26T10:00:00.000Z',
                    'status': 'SUBMITTED',
                    'student': {'nameEn': 'Nabil Hasan'},
                  },
                ],
              });
            case '/lms/submissions/sub-1/grade':
              return _jsonOk({'ok': true});
            case '/lms/assignments/hw-1/release-grades':
              return _jsonOk({'ok': true});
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
              home: const Scaffold(body: HomeworkScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('homework_header_card')), findsOneWidget);
        expect(find.text('Chapter 2 Problem Set'), findsOneWidget);

        // Post & Publish new homework
        await tester.tap(find.byKey(const Key('post_homework_btn')));
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byKey(const Key('hw_title_input')),
          'Chapter 3 Worksheet',
        );
        await tester.enterText(
          find.byKey(const Key('hw_desc_input')),
          'Complete all short questions.',
        );
        await tester.tap(find.byKey(const Key('submit_homework_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('POST /lms/courses/c-1/assignments'));
        expect(calls, contains('POST /lms/assignments/hw-2/publish'));

        // Open Submissions & Grade
        final viewSubsBtn = find.byKey(const Key('view_subs_hw-1'));
        final scrollable = find.byType(Scrollable).first;
        await tester.scrollUntilVisible(
          viewSubsBtn,
          200,
          scrollable: scrollable,
        );
        await tester.ensureVisible(viewSubsBtn);
        await tester.pumpAndSettle();
        await tester.tap(viewSubsBtn);
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('hw_submissions_section')), findsOneWidget);
        expect(find.text('Nabil Hasan'), findsOneWidget);

        // Grade submission
        final gradeBtn = find.byKey(const Key('grade_sub_sub-1'));
        await tester.scrollUntilVisible(gradeBtn, 200, scrollable: scrollable);
        await tester.ensureVisible(gradeBtn);
        await tester.pumpAndSettle();
        await tester.tap(gradeBtn);
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byKey(const Key('grade_points_input')),
          '18',
        );
        await tester.tap(find.byKey(const Key('save_grade_btn')));
        await tester.pumpAndSettle();
        expect(calls, contains('POST /lms/submissions/sub-1/grade'));

        // Release grades
        final releaseBtn = find.byKey(const Key('release_grades_btn'));
        await tester.scrollUntilVisible(
          releaseBtn,
          -200,
          scrollable: scrollable,
        );
        await tester.ensureVisible(releaseBtn);
        await tester.pumpAndSettle();
        await tester.tap(releaseBtn);
        await tester.pumpAndSettle();
        expect(calls, contains('POST /lms/assignments/hw-1/release-grades'));
      },
    );

    testWidgets(
      'NEGATIVE RBAC: Staff without academic.manage cannot see Post Homework button',
      (tester) async {
        final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
        dio.httpClientAdapter = _StubAdapter((options) async => _jsonOk([]));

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
              home: const Scaffold(body: HomeworkScreen()),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('homework_header_card')), findsOneWidget);
        expect(find.byKey(const Key('post_homework_btn')), findsNothing);
      },
    );
  });
}
