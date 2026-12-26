import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:smart_campus_mobile/core/network/api_client.dart';
import 'package:smart_campus_mobile/core/realtime/socket_service.dart';
import 'package:smart_campus_mobile/core/storage/secure_token_storage.dart';
import 'package:smart_campus_mobile/core/tenancy/tenant_state.dart';
import 'package:smart_campus_mobile/core/theme/brand_theme.dart';
import 'package:smart_campus_mobile/features/auth/auth_state.dart';
import 'package:smart_campus_mobile/features/home/home_screen.dart';
import 'package:smart_campus_mobile/features/shell/app_shell.dart';

class _RecordingAdapter implements HttpClientAdapter {
  _RecordingAdapter(this.handler);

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

ResponseBody _okJson(Object body) {
  return ResponseBody.fromString(
    jsonEncode(body),
    200,
    headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    },
  );
}

class _TestAuthNotifier extends AuthNotifier {
  _TestAuthNotifier(
    AuthState initial,
    ApiClient api,
    SecureTokenStorage storage,
    RealtimeNotifier realtime,
  ) : super(api, storage, realtime, const Stream<void>.empty()) {
    state = initial;
    if (initial.user != null) {
      api.setCacheScope(initial.user!.cacheScopeKey);
    }
  }

  @override
  Future<void> restoreSession() async {}
}

class _TestTenantNotifier extends TenantNotifier {
  _TestTenantNotifier(
    TenantState initial,
    ApiClient api,
    SecureTokenStorage storage,
  ) : super(api, storage) {
    state = initial;
  }

  @override
  Future<void> restoreSavedTenant() async {}
}

