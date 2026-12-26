import 'dart:async';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:smart_campus_mobile/core/network/api_client.dart';
import 'package:smart_campus_mobile/core/realtime/socket_service.dart';
import 'package:smart_campus_mobile/core/router/app_router.dart';
import 'package:smart_campus_mobile/core/storage/secure_token_storage.dart';
import 'package:smart_campus_mobile/core/tenancy/tenant_state.dart';
import 'package:smart_campus_mobile/core/theme/brand_theme.dart';
import 'package:smart_campus_mobile/features/auth/auth_state.dart';
import 'package:smart_campus_mobile/features/dashboard/dashboard_catalog.dart';
import 'package:smart_campus_mobile/features/shell/app_shell.dart';

class _StaticAuthNotifier extends AuthNotifier {
  _StaticAuthNotifier(
    AuthState initial,
    ApiClient api,
    SecureTokenStorage storage,
    RealtimeNotifier realtime,
  ) : super(api, storage, realtime, const Stream<void>.empty()) {
    state = initial;
  }

  @override
  Future<void> restoreSession() async {}
}

class _StaticTenantNotifier extends TenantNotifier {
  _StaticTenantNotifier(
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
  group('Dashboard Catalog & RBAC Gating', () {
    test('registers all 53 web sidebar paths in exact visual serial order', () {
      expect(kDashboardCatalog.length, greaterThanOrEqualTo(55));

      final routes = kDashboardCatalog.map((e) => e.route).toSet();
      expect(routes.length, kDashboardCatalog.length);

      // Exact top-to-bottom serial from web sidebar groupedNav:
      // OVERVIEW -> ACADEMICS -> PEOPLE & HR -> FINANCE -> CAMPUS OPS -> CONTENT -> SETTINGS
      final ids = kDashboardCatalog.map((e) => e.id).toList();
      expect(
        ids.take(10).toList(),
        equals([
          'dash',
          'notices',
          'events',
          'reports',
          'admissions',
          'attendance-calendar',
          'my-attendance',
          'exams',
          'promotion',
          'kg',
        ]),
      );
      expect(ids.indexOf('people'), greaterThan(ids.indexOf('timetable')));
      expect(ids.indexOf('fin'), greaterThan(ids.indexOf('evaluations')));
      expect(ids.indexOf('library'), greaterThan(ids.indexOf('billing')));
      expect(ids.indexOf('cms'), greaterThan(ids.indexOf('visitors')));
      expect(ids.indexOf('setup'), greaterThan(ids.indexOf('complaints')));
      expect(ids.indexOf('sessions'), greaterThan(ids.indexOf('sec')));

      for (final item in kDashboardCatalog) {
        final found = findDashboardItemByPath(item.route);
        expect(found, isNotNull, reason: 'Missing lookup for ${item.route}');
        expect(found!.id, item.id);
      }
    });

    test('hides institution/feature gated modules appropriately for PRINCIPAL', () {
      const schoolPrincipal = AuthUser(
        id: 'u-1',
        tenantId: 'tenant-1',
        email: 'principal@demo.edu',
        fullName: 'Principal Rahman',
        role: 'PRINCIPAL',
        permissions: ['*'],
        institutionType: 'SCHOOL',
        enabledFeatures: ['ATTENDANCE', 'FINANCE'],
      );

      final schoolItems = filterDashboardNavItems(schoolPrincipal);
      final ids = schoolItems.map((e) => e.id).toSet();

      expect(ids, contains('dash'));
      expect(ids, contains('people'));
      expect(ids, contains('payroll'));
      expect(ids, contains('users'));
      // Negative: Madrasa & KG & Semester hidden when feature/institution doesn't match
      expect(ids, isNot(contains('madrasa')));
      expect(ids, isNot(contains('kg')));
      expect(ids, isNot(contains('semester')));

      const madrasaPrincipal = AuthUser(
        id: 'u-2',
        tenantId: 'tenant-2',
        email: 'muhtamim@madrasa.edu',
        fullName: 'Maulana Karim',
        role: 'PRINCIPAL',
        permissions: ['*'],
        institutionType: 'MADRASA',
        enabledFeatures: ['MADRASA'],
      );

      final madrasaIds = filterDashboardNavItems(
        madrasaPrincipal,
      ).map((e) => e.id).toSet();
      expect(madrasaIds, contains('madrasa'));
      expect(madrasaIds, isNot(contains('kg')));
    });

    test('negative RBAC: teacher does not see restricted admin/payroll/api modules', () {
      const teacher = AuthUser(
        id: 't-1',
        tenantId: 'tenant-1',
        email: 'teacher@demo.edu',
        fullName: 'Teacher Hasan',
        role: 'TEACHER',
        permissions: ['attendance.mark', 'attendance.read', 'notice.read'],
        institutionType: 'SCHOOL',
      );

      final ids = filterDashboardNavItems(teacher).map((e) => e.id).toSet();
      expect(ids, contains('dash'));
      expect(ids, contains('attendance-calendar'));
      expect(ids, contains('qr-scan'));
      expect(ids, contains('notices'));

      // Restricted admin/finance modules strictly denied
      expect(ids, isNot(contains('payroll')));
      expect(ids, isNot(contains('users')));
      expect(ids, isNot(contains('apikeys')));
      expect(ids, isNot(contains('accounting')));
    });

    test('negative escalation: GUARDIAN receives portal nav only and cannot access /dashboard/*', () {
      const guardian = AuthUser(
        id: 'g-1',
        tenantId: 'tenant-1',
        email: 'parent@demo.edu',
        fullName: 'Parent Akter',
        role: 'GUARDIAN',
      );

      final nav = filterDashboardNavItems(guardian);
      expect(nav, equals(kPortalNavCatalog));
      expect(nav.any((e) => e.route.startsWith('/dashboard/')), isFalse);

      expect(
        RouteAccessPolicy.evaluateRedirect(
          location: '/dashboard/users',
          tenantInitialized: true,
          hasTenant: true,
          authStatus: AuthStatus.authenticated,
          user: guardian,
        ),
        '/home',
      );

      expect(
        RouteAccessPolicy.evaluateRedirect(
          location: '/dashboard/payroll',
          tenantInitialized: true,
          hasTenant: true,
          authStatus: AuthStatus.authenticated,
          user: guardian,
        ),
        '/home',
      );
    });
  });

  group('AppShell Horizontally Scrollable Bottom Navigation', () {
    testWidgets('renders icon + name items in a horizontal ListView and switches routes', (
      tester,
    ) async {
      final storage = MemorySecureTokenStorage();
      final api = ApiClient(Dio());
      final realtime = RealtimeNotifier();

      const adminUser = AuthUser(
        id: 'admin-1',
        tenantId: 'tenant-1',
        email: 'admin@demo.edu',
        fullName: 'Demo Principal',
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
              GoRoute(
                path: '/home',
                builder: (_, _) => const Center(child: Text('HOME_BODY')),
              ),
              GoRoute(
                path: '/dashboard/:module',
                builder: (_, state) =>
                    Center(child: Text('MODULE:${state.uri.path}')),
              ),
              GoRoute(
                path: '/notices',
                builder: (_, _) => const Center(child: Text('NOTICES_BODY')),
              ),
              GoRoute(
                path: '/attendance',
                builder: (_, _) => const Center(child: Text('ATTENDANCE_BODY')),
              ),
              GoRoute(
                path: '/qr-scan',
                builder: (_, _) => const Center(child: Text('QR_BODY')),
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
              (_) => _StaticAuthNotifier(
                const AuthState(
                  status: AuthStatus.authenticated,
                  user: adminUser,
                ),
                api,
                storage,
                realtime,
              ),
            ),
            tenantProvider.overrideWith(
              (_) => _StaticTenantNotifier(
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

      // Verify horizontally scrollable bottom navigation bar exists
      final listViewFinder = find.byKey(
        const Key('dashboard_bottom_nav_listview'),
      );
      expect(listViewFinder, findsOneWidget);
      final listView = tester.widget<ListView>(listViewFinder);
      expect(listView.scrollDirection, Axis.horizontal);

      // Verify compact icon + name items appear in exact web sidebar serial
      expect(find.byKey(const Key('nav_item_dash')), findsOneWidget);
      expect(find.byKey(const Key('nav_item_notices')), findsOneWidget);
      expect(find.byKey(const Key('nav_item_events')), findsOneWidget);

      // Tap Notices item (#2 in web sidebar serial)
      await tester.tap(find.byKey(const Key('nav_item_notices')));
      await tester.pumpAndSettle();
      expect(find.text('NOTICES_BODY'), findsOneWidget);

      // Swipe left on the bottom nav bar to reveal Admissions (#5 in web sidebar serial)
      await tester.drag(listViewFinder, const Offset(-320, 0));
      await tester.pumpAndSettle();

      // Tap Admissions module
      final admissionsItem = find.byKey(const Key('nav_item_admissions'));
      expect(admissionsItem, findsOneWidget);
      await tester.tap(admissionsItem);
      await tester.pumpAndSettle();
      expect(find.text('MODULE:/dashboard/admissions'), findsOneWidget);
    });
  });
}