void main() {
  group('ApiClient — Event-Driven In-Memory Cache & Security Isolation', () {
    test('loads once and serves subsequent GETs from cache with zero duplicate calls', () async {
      final calls = <String>[];
      final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
      dio.httpClientAdapter = _RecordingAdapter((options) async {
        calls.add('${options.method} ${options.path}');
        if (options.path == '/notices') {
          return _okJson({'data': [{'id': 'n-1', 'title': 'Holiday Notice'}]});
        }
        return _okJson({'data': [{'id': 'e-1', 'name': 'Midterm'}]});
      });

      final api = ApiClient(dio);
      api.setCacheScope('tenant-1|user-1|br-1|PRINCIPAL');

      final first = await api.getJson('/notices');
      final second = await api.getJson('/notices');
      final third = await api.getJson('/notices');

      expect((first['data'] as List).length, 1);
      expect(second, equals(first));
      expect(third, equals(first));
      expect(calls.where((c) => c == 'GET /notices').length, 1);
      expect(api.peekCachedJson('/notices'), isNotNull);

      // Explicit forceRefresh bypasses cache and updates cached payload
      await api.getJson('/notices', forceRefresh: true);
      expect(calls.where((c) => c == 'GET /notices').length, 2);
    });

    test('deduplicates concurrent identical GET calls into a single network request', () async {
      var networkHits = 0;
      final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
      dio.httpClientAdapter = _RecordingAdapter((options) async {
        networkHits++;
        await Future<void>.delayed(const Duration(milliseconds: 20));
        return _okJson({'total': 420});
      });

      final api = ApiClient(dio);
      final results = await Future.wait([
        api.getJson('/students', queryParameters: {'limit': 1}),
        api.getJson('/students', queryParameters: {'limit': 1}),
        api.getJson('/students', queryParameters: {'limit': 1}),
      ]);

      expect(networkHits, 1);
      expect(results.every((r) => r['total'] == 420), isTrue);
    });

    test('invalidates affected + dependent module caches on mutation while keeping unrelated data cached', () async {
      var noticeVersion = 1;
      var examCalls = 0;
      var noticeCalls = 0;
      final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
      dio.httpClientAdapter = _RecordingAdapter((options) async {
        if (options.method == 'POST' && options.path == '/notices') {
          noticeVersion = 2;
          return _okJson({'id': 'n-2'});
        }
        if (options.path == '/notices') {
          noticeCalls++;
          return _okJson({'version': noticeVersion});
        }
        if (options.path == '/exams') {
          examCalls++;
          return _okJson({'data': [{'id': 'ex-1'}]});
        }
        return _okJson({});
      });

      final api = ApiClient(dio);
      await api.getJson('/notices');
      await api.getJson('/exams');
      expect(noticeCalls, 1);
      expect(examCalls, 1);

      // Mutate notices -> invalidates /notices, keeps /exams cached
      await api.postJson('/notices', data: {'title': 'New Notice'});

      final refreshedNotices = await api.getJson('/notices');
      await api.getJson('/exams');

      expect(refreshedNotices['version'], 2);
      expect(noticeCalls, 2);
      expect(examCalls, 1);
    });

    test('invalidates affected module cache when realtime category arrives', () async {
      var attendanceHits = 0;
      var examsHits = 0;
      final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
      dio.httpClientAdapter = _RecordingAdapter((options) async {
        if (options.path.startsWith('/attendance')) {
          attendanceHits++;
          return _okJson({'hit': attendanceHits});
        }
        examsHits++;
        return _okJson({'hit': examsHits});
      });

      final api = ApiClient(dio);
      await api.getJson('/attendance/reports/overview', queryParameters: {'scope': 'month'});
      await api.getJson('/exams');

      // Realtime ATTENDANCE update invalidates /attendance but keeps /exams cached
      api.invalidateForRealtimeCategory('ATTENDANCE');

      final nextAtt = await api.getJson(
        '/attendance/reports/overview',
        queryParameters: {'scope': 'month'},
      );
      await api.getJson('/exams');

      expect(nextAtt['hit'], 2);
      expect(attendanceHits, 2);
      expect(examsHits, 1);
    });

    test('NEGATIVE SECURITY: never caches auth, audit, PII reveal, or clinical welfare endpoints', () async {
      var hits = 0;
      final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
      dio.httpClientAdapter = _RecordingAdapter((options) async {
        hits++;
        return _okJson({'hit': hits});
      });

      final api = ApiClient(dio);
      const sensitivePaths = [
        '/auth/me',
        '/auth/sessions',
        '/audit',
        '/students/stu-1/pii/reveal',
        '/health-records',
        '/counseling',
        '/discipline/rec-1',
        '/form-fillup/board-registrations/123',
      ];

      for (final path in sensitivePaths) {
        await api.getJson(path);
        await api.getJson(path);
      }

      expect(hits, sensitivePaths.length * 2);
      expect(api.cachedEntryCount, 0);
    });

    test('NEGATIVE SECURITY: cross-tenant / branch-switch scope change immediately wipes cache', () async {
      var hits = 0;
      final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
      dio.httpClientAdapter = _RecordingAdapter((options) async {
        hits++;
        if (options.method == 'POST' && options.path == '/branches/switch') {
          return _okJson({'activeBranchId': 'br-2'});
        }
        return _okJson({'tenantHit': hits});
      });

      final api = ApiClient(dio);
      api.setCacheScope('tenant-a|user-1|br-1|PRINCIPAL');
      final t1 = await api.getJson('/students', queryParameters: {'limit': 1});
      expect(t1['tenantHit'], 1);

      // Switching tenant scope wipes cache immediately (prevents cross-tenant leak)
      api.setCacheScope('tenant-b|user-2|br-9|PRINCIPAL');
      expect(api.peekCachedJson('/students', queryParameters: {'limit': 1}), isNull);
      final t2 = await api.getJson('/students', queryParameters: {'limit': 1});
      expect(t2['tenantHit'], 2);

      // POST /branches/switch wipes entire cache
      await api.postJson('/branches/switch', data: {'targetBranchId': 'br-2'});
      expect(api.cachedEntryCount, 0);
    });
  });

  group('Web-Matched Dashboard Parity & Zero Duplicate API Calls on Tab Revisit', () {
    testWidgets('Principal dashboard renders all 7 web sections and does NOT re-fetch on tab switch back to /home', (
      tester,
    ) async {
      final apiHitCounts = <String, int>{};
      final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
      dio.httpClientAdapter = _RecordingAdapter((options) async {
        final key = '${options.method} ${options.path}';
        apiHitCounts[key] = (apiHitCounts[key] ?? 0) + 1;

        switch (options.path) {
          case '/notifications/realtime/feed':
            return _okJson({'items': [], 'unreadCount': 0});
          case '/notices':
            return _okJson({
              'data': [
                {
                  'id': 'n-1',
                  'title': 'Annual Sports Day 2026',
                  'titleBn': 'বার্ষিক ক্রীড়া প্রতিযোগিতা ২০২৬',
                  'publishedAt': '2026-12-20T04:00:00.000Z',
                },
              ],
            });
          case '/students':
            return _okJson({'total': 520, 'data': []});
          case '/teachers':
            return _okJson({'total': 32, 'data': []});
          case '/hr/staff':
            return _okJson({'total': 45, 'data': []});
          case '/admissions/cycles':
            return _okJson({
              'data': [
                {'id': 'c-1', 'status': 'OPEN'},
                {'id': 'c-2', 'status': 'CLOSED'},
              ],
            });
          case '/exams':
            return _okJson({'data': [{'id': 'e-1'}, {'id': 'e-2'}, {'id': 'e-3'}]});
          case '/academic-structure/years':
            return _okJson({
              'data': [
                {'id': 'y-1', 'name': '2026', 'isActive': true},
              ],
            });
          case '/branches':
            return _okJson({
              'data': [
                {'id': 'br-1', 'nameEn': 'Main Campus', 'nameBn': 'মূল ক্যাম্পাস', 'code': 'MAIN', 'isDefault': true},
                {'id': 'br-2', 'nameEn': 'Uttara Branch', 'nameBn': 'উত্তরা শাখা', 'code': 'UTR', 'isDefault': false},
              ],
            });
          case '/academic-structure/sections':
            return _okJson({
              'data': [
                {
                  'id': 'sec-1',
                  'name': 'Section A',
                  'levelId': 'lvl-1',
                  'level': {'name': 'Class 10', 'nameBn': 'দশম শ্রেণি'},
                  'classTeacher': {'nameEn': 'Mr. Rahman', 'nameBn': 'জনাব রহমান'},
                },
              ],
            });
          case '/attendance/reports/overview':
            return _okJson({
              'scope': options.queryParameters['scope'] ?? 'month',
              'date': '2026-12-26',
              'month': '2026-12',
              'teachers': {
                'totalMarked': 40,
                'eligibleCount': 45,
                'presentCount': 36,
                'absentCount': 2,
                'lateCount': 1,
                'leaveCount': 1,
                'halfDayCount': 0,
                'attendancePercentage': 92.5,
                'presentPercentage': 80,
                'absentPercentage': 4.4,
                'latePercentage': 2.2,
                'leavePercentage': 2.2,
                'halfDayPercentage': 0,
              },
              'students': {
                'totalMarked': 500,
                'eligibleCount': 520,
                'presentCount': 460,
                'absentCount': 25,
                'lateCount': 10,
                'leaveCount': 5,
                'halfDayCount': 0,
                'attendancePercentage': 94.0,
                'presentPercentage': 88.5,
                'absentPercentage': 4.8,
                'latePercentage': 1.9,
                'leavePercentage': 1.0,
                'halfDayPercentage': 0,
              },
            });
          default:
            return _okJson({});
        }
      });

      final api = ApiClient(dio);
      final storage = MemorySecureTokenStorage();
      final realtime = RealtimeNotifier(
        onDataInvalidated: api.invalidateForRealtimeCategory,
      );

      const principal = AuthUser(
        id: 'u-principal',
        tenantId: 'tenant-demo',
        email: 'principal@demo.edu',
        fullName: 'Dr. Mahmud',
        role: 'PRINCIPAL',
        permissions: ['*'],
        institutionType: 'SCHOOL',
        activeBranchId: 'br-1',
        branches: [
          BranchSummary(
            id: 'br-1',
            nameEn: 'Main Campus',
            nameBn: 'মূল ক্যাম্পাস',
            code: 'MAIN',
            isDefault: true,
          ),
          BranchSummary(
            id: 'br-2',
            nameEn: 'Uttara Branch',
            nameBn: 'উত্তরা শাখা',
            code: 'UTR',
          ),
        ],
      );

      final router = GoRouter(
        initialLocation: '/home',
        routes: [
          ShellRoute(
            builder: (context, state, child) => AppShell(
              location: state.uri.path,
              child: child,
            ),
            routes: [
              GoRoute(path: '/home', builder: (_, _) => const HomeScreen()),
              GoRoute(
                path: '/notices',
                builder: (_, _) => const Center(child: Text('NOTICES_PAGE')),
              ),
              GoRoute(
                path: '/dashboard/:module',
                builder: (_, state) => Center(child: Text(state.uri.path)),
              ),
              GoRoute(
                path: '/attendance',
                builder: (_, _) => const Center(child: Text('ATTENDANCE_PAGE')),
              ),
              GoRoute(
                path: '/results',
                builder: (_, _) => const Center(child: Text('RESULTS_PAGE')),
              ),
              GoRoute(
                path: '/profile',
                builder: (_, _) => const Center(child: Text('PROFILE_PAGE')),
              ),
              GoRoute(
                path: '/sessions',
                builder: (_, _) => const Center(child: Text('SESSIONS_PAGE')),
              ),
            ],
          ),
        ],
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            secureTokenStorageProvider.overrideWithValue(storage),
            apiClientProvider.overrideWithValue(api),
            realtimeProvider.overrideWith((_) => realtime),
            authProvider.overrideWith(
              (_) => _TestAuthNotifier(
                const AuthState(
                  status: AuthStatus.authenticated,
                  user: principal,
                ),
                api,
                storage,
                realtime,
              ),
            ),
            tenantProvider.overrideWith(
              (_) => _TestTenantNotifier(
                const TenantState(
                  isInitialized: true,
                  tenant: TenantInfo(
                    slug: 'demo',
                    name: 'Demo Public School',
                    nameBn: 'ডেমো পাবলিক স্কুল',
                  ),
                ),
                api,
                storage,
              ),
            ),
          ],
          child: MaterialApp.router(
            theme: BrandTheme.build(),
            routerConfig: router,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Verify top bar elements & visible above-the-fold dashboard sections render
      expect(find.byKey(const Key('header_branch_pill')), findsOneWidget);
      expect(find.byKey(const Key('header_profile_avatar')), findsOneWidget);
      expect(find.byKey(const Key('dashboard_banner_card')), findsOneWidget);
      expect(find.byKey(const Key('dashboard_admin_kpis')), findsOneWidget);

      // Scroll through the HomeScreen ListView to verify all 7 web sections
      final homeScrollable = find.descendant(
        of: find.byType(HomeScreen),
        matching: find.byType(Scrollable),
      ).first;
      await tester.scrollUntilVisible(
        find.byKey(const Key('dashboard_attendance_overview_section')),
        300,
        scrollable: homeScrollable,
      );
      expect(
        find.byKey(const Key('dashboard_attendance_overview_section')),
        findsOneWidget,
      );
      await tester.scrollUntilVisible(
        find.byKey(const Key('dashboard_analytics_section')),
        300,
        scrollable: homeScrollable,
      );
      expect(find.byKey(const Key('dashboard_analytics_section')), findsOneWidget);
      await tester.scrollUntilVisible(
        find.byKey(const Key('dashboard_activity_bar_chart')),
        300,
        scrollable: homeScrollable,
      );
      expect(find.byKey(const Key('dashboard_activity_bar_chart')), findsOneWidget);
      await tester.scrollUntilVisible(
        find.byKey(const Key('dashboard_modules_section')),
        300,
        scrollable: homeScrollable,
      );
      expect(find.byKey(const Key('dashboard_modules_section')), findsOneWidget);
      await tester.scrollUntilVisible(
        find.byKey(const Key('dashboard_notices_card')),
        300,
        scrollable: homeScrollable,
      );
      expect(find.byKey(const Key('dashboard_notices_card')), findsOneWidget);
      await tester.scrollUntilVisible(
        find.byKey(const Key('dashboard_security_footer')),
        300,
        scrollable: homeScrollable,
      );
      expect(find.byKey(const Key('dashboard_security_footer')), findsOneWidget);

      // Snapshot initial API call counts: each dashboard endpoint called EXACTLY ONCE
      final initialStudentsCalls = apiHitCounts['GET /students'] ?? 0;
      final initialOverviewCalls =
          apiHitCounts['GET /attendance/reports/overview'] ?? 0;
      expect(initialStudentsCalls, 1);
      expect(initialOverviewCalls, 1);

      // Navigate away to Notices and return back to Dashboard (/home)
      await tester.tap(find.byKey(const Key('nav_item_notices')));
      await tester.pumpAndSettle();
      expect(find.text('NOTICES_PAGE'), findsOneWidget);

      await tester.tap(find.byKey(const Key('nav_item_dash')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('dashboard_banner_card')), findsOneWidget);

      // ZERO duplicate API calls upon revisiting Dashboard!
      expect(apiHitCounts['GET /students'], 1);
      expect(apiHitCounts['GET /attendance/reports/overview'], 1);
      expect(apiHitCounts['GET /notices'], 1);
    });

    testWidgets('NEGATIVE RBAC: Teacher dashboard skips admin-only APIs and hides admin analytics', (
      tester,
    ) async {
      final calledPaths = <String>[];
      final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
      dio.httpClientAdapter = _RecordingAdapter((options) async {
        calledPaths.add(options.path);
        return _okJson({'data': []});
      });

      final api = ApiClient(dio);
      final storage = MemorySecureTokenStorage();
      final realtime = RealtimeNotifier();

      const teacher = AuthUser(
        id: 'u-teacher',
        tenantId: 'tenant-demo',
        email: 'teacher@demo.edu',
        fullName: 'Teacher Karima',
        role: 'TEACHER',
        permissions: ['attendance.mark', 'attendance.read', 'notice.read', 'results.read'],
        institutionType: 'SCHOOL',
      );

      final router = GoRouter(
        initialLocation: '/home',
        routes: [
          ShellRoute(
            builder: (context, state, child) => AppShell(
              location: state.uri.path,
              child: child,
            ),
            routes: [
              GoRoute(path: '/home', builder: (_, _) => const HomeScreen()),
            ],
          ),
        ],
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            secureTokenStorageProvider.overrideWithValue(storage),
            apiClientProvider.overrideWithValue(api),
            realtimeProvider.overrideWith((_) => realtime),
            authProvider.overrideWith(
              (_) => _TestAuthNotifier(
                const AuthState(
                  status: AuthStatus.authenticated,
                  user: teacher,
                ),
                api,
                storage,
                realtime,
              ),
            ),
            tenantProvider.overrideWith(
              (_) => _TestTenantNotifier(
                const TenantState(
                  isInitialized: true,
                  tenant: TenantInfo(slug: 'demo', name: 'Demo School'),
                ),
                api,
                storage,
              ),
            ),
          ],
          child: MaterialApp.router(
            theme: BrandTheme.build(),
            routerConfig: router,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Teacher KPI grid renders; Admin-only analytics section is hidden
      expect(find.byKey(const Key('dashboard_teacher_kpis')), findsOneWidget);
      expect(find.byKey(const Key('dashboard_analytics_section')), findsNothing);

      // Admin-only endpoints were NEVER called by Teacher
      expect(calledPaths, isNot(contains('/hr/staff')));
      expect(calledPaths, isNot(contains('/admissions/cycles')));
      expect(calledPaths, isNot(contains('/branches')));
      expect(calledPaths, isNot(contains('/teachers')));
    });

    testWidgets('Suspended tenant warning banner renders in AppShell when tenant is suspended', (
      tester,
    ) async {
      final api = ApiClient(Dio());
      final storage = MemorySecureTokenStorage();
      final realtime = RealtimeNotifier();

      const suspendedAdmin = AuthUser(
        id: 'u-susp',
        tenantId: 'tenant-s',
        email: 'admin@suspended.edu',
        fullName: 'Suspended Admin',
        role: 'PRINCIPAL',
        permissions: ['*'],
        tenantStatus: 'SUSPENDED',
      );

      final router = GoRouter(
        initialLocation: '/home',
        routes: [
          ShellRoute(
            builder: (context, state, child) => AppShell(
              location: state.uri.path,
              child: child,
            ),
            routes: [
              GoRoute(
                path: '/home',
                builder: (_, _) => const Center(child: Text('BODY')),
              ),
            ],
          ),
        ],
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            secureTokenStorageProvider.overrideWithValue(storage),
            apiClientProvider.overrideWithValue(api),
            realtimeProvider.overrideWith((_) => realtime),
            authProvider.overrideWith(
              (_) => _TestAuthNotifier(
                const AuthState(
                  status: AuthStatus.authenticated,
                  user: suspendedAdmin,
                ),
                api,
                storage,
                realtime,
              ),
            ),
            tenantProvider.overrideWith(
              (_) => _TestTenantNotifier(
                const TenantState(
                  isInitialized: true,
                  tenant: TenantInfo(slug: 'demo', name: 'Demo School'),
                ),
                api,
                storage,
              ),
            ),
          ],
          child: MaterialApp.router(
            theme: BrandTheme.build(),
            routerConfig: router,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('suspended_tenant_banner')), findsOneWidget);
    });

    testWidgets('uses single GET /reporting/dashboard-overview call instead of 11 legacy requests', (
      tester,
    ) async {
      final calledPaths = <String>[];
      final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
      dio.httpClientAdapter = _RecordingAdapter((options) async {
        calledPaths.add(options.path);
        if (options.path == '/reporting/dashboard-overview') {
          return _okJson({
            'role': 'PRINCIPAL',
            'kpis': {
              'totalStudents': 640,
              'teachersCount': 38,
              'hrStaffCount': 50,
              'totalStaff': 50,
              'activeAdmissions': 2,
              'totalExams': 4,
              'branchesCount': 2,
              'activeYearName': '2026',
            },
            'branches': [
              {
                'id': 'br-1',
                'nameEn': 'Main Campus',
                'nameBn': 'মূল ক্যাম্পাস',
                'code': 'MAIN',
                'isDefault': true,
                'status': 'ACTIVE',
              },
            ],
            'sections': [
              {
                'id': 'sec-1',
                'name': 'Section A',
                'levelId': 'lvl-1',
                'level': {'id': 'lvl-1', 'name': 'Class 10', 'nameBn': 'দশম শ্রেণি'},
                'classTeacher': {'nameEn': 'Mr. Rahman', 'nameBn': 'জনাব রহমান'},
              },
            ],
            'recentNotices': [
              {
                'id': 'n-1',
                'title': 'Annual Sports Day 2026',
                'publishedAt': '2026-12-20T04:00:00.000Z',
                'createdAt': '2026-12-20T03:00:00.000Z',
              },
            ],
            'attendanceOverview': {
              'scope': options.queryParameters['scope'] ?? 'month',
              'label': '2026-12',
              'date': '2026-12-26',
              'month': '2026-12',
              'teachers': {
                'totalMarked': 40,
                'eligibleCount': 40,
                'presentCount': 38,
                'absentCount': 2,
                'lateCount': 0,
                'leaveCount': 0,
                'halfDayCount': 0,
                'holidayCount': 0,
                'attendancePercentage': 95.0,
                'presentPercentage': 95.0,
                'absentPercentage': 5.0,
                'latePercentage': 0.0,
                'leavePercentage': 0.0,
                'halfDayPercentage': 0.0,
              },
              'students': {
                'totalMarked': 500,
                'eligibleCount': 500,
                'presentCount': 470,
                'absentCount': 30,
                'lateCount': 0,
                'leaveCount': 0,
                'halfDayCount': 0,
                'holidayCount': 0,
                'attendancePercentage': 94.0,
                'presentPercentage': 94.0,
                'absentPercentage': 6.0,
                'latePercentage': 0.0,
                'leavePercentage': 0.0,
                'halfDayPercentage': 0.0,
              },
            },
            'notificationsFeed': {'items': [], 'unreadCount': 0},
          });
        }
        return _okJson({});
      });

      final api = ApiClient(dio);
      final storage = MemorySecureTokenStorage();
      final realtime = RealtimeNotifier(
        onDataInvalidated: api.invalidateForRealtimeCategory,
      );

      const principal = AuthUser(
        id: 'u-principal',
        tenantId: 'tenant-demo',
        email: 'principal@demo.edu',
        fullName: 'Dr. Mahmud',
        role: 'PRINCIPAL',
        permissions: ['*'],
        institutionType: 'SCHOOL',
      );

      final router = GoRouter(
        initialLocation: '/home',
        routes: [
          ShellRoute(
            builder: (context, state, child) => AppShell(
              location: state.uri.path,
              child: child,
            ),
            routes: [
              GoRoute(path: '/home', builder: (_, _) => const HomeScreen()),
            ],
          ),
        ],
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            secureTokenStorageProvider.overrideWithValue(storage),
            apiClientProvider.overrideWithValue(api),
            realtimeProvider.overrideWith((_) => realtime),
            authProvider.overrideWith(
              (_) => _TestAuthNotifier(
                const AuthState(
                  status: AuthStatus.authenticated,
                  user: principal,
                ),
                api,
                storage,
                realtime,
              ),
            ),
            tenantProvider.overrideWith(
              (_) => _TestTenantNotifier(
                const TenantState(
                  isInitialized: true,
                  tenant: TenantInfo(
                    slug: 'demo',
                    name: 'Demo Public School',
                    nameBn: 'ডেমো পাবলিক স্কুল',
                  ),
                ),
                api,
                storage,
              ),
            ),
          ],
          child: MaterialApp.router(
            theme: BrandTheme.build(),
            routerConfig: router,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Exactly ONE single HTTP request was made!
      expect(calledPaths, equals(['/reporting/dashboard-overview']));
      expect(find.byKey(const Key('dashboard_banner_card')), findsOneWidget);
      expect(find.byKey(const Key('dashboard_admin_kpis')), findsOneWidget);
    });
  });
}
